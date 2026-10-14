import { createHash, randomUUID } from "node:crypto";
import { CollectorDatabase, limits } from "./database.ts";
import { commentTask, endpointFor, normalizePage, sourceTask } from "./platforms.ts";
import { tregCall } from "./treg.ts";
import { parseLossless, type Task } from "./types.ts";
import { hasPotentialIntent } from "../domain.ts";
import { snapshotIntent } from "../intent/engine.ts";
import { salesAccountDirectory, SALES_SEARCH_KEYWORDS } from "./sales-scope.ts";
import { completePoll, failPoll, migrateLegacyQueue, pageProgress, scheduleTask, DAY } from "./scheduling.ts";

export function enqueueMissingChannelsLinks(db: CollectorDatabase) {
  for(const record of snapshotIntent(db,db.records())){
    if(record.platform!=="channels"||record.url||!hasPotentialIntent(record)||db.postUrl("channels",record.postId))continue;
    const task={key:`share:channels:${record.postId}`,platform:"channels" as const,sourceId:record.sourceId,kind:"share" as const,params:{object_id:record.postId,raw:true},post:record,priority:-1};
    if(db.get("collection-scheduling-v2"))scheduleTask(db,task);else db.enqueue(task);
  }
}

export function enqueueCycle(db: CollectorDatabase, _force=false, now=Date.now()) {
  // Manual refresh only wakes due work; it never bypasses freshness or budgets.
  void _force;
  db.db.exec("BEGIN IMMEDIATE");
  try{
    migrateLegacyQueue(db);
    const cycle="monitor:v2";
    const accounts=salesAccountDirectory(db);
    const owners=db.sources().filter(s=>!s.paused&&s.stableId&&accounts.some(a=>a.platform===s.platform&&a.stableId===s.stableId));
    for(const source of owners)scheduleTask(db,sourceTask(source,cycle),now,owners);
    // Threads have their own clocks, independent of account-list pagination.
    for(const post of db.records())if(post.kind==="post"&&post.dataset!=="demo"&&(post.platform!=="wechat"||post.url)){
      scheduleTask(db,{...commentTask(post,cycle),priority:post.publishedAt&&Date.parse(post.publishedAt)<now-30*DAY?10:0},now,owners);
    }
    for(const platform of ["wechat","channels","xhs","douyin"] as const)for(const keyword of SALES_SEARCH_KEYWORDS){
      scheduleTask(db,{key:`${cycle}:discovery:${platform}:${keyword}`,kind:"search",platform,sourceId:`discovery:${platform}`,cycle,params:platform==="xhs"?{keyword,page:1,time_filter:"一周内",sort_type:"general"}:platform==="douyin"?{keyword,cursor:0,sort_type:"2",publish_time:"7",content_type:"0"}:{keyword,business_type:platform==="wechat"?"article":"video",sort:"latest",publish_time:"week",raw:false}},now,owners);
    }
    for(const poll of db.db.prepare("SELECT body FROM collection_polls WHERE active_scan IS NULL AND next_due<=?").all(now))scheduleTask(db,JSON.parse(String(poll.body)),now,owners);
    enqueueMissingChannelsLinks(db);
    db.db.exec("COMMIT");
  }catch(error){db.db.exec("ROLLBACK");throw error;}
}
export async function runCollector(db: CollectorDatabase, maxMicro=limits().run, transport: typeof tregCall = tregCall, kind?: Task["kind"]) {
  const now=new Date().toISOString();
  db.db.exec("BEGIN IMMEDIATE");
  const lock=db.get("workerLease");
  if(lock&&lock>now){db.db.exec("COMMIT");return {calls:0,added:0,busy:true};}
  db.set("workerLease",new Date(Date.now()+600000).toISOString());db.db.exec("COMMIT");
  let spent=0,calls=0,added=0;
  try{
    const accounts=salesAccountDirectory(db);
    const owners=db.sources().filter(s=>!s.paused&&s.stableId&&accounts.some(a=>a.platform===s.platform&&a.stableId===s.stableId));
    if((db.get("serviceRetryAt")??"")>now)return {calls:0,added:0,busy:false};
    db.set("notice","");
    while(true){
      const task=db.claim(kind);if(!task)break;
      const source=db.sources().find(s=>s.id===task.sourceId)??(task.kind==="search"||task.sourceId.startsWith("discovery:")?{id:task.sourceId,platform:task.platform,name:`搜索「${task.params.keyword??"香港房产"}」`,stableId:null,url:null,mode:"live" as const,interval:15 as const,paused:false,discovery:null}:null);
      if(!source || source.paused){db.finish(task);failPoll(db,task);continue;}
      if((source.stableId&&!salesAccountDirectory(db).some(a=>a.platform===source.platform&&a.stableId===source.stableId))||(task.kind==="search"&&!SALES_SEARCH_KEYWORDS.some(k=>k===task.params.keyword))){db.finish(task);failPoll(db,task);continue;}
      const endpoint=endpointFor(task);
      const cached=db.response(task.requestKey);
      if(!cached && spent+endpoint.micro>maxMicro){db.finish(task,"本轮预算已用完，保留待更新。",true);db.set("notice","本轮预算已用完，剩余内容待更新。");break;}
      let reservation:string|undefined;
      try{
        let body:unknown;
        if(cached)body=(parseLossless(cached) as {result:unknown}).result;
        else{
          reservation=db.reserve(endpoint.id,endpoint.micro,task.requestKey);
          // A run reserves the quoted price before sending; timeout cannot free uncertain cost.
          spent+=endpoint.micro;calls++;
          db.set("workerLease",new Date(Date.now()+600000).toISOString());
          const result=await transport(endpoint,task.params,task.requestKey);
          db.settle(reservation,result.charged,result.raw);
          body=result.body;
          const meta=(parseLossless(result.raw) as {_treg:{http_status:number}})._treg;
          if(meta.http_status===402||meta.http_status===429){
            if(result.charged===0)db.db.prepare("UPDATE jobs SET request_key=? WHERE id=?").run(randomUUID(),task.id);
            db.set("serviceRetryAt",new Date(Date.now()+(meta.http_status===402?3600000:300000)).toISOString());
            const message=meta.http_status===402?"采集服务余额不足，已取得的数据可继续查看。":"采集服务暂时限流，稍后自动重试。";
            db.finish(task,message,true);db.set("notice",message);break;
          }
          if(meta.http_status>=400)throw new Error(`采集接口请求失败（${meta.http_status}）。`);
        }
        const page=normalizePage(task,body,source);
        db.db.exec("BEGIN IMMEDIATE");
        try{
          const progress=task.scan?pageProgress(db,task,page):null;
          if(task.kind==="share")db.putPostUrl(task.platform,task.post!.postId,page.records[0].url!);
          db.putRecords(page.records);added+=page.records.length;
          enqueueMissingChannelsLinks(db);
          for(const account of page.accounts)db.putAccount(account);
          for(const child of page.children){
            if(db.get("collection-scheduling-v2"))scheduleTask(db,child,Date.now(),owners);else db.enqueue(child);
          }
          if(page.next&&(progress?progress.continuePages:true)){
            const cursor=createHash("sha256").update(JSON.stringify(page.next)).digest("hex").slice(0,16);
            const oldPage=task.kind==="posts"&&page.records.length>0&&page.records.every(r=>r.publishedAt&&Date.parse(r.publishedAt)<Date.now()-30*86400000);
            const key=`${task.key.split(":page:")[0]}:page:${cursor}`;
            if(task.scan&&db.db.prepare("SELECT id FROM jobs WHERE job_key=?").get(key))throw new Error("分页游标重复，停止本轮检查。");
            db.enqueue({...task,key,params:page.next,priority:oldPage?10:task.scan&&task.kind==="posts"?1:task.priority,...(progress?{scan:progress.scan}:{})});
          }else if(progress){
            completePoll(db,{...task,scan:progress.scan});
          }
          if(task.kind==="posts"&&source.stableId)db.putSource({...source,mode:"live"});
          db.finish(task);db.db.exec("COMMIT");
        }catch(e){db.db.exec("ROLLBACK");throw e;}
      }catch(e){
        const message=e instanceof Error?e.message:"采集任务失败。";
        const budget=message.includes("预算上限");
        // Settled, invalid provider responses are terminal; retrying the same cached error adds no value.
        const uncertain=!!reservation&&!db.response(task.requestKey);
        db.finish(task,message,budget||(uncertain&&task.attempts<3));
        if(!budget&&!uncertain)failPoll(db,task);
        db.set("notice",budget?message:"部分内容更新失败，已取得的数据可继续查看。");
        if(budget||uncertain)break;
      }
    }
    return {calls,added,busy:false};
  }finally{db.set("workerLease","");}
}
export function retryFailed(db: CollectorDatabase) {
  // Explicit retry of settled errors must use a new provider request key and reserve again.
  db.db.prepare("UPDATE jobs SET status='pending',attempts=0,request_key=lower(hex(randomblob(16))),due=?,error=NULL WHERE status='failed'").run(new Date().toISOString());
}
export function taskForProbe(task: Omit<Task,"id"|"status"|"attempts"|"requestKey">): Task {
  return {...task,cycle:task.cycle??"probe:initial",id:task.key,status:"done",attempts:1,requestKey:task.key};
}
