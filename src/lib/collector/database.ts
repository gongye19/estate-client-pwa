import { DatabaseSync } from "node:sqlite";
import { chmodSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { ACCOUNT_DIRECTORY, type AccountMatch } from "../account-directory.ts";
import { INITIAL_SOURCES, type RecordItem, type Source } from "../domain.ts";
import type { MonitorStatus, Task } from "./types.ts";
import { SALES_ACCOUNT_SEEDS, NON_SALES_ACCOUNT_IDS } from "../sales-account-seeds.ts";

type Row = Record<string, string | number | null>;
type Statement = { run(...args: (string | number | null)[]): { changes: number }; get(...args: (string | number | null)[]): Row | undefined; all(...args: (string | number | null)[]): Row[] };
type Database = { exec(sql: string): void; prepare(sql: string): Statement; close(): void };
const micro = (value: string | undefined, fallback: number) => {
  const n = value === undefined ? fallback : Number(value);
  if (!Number.isFinite(n) || n <= 0 || n > 100) throw new Error("采集预算必须在 US$0–100 范围内。");
  return Math.round(n * 1e6);
};
export const limits = () => ({ daily: micro(process.env.COLLECTOR_DAILY_USD, 1), monthly: micro(process.env.COLLECTOR_MONTHLY_USD, 30), run: micro(process.env.COLLECTOR_RUN_USD, .20), total: micro(process.env.COLLECTOR_TOTAL_USD,10) });
export class CollectorDatabase {
  db: Database;
  constructor(path = process.env.COLLECTOR_DB_PATH ?? resolve(".data/collector.sqlite")) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(path);
    if(path!==":memory:")chmodSync(path,0o600);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, body TEXT NOT NULL, arrived TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS accounts (key TEXT PRIMARY KEY, body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sources (id TEXT PRIMARY KEY, body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, job_key TEXT UNIQUE NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0, request_key TEXT NOT NULL, due TEXT NOT NULL, lease TEXT, error TEXT);
      CREATE TABLE IF NOT EXISTS calls (id TEXT PRIMARY KEY, day TEXT NOT NULL, month TEXT NOT NULL, reserved INTEGER NOT NULL, charged INTEGER, endpoint TEXT NOT NULL, request_key TEXT UNIQUE NOT NULL, response TEXT, error TEXT, created TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);`);
    this.db.exec(`CREATE TABLE IF NOT EXISTS collection_polls (
      resource TEXT PRIMARY KEY, body TEXT NOT NULL, next_due INTEGER NOT NULL,
      last_success INTEGER, last_full INTEGER, quiet INTEGER NOT NULL DEFAULT 0,
      active_scan TEXT, observed_count INTEGER
    );CREATE INDEX IF NOT EXISTS collection_polls_due ON collection_polls(next_due);
      CREATE INDEX IF NOT EXISTS jobs_scan ON jobs(json_extract(body,'$.scan.id'));`);
    if (!this.db.prepare("SELECT value FROM settings WHERE key='seeded'").get()) {
      for (const source of INITIAL_SOURCES) this.putSource(source);
      for (const account of ACCOUNT_DIRECTORY) this.putAccount(account);
      this.set("seeded", "1");
    }
    if(!this.get("sales-scope-v1")){
      this.db.exec("BEGIN IMMEDIATE");
      try{
        if(!this.get("sales-scope-v1")){
          const sources=this.sources();
          const incorrect=sources.filter(s=>NON_SALES_ACCOUNT_IDS.has(`${s.platform}:${s.stableId}`));
          for(const source of incorrect){
            this.putSource({...source,name:"Evan看房日记",paused:true,discovery:"2026-10-07核对为求购／看房内容，未确认售房业务；停止账号监控，原始记录保留"});
            this.db.prepare("UPDATE jobs SET status='cancelled' WHERE json_extract(body,'$.sourceId')=? AND status IN ('pending','failed')").run(source.id);
          }
          // Replace the misidentified default XHS account, without overwriting an
          // operator's already selected sale account or deleting historical data.
          if(incorrect.length&&!sources.some(s=>s.platform==="xhs"&&!NON_SALES_ACCOUNT_IDS.has(`xhs:${s.stableId}`))){
            const account=SALES_ACCOUNT_SEEDS.find(a=>a.stableId==="672c5f3c000000001d02c93b")!;
            this.putSource({id:"xhs-chris",platform:"xhs",name:account.name,stableId:account.stableId,url:account.url,mode:"candidate",interval:15,paused:false,discovery:account.discovery});
          }
          for(const account of SALES_ACCOUNT_SEEDS)this.putAccount(account);
          this.set("sales-scope-v1","1");
        }
      this.db.exec("COMMIT");
      }catch(e){this.db.exec("ROLLBACK");throw e;}
    }
  }
  set(key: string, value: string) { this.db.prepare("INSERT OR REPLACE INTO settings VALUES (?,?)").run(key, value); }
  get(key: string) { return this.db.prepare("SELECT value FROM settings WHERE key=?").get(key)?.value as string | undefined; }
  sources(): Source[] { return this.db.prepare("SELECT body FROM sources").all().map(r => JSON.parse(String(r.body))); }
  directory(): AccountMatch[] { return this.db.prepare("SELECT body FROM accounts").all().map(r => JSON.parse(String(r.body))); }
  records(): RecordItem[] { return this.db.prepare("SELECT body FROM records ORDER BY arrived,id").all().map(r => JSON.parse(String(r.body))); }
  putSource(source: Source) { this.db.prepare("INSERT OR REPLACE INTO sources VALUES (?,?)").run(source.id, JSON.stringify(source)); }
  removeSource(id: string) {
    this.db.prepare("DELETE FROM sources WHERE id=?").run(id);
    this.db.prepare("UPDATE jobs SET status='cancelled' WHERE json_extract(body,'$.sourceId')=? AND status IN ('pending','failed')").run(id);
  }
  putAccount(account: AccountMatch) { this.db.prepare("INSERT OR REPLACE INTO accounts VALUES (?,?)").run(`${account.platform}:${account.stableId}`, JSON.stringify(account)); }
  putRecords(records: RecordItem[], collectedAt = new Date().toISOString()) {
    for (const r of records) {
      const prior=this.db.prepare("SELECT body FROM records WHERE id=?").get(r.id);
      const old=prior?JSON.parse(String(prior.body)) as RecordItem:null;
      const keepBody=old?.kind==="post"&&old.textSource==="body"&&r.textSource!=="body";
      const retained={...r,...(keepBody?{text:old.text,textSource:old.textSource,mediaPending:old.mediaPending,imageCount:old.imageCount}:{}),...(old&&old.collectedOn<r.collectedOn?{collectedOn:old.collectedOn}:{}),url:this.postUrl(r.platform,r.postId)??r.url??old?.url??null};
      // An update preserves arrival order, so refreshes do not flood the feed with duplicates.
      this.db.prepare("INSERT INTO records VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body").run(r.id, JSON.stringify(retained), r.collectedAt ?? collectedAt);
    }
    this.set("lastCollectedAt", collectedAt);
  }
  postUrl(platform: string, postId: string) { return this.get(`post-url:${platform}:${postId}`); }
  putPostUrl(platform: string, postId: string, url: string) {
    this.set(`post-url:${platform}:${postId}`,url);
    // All saved messages and future pages share the same original-post link.
    this.db.prepare("UPDATE records SET body=json_set(body,'$.url',?) WHERE json_extract(body,'$.platform')=? AND json_extract(body,'$.postId')=?").run(url,platform,postId);
  }
  enqueue(task: Omit<Task,"id"|"status"|"attempts"|"requestKey">) {
    this.db.prepare("INSERT OR IGNORE INTO jobs(id,job_key,body,request_key,due) VALUES (?,?,?,?,?)").run(randomUUID(), task.key, JSON.stringify(task), randomUUID(), new Date().toISOString());
  }
  claim(kind?: Task["kind"]): Task | null {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const now = new Date().toISOString();
      // Expired work retries the same request key; a fresh monitoring cycle gets a new key.
      this.db.prepare("UPDATE jobs SET status='pending' WHERE status='running' AND lease<?").run(now);
      const lastPlatform=this.get("lastPlatform")??"douyin";
      const platforms=["wechat","channels","xhs","douyin"];
      let row:Row|undefined;
      // Rotate platforms so an active account cannot consume the entire queue budget.
      for(let i=1;i<=4;i++){
        const platform=platforms[(platforms.indexOf(lastPlatform)+i)%4];
        row=this.db.prepare("SELECT * FROM jobs WHERE status='pending' AND due<=? AND json_extract(body,'$.platform')=? AND (? IS NULL OR json_extract(body,'$.kind')=?) ORDER BY COALESCE(json_extract(body,'$.priority'),0),CASE json_extract(body,'$.kind') WHEN 'posts' THEN 0 WHEN 'search' THEN 1 WHEN 'detail' THEN 2 WHEN 'comments' THEN 3 ELSE 4 END,due,id LIMIT 1").get(now,platform,kind??null,kind??null);
        if(row){this.set("lastPlatform",platform);break;}
      }
      if (!row) { this.db.exec("COMMIT"); return null; }
      this.db.prepare("UPDATE jobs SET status='running',lease=?,attempts=attempts+1 WHERE id=?").run(new Date(Date.now()+180000).toISOString(), String(row.id));
      this.db.exec("COMMIT");
      return { ...JSON.parse(String(row.body)), id: String(row.id), status: "running", attempts: Number(row.attempts)+1, requestKey: String(row.request_key) };
    } catch (e) { this.db.exec("ROLLBACK"); throw e; }
  }
  finish(task: Task, error?: string, retry = false) {
    this.db.prepare("UPDATE jobs SET status=?,lease=NULL,error=?,due=? WHERE id=?").run(error ? retry ? "pending" : "failed" : "done", error ?? null, new Date(Date.now()+(retry ? 300000 : 0)).toISOString(), task.id);
  }
  reserve(endpoint: string, amount: number, requestKey: string): string {
    const date = new Date().toISOString(), day = date.slice(0,10), month = date.slice(0,7), cap = limits();
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const prior = this.db.prepare("SELECT id FROM calls WHERE request_key=?").get(requestKey);
      if (prior) { this.db.exec("COMMIT"); return String(prior.id); }
      const spent = (column: "day" | "month", value: string) => Number(this.db.prepare(`SELECT COALESCE(SUM(COALESCE(charged,reserved)),0) AS amount FROM calls WHERE ${column}=?`).get(value)?.amount);
      const total=Number(this.db.prepare("SELECT COALESCE(SUM(COALESCE(charged,reserved)),0) AS amount FROM calls").get()?.amount);
      if (total+amount>cap.total) throw new Error("已达到本次取数预算上限，剩余分页保留待更新。");
      if (spent("day",day)+amount>cap.daily || spent("month",month)+amount>cap.monthly) throw new Error("已达到采集预算上限，剩余分页保留待更新。");
      const id = randomUUID();
      this.db.prepare("INSERT INTO calls(id,day,month,reserved,endpoint,request_key,created) VALUES (?,?,?,?,?,?,?)").run(id,day,month,amount,endpoint,requestKey,date);
      this.db.exec("COMMIT"); return id;
    } catch(e) { this.db.exec("ROLLBACK"); throw e; }
  }
  settle(id: string, charged: number | null, response: string | null, error: string | null = null) {
    this.db.prepare("UPDATE calls SET charged=?,response=?,error=? WHERE id=?").run(charged,response,error,id);
  }
  response(requestKey: string) { return this.db.prepare("SELECT response FROM calls WHERE request_key=?").get(requestKey)?.response as string | undefined; }
  status(): MonitorStatus {
    const date = new Date().toISOString();
    const count = (status: string) => Number(this.db.prepare("SELECT COUNT(*) AS n FROM jobs WHERE status=?").get(status)?.n);
    const spent = Number(this.db.prepare("SELECT COALESCE(SUM(COALESCE(charged,reserved)),0) AS n FROM calls WHERE day=?").get(date.slice(0,10))?.n);
    return { sources: this.sources(), directory: this.directory(), lastCollectedAt: this.get("lastCollectedAt") ?? null,
      pending: count("pending"), failed: count("failed"), running: count("running"), dailySpentUsd: spent/1e6,
      dailyLimitUsd: limits().daily/1e6, monthlyLimitUsd: limits().monthly/1e6, notice: this.get("notice") || null };
  }
  close() { this.db.close(); }
}
