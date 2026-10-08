import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CollectorDatabase } from "../src/lib/collector/database.ts";
import { channelsShareUrl, normalizePage, providerData, sourceTask } from "../src/lib/collector/platforms.ts";
import { parseLossless, type Task } from "../src/lib/collector/types.ts";
import { enqueueMissingChannelsLinks, runCollector, taskForProbe } from "../src/lib/collector/worker.ts";
import { PGlite } from "@electric-sql/pglite";
import { allowLocalRequest } from "../src/lib/collector/request.ts";
import { hasPotentialIntent, customerKey, type Platform, type RecordItem, type Source } from "../src/lib/domain.ts";
import { snapshotIntent } from "../src/lib/intent/engine.ts";
import { intentContexts } from "../src/lib/intent/context.ts";
import { SALES_ACCOUNT_SEEDS } from "../src/lib/sales-account-seeds.ts";

function fixture(name:string){return parseLossless(readFileSync(new URL(`./fixtures/${name}.json`,import.meta.url),"utf8"));}
const source=(platform:Platform):Source=>({id:`source:${platform}`,platform,name:"已核验账号",stableId:SALES_ACCOUNT_SEEDS.find(a=>a.platform===platform)!.stableId,mode:"live",interval:15,paused:false,url:null,discovery:null});
const post=(platform:Platform):RecordItem=>({id:`${platform}:post`,nativeId:"123",postId:"123",platform,dataset:"live",sourceId:source(platform).id,sourceName:"已核验账号",kind:"post",authorName:"已核验账号",authorId:"verified",text:"香港看房",postTitle:"香港置业房源",url:"https://mp.weixin.qq.com/s?__biz=stable&mid=123&idx=1",publishedAt:null,collectedOn:"2026-10-03",mediaPending:false,imageCount:0,parentId:null});
const task=(platform:Platform,kind:Task["kind"]="comments"):Task=>taskForProbe({key:`test:${platform}:${kind}`,platform,kind,sourceId:source(platform).id,params:{},post:post(platform)});

test("Channels original links are paid once per video and retained across comment updates",async()=>{
  const db=new CollectorDatabase(":memory:");db.putSource(source("channels"));
  const first={...post("channels"),id:"lead:1",kind:"comment" as const,url:null,text:"请问这个房子多少钱？"};
  const second={...first,id:"lead:2",text:"面积多少？"};
  db.putRecords([first,second,{...first,id:"noise",postId:"456",text:"[鼓掌]"}]);
  snapshotIntent(db,db.records());
  for(const r of [first,second]){const c=intentContexts(db.records(),"unconfigured").get(r.id)!;db.db.prepare("INSERT INTO intent_results(record_id,signature,body,created,retry_at) VALUES(?,?,?,?,?)").run(r.id,c.signature,JSON.stringify({id:r.id,decision:"positive"}),"test","test");}
  enqueueMissingChannelsLinks(db);enqueueMissingChannelsLinks(db);
  assert.equal(db.status().pending,1);
  let calls=0;
  const transport=async()=>{
    calls++;const body={code:200,data:{feedH5Url:"https://weixin.qq.com/sph/Example",urlList:[{objectId:"123",feedH5Url:"https://weixin.qq.com/sph/Example"}]}};
    return {body,charged:10000,raw:JSON.stringify({result:body,_treg:{http_status:200,charged_micro:10000}})};
  };
  try{
    await runCollector(db,10000,transport,"share");
    assert.equal(calls,1);assert.equal(db.status().dailySpentUsd,.01);
    assert.ok(db.records().filter(r=>r.postId==="123").every(r=>r.url==="https://weixin.qq.com/sph/Example"));
    db.putRecords([{...first,text:"更新原文"},{...first,id:"lead:3"}]);
    enqueueMissingChannelsLinks(db);await runCollector(db,10000,transport,"share");
    assert.equal(calls,1,"Updated and newly collected comments reuse the persistent post URL");
    assert.equal(db.records().find(r=>r.id==="lead:3")?.url,"https://weixin.qq.com/sph/Example");
    assert.equal(db.records().find(r=>r.id==="noise")?.url,null);
    assert.equal(channelsShareUrl("https://wxapp.tc.qq.com/video.mp4"),null);
    assert.equal(channelsShareUrl("https://weixin.qq.com.evil/sph/Example"),null);
    assert.equal(channelsShareUrl("javascript:alert(1)"),null);
    assert.throws(()=>normalizePage({...task("channels","share"),params:{object_id:"wrong"}},{code:200,data:{feedH5Url:"https://weixin.qq.com/sph/Example"}},source("channels")),/对应视频/);
  }finally{db.close();}
});

test("Local same-origin actions accept Next's normalized localhost and reject cross-site callers",()=>{
  assert.ok(allowLocalRequest("http://localhost:3001/api/monitor","127.0.0.1:3001","http://127.0.0.1:3001",true));
  assert.ok(allowLocalRequest("http://localhost:3000/api/monitor","localhost:3000","http://localhost:3000",true));
  assert.equal(allowLocalRequest("http://localhost:3001/api/monitor","127.0.0.1:3001","https://example.com",true),false);
  assert.equal(allowLocalRequest("http://localhost:3001/api/monitor","127.0.0.1:3001",null,true),false);
  assert.equal(allowLocalRequest("http://localhost:3001/api/monitor","example.com",null),false);
  assert.equal(allowLocalRequest("http://localhost:3001/api/monitor","127.0.0.1:3001","http://127.0.0.1:3002",true),false);
});

test("LAN preview is explicitly scoped to one private origin and keeps mutation origin checks",()=>{
  const lan="http://10.20.5.199:3002";
  assert.equal(allowLocalRequest("http://localhost:3002/api/monitor","10.20.5.199:3002",null,false,""),false);
  assert.ok(allowLocalRequest("http://localhost:3002/api/monitor","10.20.5.199:3002",null,false,lan));
  assert.ok(allowLocalRequest(`${lan}/api/monitor`,"10.20.5.199:3002",lan,true,lan));
  assert.equal(allowLocalRequest(`${lan}/api/monitor`,"10.20.5.199:3002","https://example.com",true,lan),false);
  assert.equal(allowLocalRequest(`${lan}/api/monitor`,"10.20.5.199:3002",null,true,lan),false);
  assert.equal(allowLocalRequest(`${lan}/api/monitor`,"10.20.5.199:3003",null,false,lan),false);
  assert.equal(allowLocalRequest("http://localhost:3002/api/monitor","10.20.5.200:3002",null,false,lan),false);
  assert.equal(allowLocalRequest("http://localhost:3002/api/monitor","example.com",null,false,"http://example.com"),false);
  assert.equal(allowLocalRequest("http://localhost:3002/api/monitor","8.8.8.8:3002",null,false,"http://8.8.8.8:3002"),false);
});

test("Actual provider shapes preserve long IDs, user handles, parents and complete cursor fields",()=>{
  for(const platform of ["wechat","channels","xhs","douyin"] as const){
    const page=normalizePage(task(platform),fixture(`${platform}-comments`),source(platform));
    assert.equal(page.records.length,1);
    assert.equal(typeof page.records[0].nativeId,"string");
    assert.ok(page.records[0].authorId);
    assert.equal(page.records[0].kind,"comment");
    if(platform==="channels")assert.equal(page.records[0].nativeId,"15014187311689111844");
    if(platform==="xhs"){
      assert.equal(page.records[0].authorHandle,"42221091539");
      assert.deepEqual(page.next,{cursor:"6abc7cb7000000001202b96b",index:2,pageArea:"ALL"});
    }
  }
  const dy=normalizePage(task("douyin","search"),fixture("douyin-search"),source("douyin"));
  assert.equal(dy.records.length,4,"A nested search array is not mistaken for empty results");
  assert.equal(dy.records[0].nativeId,"7691917332016401705");
  const xhs=normalizePage(task("xhs","detail"),fixture("xhs-detail"),source("xhs"));
  assert.ok(hasPotentialIntent(xhs.records[0]),"Full-text buyer posts can be classified after detail retrieval; inbox scope is separate");
  assert.equal(xhs.records[0].publishedAt,"2026-09-27T05:34:08.000Z");
  const channels=normalizePage(task("channels","detail"),fixture("channels-detail"),source("channels"));
  assert.equal(channels.records[0].nativeId,"15024090323863079019");
  assert.ok(!hasPotentialIntent(dy.records[0]),"Agent/search previews never become buyer leads");
  assert.throws(()=>providerData({code:200,data:{error:"expired session"}}));
  assert.throws(()=>providerData({code:200,data:{status_code:1001,comments:[]}}));
  assert.throws(()=>normalizePage(task("xhs"),{code:200,data:{comments:[],has_more:true,cursor:"broken"}},source("xhs")));
});

test("Budget reservation is durable, idempotent, atomic across connections, and preserves uncertain costs",()=>{
  const root=mkdtempSync(join(tmpdir(),"estate-collector-"));const path=join(root,"db.sqlite");
  const original=process.env.COLLECTOR_DAILY_USD;process.env.COLLECTOR_DAILY_USD="0.02";
  const a=new CollectorDatabase(path),b=new CollectorDatabase(path);
  try{
    const id=a.reserve("verified",10000,"request-1");assert.equal(b.reserve("verified",10000,"request-1"),id);
    b.reserve("verified",10000,"request-2");assert.throws(()=>a.reserve("verified",1000,"request-3"),/预算/);
    assert.equal(a.status().dailySpentUsd,.02);
    a.settle(id,0,'{"result":{}}');assert.equal(b.status().dailySpentUsd,.01);
    a.reserve("verified",10000,"request-3");assert.equal(a.status().dailySpentUsd,.02);
    const r=post("wechat");a.putRecords([r]);b.putRecords([{...r,text:"更新的原文"}]);assert.equal(a.records().length,1);
    assert.equal(a.records()[0].text,"更新的原文");
  }finally{a.close();b.close();rmSync(root,{recursive:true,force:true});if(original===undefined)delete process.env.COLLECTOR_DAILY_USD;else process.env.COLLECTOR_DAILY_USD=original;}
});

test("Worker queues pagination, caps each run, and a restart reuses a settled response without paying again",async()=>{
  const db=new CollectorDatabase(":memory:");db.putSource(source("xhs"));
  db.enqueue({...task("xhs"),key:"run:comments",params:{note_id:"123"}});
  let calls=0;
  const transport=async()=>{
    calls++;const body=fixture("xhs-comments");
    return {raw:JSON.stringify({result:body,_treg:{http_status:200,charged_micro:10000}}),charged:10000,body};
  };
  try{
    const first=await runCollector(db,10000,transport);assert.equal(first.calls,1);assert.equal(calls,1);
    assert.ok(db.status().pending>0);assert.equal(db.records().length,1);
    const row=db.db.prepare("SELECT id FROM jobs WHERE job_key='run:comments'").get()!;
    db.db.prepare("UPDATE jobs SET status='pending',due=? WHERE id=?").run(new Date().toISOString(),String(row.id));
    await runCollector(db,1,transport);assert.equal(calls,1,"Recovering the original page uses its retained response");
    assert.equal(db.records().length,1);assert.equal(db.status().dailySpentUsd,.01);
  }finally{db.close();}
});

test("Live and archived identity share a profile, while advertiser replies are excluded",()=>{
  const a={...post("wechat"),kind:"comment" as const,authorId:"open-id",authorIdScope:"wechat-biz:stable"};
  assert.equal(customerKey(a),customerKey({...a,dataset:"snapshot"}));
  assert.notEqual(customerKey(a),customerKey({...a,authorIdScope:"wechat-biz:another"}));
  for(const text of ["您好，请问您找到合适的房子了吗，我这边有符合您需求的房源", "港岛北角带天台的房子考虑吗？","預算多少？我是香港本地人，從事地產行業15年，一定幫到你手。"])assert.equal(hasPotentialIntent({...a,text}),false);
  assert.ok(hasPotentialIntent({...a,text:"面积？也不能说？"}));
  assert.throws(()=>sourceTask({...source("xhs"),stableId:null},"cycle"));
});

test("Supabase collection is transactional, owner/member scoped, and independent of paid subscriptions",async()=>{
  const db=new PGlite();
  const workspace="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222",owner="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",outsider="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  try{
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to anon,authenticated,service_role;`);
    for(const name of ["202610020001_initial","202610030001_collector_records"])await db.exec(readFileSync(new URL(`../supabase/migrations/${name}.sql`,import.meta.url),"utf8"));
    await db.query("insert into auth.users values($1),($2)",[owner,outsider]);
    await db.query("insert into public.workspaces(id,owner_id,name)values($1,$2,'A'),($3,$4,'B')",[workspace,owner,other,outsider]);
    const rows=[{...post("wechat"),potentialIntent:false}];
    await db.exec("set role service_role");
    await db.query("select public.sync_collector_snapshot($1,$2::jsonb,$3::jsonb)",[workspace,JSON.stringify(rows),JSON.stringify([source("wechat")])]);
    await db.query("select public.sync_collector_snapshot($1,$2::jsonb,'[]'::jsonb)",[workspace,JSON.stringify(rows)]);
    assert.equal((await db.query<{n:number}>("select count(*)::integer n from collector_records")).rows[0].n,1);
    assert.equal((await db.query<{n:number}>("select count(*)::integer n from collector_sources")).rows[0].n,0);
    const invalid=[{...rows[0],id:"valid2"},{...rows[0],id:"invalid",platform:"unknown"}];
    await assert.rejects(db.query("select public.sync_collector_snapshot($1,$2::jsonb,'[]'::jsonb)",[workspace,JSON.stringify(invalid)]));
    assert.equal((await db.query<{n:number}>("select count(*)::integer n from collector_records")).rows[0].n,1,"A failed snapshot cannot partially overwrite storage");
    await db.exec("reset role;set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
    assert.equal((await db.query("select * from collector_records")).rows.length,1);
    await assert.rejects(db.query("select public.sync_collector_snapshot($1,'[]'::jsonb,'[]'::jsonb)",[workspace]),/permission denied/);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[outsider]);
    assert.equal((await db.query("select * from collector_records")).rows.length,0);
    await db.exec("reset role;set role anon");
    await assert.rejects(db.query("select * from collector_records"),/permission denied/);
  }finally{await db.close();}
});
