// Import already-paid responses into the durable collector. No API call is made here.
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { CollectorDatabase } from "../src/lib/collector/database.ts";
import { normalizePage, endpointFor, sourceTask } from "../src/lib/collector/platforms.ts";
import { taskForProbe } from "../src/lib/collector/worker.ts";
import { parseLossless, type Task, type Params } from "../src/lib/collector/types.ts";
import type { RecordItem, Source } from "../src/lib/domain.ts";

const path=resolve(process.argv[2]??".ui-quality-gate/live-probes");
const db=new CollectorDatabase();
const sources:Source[]=[
  {id:"jianguan",platform:"wechat",name:"鉴观楼市",stableId:"gh_142b55a1382b",url:null,mode:"live",interval:15,paused:false,discovery:null},
  {id:"tom-channels",platform:"channels",name:"汤姆港房",stableId:"v2_060000231003b20faec8cae38011c2d0cd0ce434b077939502edc370ebe471263d72d9a9c541@finder",url:null,mode:"live",interval:15,paused:false,discovery:null},
  {id:"xhs-evan",platform:"xhs",name:"美联Evan探房",stableId:"6aaf53aa0000000013003001",url:"https://www.xiaohongshu.com/user/profile/6aaf53aa0000000013003001",mode:"candidate",interval:15,paused:false,discovery:"10月3日搜索「香港买房」"},
  {id:"tom-douyin",platform:"douyin",name:"汤姆港房",stableId:"MS4wLjABAAAAaWnDTXlA8k3gY2MVtz6ek29j0XBSS0W_dLwYGIZOo3U",url:"https://www.douyin.com/user/MS4wLjABAAAAaWnDTXlA8k3gY2MVtz6ek29j0XBSS0W_dLwYGIZOo3U",mode:"candidate",interval:15,paused:false,discovery:"10月3日搜索「香港买房」"},
];
for(const s of sources){db.putSource(s);if(s.stableId)db.putAccount({platform:s.platform,name:s.name,stableId:s.stableId,url:s.url,aliases:[],verifiedOn:"2026-10-03",discovery:s.discovery??"账号内容接口"});}
function ingest(name:string,task:Task,source:Source,queueChildren=true){
  const marker=`probe:${name}`;if(db.get(marker))return;
  const raw=readFileSync(resolve(path,`${name}.json`),"utf8");
  const envelope=parseLossless(raw) as {result:unknown;_treg:{charged_micro:number}};
  const endpoint=endpointFor(task);const reservation=db.reserve(endpoint.id,endpoint.micro,marker);
  db.settle(reservation,envelope._treg.charged_micro,raw);
  const page=normalizePage(task,envelope.result,source);
  db.putRecords(page.records);
  for(const a of page.accounts)db.putAccount(a);
  if(queueChildren)for(const t of page.children)db.enqueue(t);
  if(page.next)db.enqueue({...task,key:`${marker}:next`,params:page.next});
  db.set(marker,"1");return page.records;
}
try{
  const wechat=ingest("wechat-list",taskForProbe(sourceTask(sources[0],"probe:wechat")),sources[0]);
  const channels=ingest("channels-list",taskForProbe(sourceTask(sources[1],"probe:channels")),sources[1]);
  const xhsSource:Source={...sources[2],id:"discovery:xhs",name:"搜索「香港买房」",stableId:null};
  const dySource:Source={...sources[3],id:"discovery:douyin",name:"搜索「香港买房」",stableId:null};
  const xhs=ingest("xhs-search",taskForProbe({key:"probe:xhs:search",platform:"xhs",sourceId:xhsSource.id,kind:"search",params:{keyword:"香港买房",page:1,time_filter:"一周内"}}),xhsSource);
  const dy=ingest("douyin-search",taskForProbe({key:"probe:douyin:search",platform:"douyin",sourceId:dySource.id,kind:"search",params:{keyword:"香港买房",cursor:0}}),dySource);
  const posts=db.records().filter(r=>r.kind==="post");
  const picks:[string,Source,string,RecordItem[]|undefined][]=[
    ["wechat-comments",sources[0],"2247485039:1",wechat],["channels-comments",sources[1],"14996747506117449887",channels],
    ["xhs-comments",xhsSource,"6ab8aad0000000001801b979",xhs],["douyin-comments",dySource,"7691917332016401705",dy],
  ];
  for(const [file,source,id,records] of picks){
    if(!existsSync(resolve(path,`${file}.json`)))continue;
    const post=(records??posts).find(r=>r.postId===id);if(!post)throw new Error(`缺少帖子 ${id}`);
    const params: Params=source.platform==="wechat"?{url:post.url!,raw:true}:source.platform==="channels"?{object_id:id,raw:true}:source.platform==="xhs"?{note_id:id,sort_strategy:"latest_v2"}:{aweme_id:id,count:20,cursor:0};
    ingest(file,taskForProbe({key:`probe:${file}`,sourceId:source.id,platform:source.platform,kind:"comments",params,post}),source);
    db.db.prepare("UPDATE jobs SET status='done' WHERE json_extract(body,'$.kind')='comments' AND json_extract(body,'$.post.postId')=? AND json_extract(body,'$.platform')=? AND json_extract(body,'$.params.cursor') IS NULL AND json_extract(body,'$.params.buffer') IS NULL").run(id,source.platform);
  }
  for(const [file,platform] of [["wechat-search","wechat"],["channels-search","channels"]] as const){
    const source:Source={...sources[0],id:`discovery:${platform}`,platform,name:"搜索「香港买房」",stableId:null};
    ingest(file,taskForProbe({key:`probe:${file}`,sourceId:source.id,platform,kind:"search",params:{keyword:"香港买房",business_type:platform==="wechat"?"article":"video",raw:false}}),source);
  }
  ingest("channels-detail",taskForProbe({key:"probe:channels-detail",sourceId:"discovery:channels",platform:"channels",kind:"detail",params:{}}),{...sources[1],id:"discovery:channels",stableId:null});
  ingest("xhs-detail",taskForProbe({key:"probe:xhs-detail",sourceId:"discovery:xhs",platform:"xhs",kind:"detail",params:{note_id:"6ab8aad0000000001801b979"}}),xhsSource);
  for(const record of db.records())if(record.platform==="wechat"&&record.authorId&&record.url){record.authorIdScope=`wechat-biz:${new URL(record.url).searchParams.get("__biz")}`;db.putRecords([record]);}
  for(const source of sources.slice(2))db.enqueue(sourceTask(source,`initial:${source.id}`));
  console.log(JSON.stringify({records:db.records().length,pending:db.status().pending,spent:db.status().dailySpentUsd}));
}finally{db.close();}
