import { createHash, randomUUID } from "node:crypto";
import type { CollectorDatabase } from "./database.ts";
import type { Task, Page } from "./types.ts";
import type { Source } from "../domain.ts";

type Work = Omit<Task,"id"|"status"|"attempts"|"requestKey">;
export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
export const FULL_SCAN_INTERVAL = 7 * DAY;

// Resource identity deliberately excludes source, cycle and pagination cursors.
// Search and account discovery can encounter the same public thread.
export function resourceKey(task: Work): string {
  const identity = task.kind === "posts" ? task.params.username ?? task.params.user_id ?? task.params.sec_user_id
    : task.kind === "search" ? task.params.keyword
    : task.kind === "comments" || task.kind === "replies" ? [task.post?.postId,task.parentId ?? ""]
    : task.kind === "share" ? task.params.object_id
    : task.params.note_id ?? task.params.export_id;
  if(identity === undefined || ((task.kind === "comments" || task.kind === "replies") && !task.post?.postId))throw new Error("采集任务缺少资源标识。");
  return `${task.platform}:${task.kind}:${createHash("sha256").update(JSON.stringify(identity)).digest("hex")}`;
}

export function pollInterval(task: Work, changes: number, quiet: number, now: number): number {
  if(task.kind === "search")return DAY;
  if(task.kind === "posts")return changes > 0 ? 6 * HOUR : quiet >= 3 ? DAY : 12 * HOUR;
  if(task.kind === "detail" || task.kind === "share")return FULL_SCAN_INTERVAL;
  if(changes > 0)return task.kind === "comments" ? 3 * HOUR : 6 * HOUR;
  if(task.post?.publishedAt && Date.parse(task.post.publishedAt) < now - 30 * DAY)return FULL_SCAN_INTERVAL;
  return quiet >= 6 ? FULL_SCAN_INTERVAL : quiet >= 4 ? 3 * DAY : quiet >= 2 ? DAY : 6 * HOUR;
}

export function scheduleTask(db: CollectorDatabase, input: Work, now = Date.now(), owners: Source[] = []): void {
  const resource = resourceKey(input);
  const { scan: _scan, ...task } = input;
  void _scan;
  const owner = task.post?.kind === "post" ? owners.find(s=>!s.paused&&s.platform===task.platform&&s.stableId===task.post!.authorId) : undefined;
  if(owner){
    task.sourceId=owner.id;
    if(task.kind!=="share"&&(task.priority??0)<10)task.priority=0;
  }
  // A search result must not crowd out a monitored account's comment queue.
  if(task.kind === "search")task.priority=5;
  else if(task.sourceId.startsWith("discovery:")&&task.kind!=="share")task.priority=Math.max(3,task.priority??0);
  const count = task.kind === "replies" ? task.observedReplies : undefined;
  // SAVEPOINT works both inside the worker's page transaction and on its own.
  db.db.exec("SAVEPOINT collection_schedule");
  try {
    db.db.prepare(`INSERT INTO collection_polls(resource,body,next_due,observed_count) VALUES(?,?,?,?)
      ON CONFLICT(resource) DO UPDATE SET body=excluded.body,
      next_due=CASE WHEN excluded.observed_count IS NOT NULL AND excluded.observed_count IS NOT collection_polls.observed_count THEN MIN(collection_polls.next_due,excluded.next_due) ELSE collection_polls.next_due END,
      observed_count=COALESCE(excluded.observed_count,collection_polls.observed_count)`)
      .run(resource,JSON.stringify(task),now,count ?? null);
    const state = db.db.prepare("SELECT * FROM collection_polls WHERE resource=?").get(resource)!;
    if(state.active_scan){
      db.db.prepare(`UPDATE jobs SET body=json_set(body,'$.sourceId',?,'$.priority',
        CASE WHEN COALESCE(json_extract(body,'$.priority'),0)>=10 THEN json_extract(body,'$.priority')
          WHEN json_extract(body,'$.kind')='posts' AND json_extract(body,'$.scan.page')>0 THEN 1 ELSE ? END)
        WHERE status='pending' AND json_extract(body,'$.scan.id')=?`).run(task.sourceId,task.priority??0,state.active_scan);
    }
    if(state.active_scan){
      const pending=db.db.prepare(`SELECT id FROM jobs WHERE json_extract(body,'$.scan.id')=? AND
        (status IN ('pending','running') OR EXISTS(SELECT 1 FROM calls WHERE calls.request_key=jobs.request_key AND calls.charged IS NULL)) LIMIT 1`).get(state.active_scan);
      // Removing a source can cancel its jobs. Re-adding it may reuse a due
      // resource, but never replaces a scan with an unresolved paid outcome.
      if(!pending){db.db.prepare("UPDATE collection_polls SET active_scan=NULL WHERE resource=?").run(resource);state.active_scan=null;}
    }
    const unresolvedLegacy=db.db.prepare(`SELECT jobs.body FROM jobs JOIN calls ON calls.request_key=jobs.request_key
      WHERE calls.charged IS NULL AND json_extract(jobs.body,'$.scan') IS NULL`).all()
      .some(row=>resourceKey(JSON.parse(String(row.body)) as Work)===resource);
    if(!state.active_scan && !unresolvedLegacy && Number(state.next_due) <= now){
      const id = randomUUID();
      const mode = state.last_full == null || Number(state.last_full) <= now - FULL_SCAN_INTERVAL ? "full" : "incremental";
      db.enqueue({...task,key:`poll:${resource}:${id}`,cycle:`poll:${id}`,priority:task.kind === "search" ? 5 : task.priority ?? 0,
        scan:{resource,id,mode,page:0,knownPages:0,changes:0,started:now}});
      db.db.prepare("UPDATE collection_polls SET active_scan=? WHERE resource=?").run(id,resource);
    }
    db.db.exec("RELEASE collection_schedule");
  } catch(error){db.db.exec("ROLLBACK TO collection_schedule; RELEASE collection_schedule");throw error;}
}

// New records can be historic backfill. Only recent/undated changes heat a thread.
export function pageProgress(db: CollectorDatabase, task: Task, page: Page, now = Date.now()) {
  const scan = task.scan!;
  let changes = 0;
  let known = page.records.length > 0;
  for(const record of page.records){
    const prior = db.db.prepare("SELECT body FROM records WHERE id=?").get(record.id);
    const old = prior ? JSON.parse(String(prior.body)) as typeof record : null;
    // Account-list previews may be shorter than a previously saved full body.
    const unchanged = old && (task.kind === "posts" || (old.text === record.text && (record.replyCount === undefined || old.replyCount === record.replyCount)));
    if(!unchanged)known = false;
    const newReplies = old && record.replyCount !== undefined && old.replyCount !== undefined && record.replyCount > old.replyCount;
    if(!unchanged && (newReplies || !record.publishedAt || Date.parse(record.publishedAt) >= now - 3 * DAY))changes++;
  }
  const nextScan = {...scan,page:scan.page + 1,knownPages:known ? scan.knownPages + 1 : 0,changes:scan.changes + changes};
  // Only XHS explicitly requests latest-first comments. Other comment/reply feeds
  // retain full pagination because hot/pinned ordering cannot prove completeness.
  const ordered = task.kind === "posts" || (task.kind === "comments" && task.platform === "xhs" && task.params.sort_strategy === "latest_v2");
  const stopKnown = scan.mode === "incremental" && ordered && nextScan.knownPages >= 2;
  const continuePages = !!page.next && task.kind !== "search" && !stopKnown;
  return {scan:nextScan,continuePages};
}

export function completePoll(db: CollectorDatabase, task: Task, now = Date.now()): void {
  const scan = task.scan!;
  const state = db.db.prepare("SELECT quiet FROM collection_polls WHERE resource=? AND active_scan=?").get(scan.resource,scan.id);
  if(!state)return;
  const quiet = scan.changes > 0 ? 0 : Number(state.quiet) + 1;
  db.db.prepare(`UPDATE collection_polls SET last_success=?,last_full=CASE WHEN ? THEN ? ELSE last_full END,
    quiet=?,next_due=?,active_scan=NULL WHERE resource=? AND active_scan=?`)
    .run(now,scan.mode === "full" ? 1 : 0,now,quiet,now + pollInterval(task,scan.changes,quiet,now),scan.resource,scan.id);
}

export function failPoll(db: CollectorDatabase, task: Task, now = Date.now()): void {
  if(!task.scan)return;
  // A settled invalid response must not become a paid retry every worker tick.
  db.db.prepare("UPDATE collection_polls SET active_scan=NULL,next_due=? WHERE resource=? AND active_scan=?")
    .run(now + DAY,task.scan.resource,task.scan.id);
}

export function migrateLegacyQueue(db: CollectorDatabase): void {
  // Keep every raw record and ledger entry. Unknown paid outcomes MUST retain
  // their original request key and reservation so recovery cannot charge twice.
  db.db.prepare(`UPDATE jobs SET status='cancelled',lease=NULL,error='已合并到增量采集调度'
    WHERE (status IN ('pending','failed') OR (status='running' AND lease<?)) AND json_extract(body,'$.scan') IS NULL
    AND NOT EXISTS(SELECT 1 FROM calls WHERE calls.request_key=jobs.request_key AND calls.charged IS NULL)`).run(new Date().toISOString());
  db.set("collection-scheduling-v2","1");
}
