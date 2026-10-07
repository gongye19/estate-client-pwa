import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {CollectorDatabase} from "../src/lib/collector/database.ts";
import {salesAccountDirectory} from "../src/lib/collector/sales-scope.ts";
import {monitorSnapshot} from "../src/lib/collector/snapshot.ts";
import {enqueueCycle,runCollector} from "../src/lib/collector/worker.ts";
import {snapshotIntent} from "../src/lib/intent/engine.ts";
import {intentContexts} from "../src/lib/intent/context.ts";
import type {Assessment} from "../src/lib/intent/model.ts";
import type {RecordItem,Source} from "../src/lib/domain.ts";

const post:RecordItem={id:"sale-post",nativeId:"p",postId:"p",platform:"xhs",dataset:"live",sourceId:"discovery:xhs",sourceName:"售房账号",kind:"post",parentId:null,authorName:"售房账号",authorId:"new-agent",text:"香港两房出售，售价600万，欢迎预约看楼",postTitle:"香港两房出售",textSource:"body",url:null,publishedAt:null,collectedOn:"2026-10-07",mediaPending:false,imageCount:0};
function recordDecision(db:CollectorDatabase,p:RecordItem,reason:Assessment["reason"],category="listing"){
  const records=db.records();snapshotIntent(db,records);
  const c=intentContexts(records,process.env.INTENT_MODEL||process.env.LLM_MODEL||"unconfigured").get(p.id)!;
  const body:Assessment={id:p.id,decision:reason==="buyer_request"?"positive":"negative",reason,evidence:[{source_id:p.id,quote:p.text}],needs:[]};
  db.db.prepare("INSERT OR REPLACE INTO intent_results(record_id,signature,body,created,retry_at) VALUES(?,?,?,?,?)").run(p.id,c.signature,JSON.stringify(body),"test","test");
  db.db.prepare("INSERT OR REPLACE INTO intent_posts VALUES(?,?)").run(c.postSignature!,JSON.stringify({id:p.id,category,subject:p.postTitle,current_listing:category==="listing"}));
}

test("sale account discovery requires current seller-post evidence and separates buyers, rentals and platform IDs",()=>{
  const db=new CollectorDatabase(":memory:");
  try{
    for(const id of ["new-agent","buyer","rental"])db.putAccount({platform:"xhs",name:id,stableId:id,url:null,aliases:[],verifiedOn:"2026-10-07",discovery:"关键词搜索"});
    db.putAccount({platform:"douyin",name:"same-string-other-platform",stableId:"new-agent",url:null,aliases:[],verifiedOn:"2026-10-07",discovery:"关键词搜索"});
    const buyer={...post,id:"buyer-post",nativeId:"buyer-p",postId:"buyer-p",authorId:"buyer",text:"我准备买香港两房，求推荐"};
    const rental={...post,id:"rental-post",nativeId:"rental-p",postId:"rental-p",authorId:"rental",text:"香港两房出租，月租18000"};
    db.putRecords([post,buyer,rental]);
    assert.ok(!salesAccountDirectory(db).some(a=>a.stableId==="new-agent"),"A search match alone cannot qualify an agent");
    recordDecision(db,post,"seller_listing");recordDecision(db,buyer,"buyer_request","buyer_request");recordDecision(db,rental,"rental_only","rental");
    const accounts=salesAccountDirectory(db);
    assert.ok(accounts.some(a=>a.platform==="xhs"&&a.stableId==="new-agent"));
    assert.ok(!accounts.some(a=>a.platform==="douyin"&&a.stableId==="new-agent"));
    assert.ok(!accounts.some(a=>["buyer","rental"].includes(a.stableId)));
    recordDecision(db,rental,"seller_listing","rental");
    assert.ok(!salesAccountDirectory(db).some(a=>a.stableId==="rental"),"Rent-only post facts veto an inconsistent seller label");
    db.putRecords([{...post,text:"其实只出租，没有出售"}]);
    assert.ok(!salesAccountDirectory(db).some(a=>a.stableId==="new-agent"),"An edited post invalidates prior sale-role evidence");
  }finally{db.close();}
});

test("sale snapshot hides identity-only accounts and an unqualified pool, without removing raw evidence",()=>{
  const db=new CollectorDatabase(":memory:");
  try{
    db.putAccount({platform:"xhs",name:"香港租房中介",stableId:"rent-agent",url:null,aliases:[],verifiedOn:"2026-10-07",discovery:"搜索结果"});
    db.putSource({id:"rent-source",platform:"xhs",name:"香港租房中介",stableId:"rent-agent",url:null,mode:"live",paused:false,interval:15,discovery:null});
    db.putRecords([{...post,authorId:"rent-agent",text:"香港套房出租"}]);
    const snapshot=monitorSnapshot(db);
    assert.ok(!snapshot.status.directory.some(a=>a.stableId==="rent-agent"));
    assert.ok(!snapshot.status.sources.some(s=>s.id==="rent-source"));
    assert.equal(db.records().length,1);assert.ok(db.directory().some(a=>a.stableId==="rent-agent"));
    enqueueCycle(db,true);
    const tasks=db.db.prepare("SELECT body FROM jobs WHERE status='pending'").all().map(r=>JSON.parse(String(r.body)));
    assert.ok(!tasks.some(t=>t.sourceId==="rent-source"));
    assert.ok(tasks.filter(t=>t.kind==="search").every(t=>["香港买房","香港新盘"].includes(t.params.keyword)));
  }finally{db.close();}
});

test("legacy misidentified default migrates once, cancels its queued work and preserves originals and spending",()=>{
  const folder=mkdtempSync(join(tmpdir(),"sale-scope-")),path=join(folder,"collector.sqlite");
  let db=new CollectorDatabase(path);
  const wrong:Source={id:"xhs-evan",platform:"xhs",name:"美联Evan探房",stableId:"6aaf53aa0000000013003001",url:null,mode:"live",paused:false,interval:15,discovery:null};
  try{
    db.putSource(wrong);db.putRecords([{...post,sourceId:wrong.id,authorId:wrong.stableId}]);
    db.enqueue({key:"legacy:evan",platform:"xhs",sourceId:wrong.id,kind:"posts",params:{user_id:wrong.stableId!}});
    const charged=db.reserve("previous-paid-call",1000,"paid-before-migration");db.settle(charged,1000,"{}");
    db.db.prepare("DELETE FROM settings WHERE key='sales-scope-v1'").run();db.close();
    db=new CollectorDatabase(path);
    assert.equal(db.sources().find(s=>s.id===wrong.id)?.paused,true);
    assert.equal(db.sources().find(s=>s.id===wrong.id)?.name,"Evan看房日记");
    assert.equal(db.sources().filter(s=>s.id==="xhs-chris").length,1);
    assert.equal(db.records().length,1);assert.equal(db.status().dailySpentUsd,.001);
    assert.equal(db.db.prepare("SELECT status FROM jobs WHERE job_key='legacy:evan'").get()?.status,"cancelled");
    db.close();db=new CollectorDatabase(path);
    assert.equal(db.sources().filter(s=>s.id==="xhs-chris").length,1);
  }finally{db.close();rmSync(folder,{recursive:true,force:true});}
});

test("legacy unqualified jobs are stopped before a paid API call",async()=>{
  const db=new CollectorDatabase(":memory:");let calls=0;
  try{
    db.putSource({id:"rental",platform:"xhs",name:"纯租房",stableId:"rent-only",url:null,mode:"live",paused:false,interval:15,discovery:null});
    db.enqueue({key:"legacy:rental",platform:"xhs",sourceId:"rental",kind:"posts",params:{user_id:"rent-only"}});
    db.enqueue({key:"legacy:search",platform:"xhs",sourceId:"discovery:xhs",kind:"search",params:{keyword:"香港租房"}});
    const result=await runCollector(db,10000,async()=>{calls++;throw Error("must not reach the provider");});
    assert.equal(calls,0);assert.equal(result.calls,0);assert.equal(db.status().dailySpentUsd,0);
  }finally{db.close();}
});
