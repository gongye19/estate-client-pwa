import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync,rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CollectorDatabase } from "../src/lib/collector/database.ts";
import { commentTask,normalizePage,sourceTask } from "../src/lib/collector/platforms.ts";
import { completePoll,DAY,FULL_SCAN_INTERVAL,HOUR,migrateLegacyQueue,pageProgress,pollInterval,resourceKey,scheduleTask } from "../src/lib/collector/scheduling.ts";
import { enqueueCycle,runCollector,taskForProbe } from "../src/lib/collector/worker.ts";
import { SALES_ACCOUNT_SEEDS } from "../src/lib/sales-account-seeds.ts";
import type { RecordItem,Source,Platform } from "../src/lib/domain.ts";
import type { Page,Task } from "../src/lib/collector/types.ts";

const now=Date.now();
function source(platform:Platform):Source{return {id:`source:${platform}`,platform,name:"售房账号",stableId:SALES_ACCOUNT_SEEDS.find(a=>a.platform===platform)!.stableId,url:null,mode:"live",paused:false,interval:15,discovery:null};}
function post(platform:Platform,id="123"):RecordItem{return {id:`${platform}:${id}:post:${id}`,nativeId:id,postId:id,platform,dataset:"live",sourceId:source(platform).id,sourceName:"售房账号",kind:"post",parentId:null,authorName:"代理",authorId:source(platform).stableId,text:"香港新盘出售",postTitle:"香港新盘出售",url:"https://mp.weixin.qq.com/s?__biz=stable&mid=123&idx=1",publishedAt:new Date(now-HOUR).toISOString(),collectedOn:new Date(now).toISOString().slice(0,10),mediaPending:false,imageCount:0};}
function queued(db:CollectorDatabase,kind?:Task["kind"]):Task[]{return db.db.prepare("SELECT * FROM jobs WHERE status='pending'").all().map(r=>({...JSON.parse(String(r.body)),id:r.id,requestKey:r.request_key,status:"pending",attempts:0})).filter(t=>!kind||t.kind===kind);}
function done(db:CollectorDatabase,task:Task,changes=0,at=now){db.finish(task);completePoll(db,{...task,scan:{...task.scan!,changes}},at);}
const emptyPage:Page={records:[],accounts:[],children:[],next:{cursor:"next"}};

test("manual and scheduled refreshes share due work across connections, sources and restarts",()=>{
  const folder=mkdtempSync(join(tmpdir(),"estate-polls-")),path=join(folder,"db.sqlite");
  const a=new CollectorDatabase(path),b=new CollectorDatabase(path);
  try{
    a.putSource(source("xhs"));a.putRecords([post("xhs")]);
    enqueueCycle(a,false,now);enqueueCycle(b,true,now+1000);enqueueCycle(a,true,now+900000);
    assert.equal(queued(a,"posts").length,2,"One default WeChat source plus one XHS source");
    assert.equal(queued(a,"search").length,8);
    assert.equal(queued(a,"comments").length,1);
    const task=queued(a,"comments")[0];done(a,task,0,now);
    scheduleTask(b,{...commentTask(post("xhs"),"another-cycle"),sourceId:"discovery:xhs"},now+HOUR);
    assert.equal(queued(a,"comments").length,0,"Discovery does not bypass the existing thread clock");
    scheduleTask(b,commentTask(post("xhs"),"next"),now+6*HOUR);
    assert.equal(queued(a,"comments").length,1);
    assert.equal(queued(a,"comments")[0].scan?.mode,"incremental");
    assert.equal(a.status().dailySpentUsd,0);
  }finally{a.close();b.close();rmSync(folder,{recursive:true,force:true});}
});

test("search is daily and one-page while account/post work has higher priority",()=>{
  const db=new CollectorDatabase(":memory:");
  try{
    enqueueCycle(db,false,now);
    const searches=queued(db,"search");assert.equal(searches.length,8);
    for(const task of searches){
      assert.equal(task.priority,5);
      assert.equal(pageProgress(db,task,emptyPage,now).continuePages,false);
      done(db,task,0,now);
    }
    enqueueCycle(db,true,now+12*HOUR);assert.equal(queued(db,"search").length,0);
    enqueueCycle(db,false,now+DAY);assert.equal(queued(db,"search").length,8);
    assert.ok(queued(db,"posts").every(t=>(t.priority??0)<5));
  }finally{db.close();}
});

test("incremental latest-first pages stop after two known pages; new replies reset the boundary",()=>{
  const db=new CollectorDatabase(":memory:");
  try{
    const p=post("xhs"),row={...p,id:"comment",kind:"comment" as const,text:"请问面积？",replyCount:1};db.putRecords([row]);
    scheduleTask(db,commentTask(p,"first"),now);const initial=queued(db)[0];done(db,initial,0,now);
    scheduleTask(db,commentTask(p,"second"),now+6*HOUR);const task=queued(db)[0];
    const page={...emptyPage,records:[row]};
    const first=pageProgress(db,task,page,now+6*HOUR);assert.equal(first.continuePages,true);
    const second=pageProgress(db,{...task,scan:first.scan},page,now+6*HOUR);assert.equal(second.continuePages,false);
    const changed=pageProgress(db,{...task,scan:first.scan},{...page,records:[{...row,replyCount:2}]},now+6*HOUR);
    assert.equal(changed.scan.knownPages,0);assert.equal(changed.continuePages,true);
    assert.equal(pageProgress(db,{...task,scan:{...task.scan!,mode:"full",knownPages:4}},page,now).continuePages,true);
    scheduleTask(db,sourceTask(source("xhs"),"account"),now);
    const account=queued(db,"posts")[0];
    assert.equal(pageProgress(db,{...account,scan:{...account.scan!,mode:"incremental",knownPages:1}},{...emptyPage,records:[{...row,kind:"post",text:"short preview"}]},now).continuePages,false);
  }finally{db.close();}
});

test("unordered comments and replies never stop just because returned records are known",()=>{
  const db=new CollectorDatabase(":memory:");
  try{
    for(const platform of ["wechat","channels","douyin","xhs"] as const){
      const p=post(platform);db.putRecords([p]);
      scheduleTask(db,commentTask(p,"test"),now);const task=queued(db,"comments").find(t=>t.platform===platform)!;
      const unordered={...task,params:{},scan:{...task.scan!,mode:"incremental" as const,knownPages:10}};
      assert.equal(pageProgress(db,unordered,{...emptyPage,records:[p]},now).continuePages,true);
      assert.equal(pageProgress(db,{...unordered,kind:"replies"},{...emptyPage,records:[p]},now).continuePages,true);
    }
  }finally{db.close();}
});

test("activity clocks cool quiet threads, heat recent changes and keep periodic old-post coverage",()=>{
  const db=new CollectorDatabase(":memory:");
  try{
    const root=commentTask(post("xhs"),"test");
    assert.equal(pollInterval(root,1,0,now),3*HOUR);
    assert.equal(pollInterval(root,0,1,now),6*HOUR);
    assert.equal(pollInterval(root,0,2,now),DAY);
    assert.equal(pollInterval(root,0,4,now),3*DAY);
    assert.equal(pollInterval(root,0,6,now),7*DAY);
    assert.equal(pollInterval({...root,post:{...root.post!,publishedAt:new Date(now-60*DAY).toISOString()}},0,1,now),7*DAY);
    scheduleTask(db,root,now);const task=queued(db)[0];
    const history={...post("xhs"),id:"old",kind:"comment" as const,publishedAt:new Date(now-60*DAY).toISOString()};
    assert.equal(pageProgress(db,task,{...emptyPage,records:[history]},now).scan.changes,0);
    assert.equal(pageProgress(db,task,{...emptyPage,records:[{...history,publishedAt:new Date(now-HOUR).toISOString()}]},now).scan.changes,1);
    done(db,task,0,now);
    scheduleTask(db,root,now+FULL_SCAN_INTERVAL);assert.equal(queued(db)[0].scan?.mode,"full");
  }finally{db.close();}
});

test("unchanged reply counts reuse state, changed counts wake the existing reply resource",()=>{
  const db=new CollectorDatabase(":memory:");
  try{
    const root={...commentTask(post("xhs"),"test"),kind:"replies" as const,parentId:"parent",observedReplies:2,params:{note_id:"123",comment_id:"parent",index:1}};
    scheduleTask(db,root,now);done(db,queued(db)[0],0,now);
    scheduleTask(db,{...root,key:"different",sourceId:"discovery:xhs"},now+HOUR);assert.equal(queued(db).length,0);
    scheduleTask(db,{...root,observedReplies:3},now+HOUR);assert.equal(queued(db).length,1);
    scheduleTask(db,{...root,observedReplies:3},now+HOUR);assert.equal(queued(db).length,1);
    assert.equal(resourceKey(root),resourceKey({...root,sourceId:"other",cycle:"different"}));
  }finally{db.close();}
});

test("legacy queue compaction keeps raw data, charged ledger and uncertain idempotency keys",()=>{
  const db=new CollectorDatabase(":memory:");
  try{
    db.putRecords([post("xhs")]);
    for(const key of ["unsent","settled","unknown"])db.enqueue({...commentTask(post("xhs"),key),key});
    const rows=queued(db);const settled=rows.find(r=>r.key==="settled")!,unknown=rows.find(r=>r.key==="unknown")!;
    db.settle(db.reserve("paid",1000,settled.requestKey),1000,"{}");
    db.reserve("unknown",1000,unknown.requestKey);
    migrateLegacyQueue(db);migrateLegacyQueue(db);
    assert.equal(queued(db).length,1);assert.equal(queued(db)[0].requestKey,unknown.requestKey);
    scheduleTask(db,commentTask(post("xhs"),"new-policy"),now);
    assert.equal(queued(db).length,1,"The new scheduler must not create a parallel request for an unknown legacy payment");
    assert.equal(db.db.prepare("SELECT active_scan FROM collection_polls").get()?.active_scan,null);
    assert.equal(db.records().length,1);assert.equal(db.status().dailySpentUsd,.002);
  }finally{db.close();}
});

test("managed worker resumes paid pagination after restart and manual refresh never adds a second scan",async()=>{
  const folder=mkdtempSync(join(tmpdir(),"estate-progress-")),path=join(folder,"db.sqlite");let db=new CollectorDatabase(path),calls=0;
  const transport=async()=>{calls++;const body={code:200,data:{comments:[{id:`comment-${calls}`,content:"咨询面积",user:{userid:"buyer",nickname:"买家"},time:Math.floor(now/1000),sub_comment_count:0}],has_more:calls===1,cursor:JSON.stringify({cursor:"second",index:2,pageArea:"ALL"})}};return {body,charged:10000,raw:JSON.stringify({result:body,_treg:{http_status:200,charged_micro:10000}})};};
  try{
    db.putSource(source("xhs"));db.putRecords([post("xhs")]);enqueueCycle(db,false);
    await runCollector(db,10000,transport,"comments");assert.equal(calls,1);
    assert.equal(queued(db,"comments").length,1);assert.equal(queued(db,"comments")[0].scan?.page,1);
    db.close();db=new CollectorDatabase(path);enqueueCycle(db,true);
    assert.equal(queued(db,"comments").length,1);
    db.db.prepare("UPDATE jobs SET due=? WHERE status='pending'").run(new Date(now-HOUR).toISOString());
    await runCollector(db,10000,transport,"comments");assert.equal(calls,2);assert.equal(db.records().filter(r=>r.kind==="comment").length,2);
    enqueueCycle(db,true);assert.equal(queued(db,"comments").length,0);assert.equal(db.status().dailySpentUsd,.02);
  }finally{db.close();rmSync(folder,{recursive:true,force:true});}
});

test("exhausted total cap blocks transport without discarding a managed continuation",async()=>{
  const db=new CollectorDatabase(":memory:");const original=process.env.COLLECTOR_TOTAL_USD;process.env.COLLECTOR_TOTAL_USD="0.01";
  try{
    db.putSource(source("xhs"));db.settle(db.reserve("previous",10000,"previous"),10000,"{}");
    scheduleTask(db,commentTask(post("xhs"),"test"),now);let calls=0;
    await runCollector(db,50000,async()=>{calls++;throw Error("must never call paid transport");});
    assert.equal(calls,0);assert.equal(db.status().dailySpentUsd,.01);assert.equal(queued(db).length,1);
    assert.ok(db.db.prepare("SELECT active_scan FROM collection_polls").get()?.active_scan);
  }finally{db.close();if(original===undefined)delete process.env.COLLECTOR_TOTAL_USD;else process.env.COLLECTOR_TOTAL_USD=original;}
});

test("reply metadata preserves observed counts and previews without inventing completeness",()=>{
  const p=post("xhs");const task=taskForProbe(commentTask(p,"test"));
  const page=normalizePage(task,{code:200,data:{comments:[{id:"parent",content:"几钱",user:{userid:"buyer"},sub_comment_count:3,sub_comments:[{id:"reply",content:"补充",user:{userid:"buyer"}}]}],has_more:false}},source("xhs"));
  assert.equal(page.records[0].replyCount,3);assert.equal(page.records.length,2);assert.equal(page.children[0].observedReplies,3);
  assert.equal(page.children[0].kind,"replies");
});

test("quiet-thread simulation reduces repeated checks without suppressing the next due check",()=>{
  const db=new CollectorDatabase(":memory:");let checks=0;
  try{
    const root=commentTask(post("xhs"),"test");
    for(const hours of [0,6,12,18]){
      const at=now+hours*HOUR;scheduleTask(db,root,at);
      const task=queued(db)[0];if(task){checks++;done(db,task,0,at);}
    }
    assert.equal(checks,2,"Four uniform polls become two empty-thread checks in this fixture");
    scheduleTask(db,root,now+30*HOUR);assert.equal(queued(db).length,1);
  }finally{db.close();}
});

test("cancelled scans can be recovered but unresolved paid failures never get a new request key",()=>{
  const db=new CollectorDatabase(":memory:");
  try{
    const root=commentTask(post("xhs"),"test");scheduleTask(db,root,now);
    const cancelled=queued(db)[0];db.db.prepare("UPDATE jobs SET status='cancelled' WHERE id=?").run(cancelled.id);
    scheduleTask(db,root,now);const recovered=queued(db)[0];assert.notEqual(recovered.requestKey,cancelled.requestKey);
    db.reserve("uncertain",10000,recovered.requestKey);
    db.db.prepare("UPDATE jobs SET status='failed' WHERE id=?").run(recovered.id);
    scheduleTask(db,root,now+DAY);assert.equal(queued(db).length,0);
    assert.equal(db.db.prepare("SELECT active_scan FROM collection_polls").get()?.active_scan,recovered.scan?.id);
  }finally{db.close();}
});

test("settled invalid responses back off without losing the charge or automatically looping",async()=>{
  const db=new CollectorDatabase(":memory:");let calls=0;
  try{
    db.putSource(source("xhs"));db.set("collection-scheduling-v2","1");
    const root=commentTask(post("xhs"),"test");scheduleTask(db,root,now);
    const transport=async()=>{calls++;const body={code:200,data:{broken:true}};return {body,charged:10000,raw:JSON.stringify({result:body,_treg:{http_status:200,charged_micro:10000}})};};
    await runCollector(db,10000,transport);scheduleTask(db,root,now+HOUR);await runCollector(db,10000,transport);
    assert.equal(calls,1);assert.equal(db.status().dailySpentUsd,.01);assert.equal(db.status().failed,1);
  }finally{db.close();}
});

test("discovered-thread work stays below the pool and is promoted without a new request when its author is monitored",()=>{
  const db=new CollectorDatabase(":memory:");
  try{
    const root={...commentTask(post("xhs"),"search"),sourceId:"discovery:xhs"};
    scheduleTask(db,root,now);const first=queued(db)[0];assert.equal(first.priority,3);
    // Also covers a resource already queued before the priority policy update.
    db.db.prepare("UPDATE jobs SET body=json_set(body,'$.priority',0)").run();
    scheduleTask(db,root,now);assert.equal(queued(db)[0].priority,3);
    db.putSource(source("xhs"));scheduleTask(db,{...root,priority:3},now,[source("xhs")]);
    const promoted=queued(db)[0];assert.equal(queued(db).length,1);assert.equal(promoted.priority,0);
    assert.equal(promoted.sourceId,source("xhs").id);assert.equal(promoted.requestKey,first.requestKey);
    const another={...root,post:post("xhs","456")};scheduleTask(db,another,now,[source("xhs")]);
    assert.equal(queued(db).find(t=>t.post?.postId==="456")?.priority,0,"Search results belonging to monitored authors inherit pool priority");
  }finally{db.close();}
});
