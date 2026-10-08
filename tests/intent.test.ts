import {test} from "node:test";
import assert from "node:assert/strict";
import {CollectorDatabase} from "../src/lib/collector/database.ts";
import {intentContexts} from "../src/lib/intent/context.ts";
import {runIntent,snapshotIntent,intentStatus,retryFailedIntent} from "../src/lib/intent/engine.ts";
import {callGlm,glmConfig,guardedAssessment,modelInput,validateModelOutput,type Assessment,type PostFacts} from "../src/lib/intent/model.ts";
import {DEFAULT_STORE,filterMessages,filterMessageFeed,hasPotentialIntent,savedMessages,type RecordItem} from "../src/lib/domain.ts";
import {INTENT_VERSION} from "../src/lib/intent-policy.ts";

const post:RecordItem={id:"post",nativeId:"p",platform:"xhs",dataset:"live",kind:"post",sourceId:"discovery:xhs",sourceName:"楼盘",postId:"p",parentId:null,authorName:"楼主",authorId:"agent",text:"香港两房现楼出售，欢迎咨询价格",postTitle:"香港楼盘",textSource:"body",url:null,publishedAt:"2026-10-01T00:00:00Z",collectedOn:"2026-10-06",mediaPending:false,imageCount:0};
const comment:RecordItem={...post,id:"comment",nativeId:"c",kind:"comment",sourceId:"monitored-account",authorName:"客户",authorId:"buyer",text:"几钱？约睇",publishedAt:"2026-10-02T00:00:00Z"};
function setup(){process.env.INTENT_API_KEY="unit-test-only";process.env.INTENT_BASE_URL="https://open.bigmodel.cn/api/paas/v4";process.env.INTENT_MODEL="glm-5.2";}
function output(rows:ReturnType<typeof modelInput>){return {posts:rows.posts.filter(p=>!p.cached_facts).map(p=>({id:p.document.id,category:"listing",subject:"出售房源",current_listing:true})),results:rows.targets.map(t=>({id:t.target.id,decision:t.target.id==="post"?"negative":"positive",reason:t.target.id==="post"?"agent_offer":"property_enquiry",evidence:[{source_id:t.target.id,quote:t.target.text}],needs:[]}))};}

test("context joins discovery with monitoring, isolates speakers, resolves ancestors and invalidates changed evidence",()=>{
  const reply={...comment,id:"reply",nativeId:"r",parentId:"c",authorId:"another",text:"这个呢？",publishedAt:"2026-10-03T00:00:00Z"};
  const rs=[post,comment,reply];const c=intentContexts(rs,"glm-5.2").get("reply")!;
  assert.equal(c.post?.id,"post");assert.equal(c.parents[0].id,"comment");assert.notEqual(c.target.authorKey,c.parents[0].authorKey);assert.deepEqual(c.ownEarlier,[]);
  assert.equal(c.signature,intentContexts([...rs].reverse(),"glm-5.2").get("reply")!.signature);
  for(const changed of [[...rs.slice(0,2),{...reply,text:"谢谢"}],[{...post,text:"历史楼价科普"},comment,reply],[post,{...comment,text:"其实只租房"},reply]])assert.notEqual(c.signature,intentContexts(changed,"glm-5.2").get("reply")!.signature);
  assert.notEqual(c.signature,intentContexts(rs,"other-model").get("reply")!.signature);
  assert.equal(intentContexts([post,reply],"glm-5.2").get("reply")!.missing.includes("parent_text"),true);
  assert.equal(intentContexts([{...post,dataset:"demo"},comment],"glm-5.2").get("comment")!.post,null);
  const later={...reply,authorId:"buyer"};assert.equal(intentContexts([post,comment,later],"glm-5.2").get("reply")!.ownEarlier.length,1);
  assert.equal(intentContexts([post,{...comment,authorId:null},{...later,authorId:null}],"glm-5.2").get("reply")!.ownEarlier.length,0);
});
test("schema rejects hallucinated quotes, another speaker's demand, duplicate IDs and contradictory labels",()=>{
  const cs=[intentContexts([post,comment],"glm-5.2").get("comment")!];const input=modelInput(cs,new Map());const good=output(input);
  assert.equal(validateModelOutput(good,cs,new Map()).assessments[0].decision,"positive");
  for(const evidence of [[{source_id:"comment",quote:"我要买一千万"}],[{source_id:"post",quote:post.text}],[{source_id:"stranger",quote:comment.text}]])assert.throws(()=>validateModelOutput({...good,results:[{...good.results[0],evidence}]},cs,new Map()),/原文|本人/);
  assert.throws(()=>validateModelOutput({...good,results:[good.results[0],good.results[0]]},cs,new Map()),/数量/);
  assert.throws(()=>validateModelOutput({...good,results:[{...good.results[0],reason:"agent_offer"}]},cs,new Map()),/矛盾/);
  assert.throws(()=>validateModelOutput({...good,results:[{...good.results[0],decision:"needs_context",reason:"insufficient_context",needs:[]}]},cs,new Map()),/状态/);
  assert.throws(()=>validateModelOutput({...good,posts:[]},cs,new Map()),/帖子/);
});
test("batch validation isolates invalid rows and anchors whitespace-only quotes to the exact source",()=>{
  const spaced={...comment,text:"我想\u00a0下周睇楼"};const other={...comment,id:"other",nativeId:"other",authorId:"other",text:"我要买两房"};
  const contexts=intentContexts([post,spaced,other],"glm-5.2");const cs=[contexts.get("comment")!,contexts.get("other")!];const good=output(modelInput(cs,new Map()));
  good.results[0].evidence[0].quote="我想 下周睇楼";good.results[1].evidence[0].quote="我要买三房";
  const checked=validateModelOutput({...good,posts:[]},cs,new Map(),true);
  assert.equal(checked.assessments.length,1);assert.equal(checked.assessments[0].evidence[0].quote,spaced.text);assert.equal(checked.errors[0].id,"other");
  assert.equal(checked.posts.length,0,"Missing optional cache facts never invent a post summary");
  assert.equal(validateModelOutput({results:[good.results[0]]},[cs[0]],new Map(),true).assessments.length,1,"Absent optional post cache does not discard an evidenced classification");
  assert.throws(()=>validateModelOutput({...good,results:[good.results[0],{...good.results[1],id:"comment"}]},cs,new Map()),/混淆/);
});
test("a post author's own title is valid demand evidence, but a commenter cannot borrow that title",()=>{
  const request={...post,text:"#香港买房",postTitle:"预算2000万在香港买房，求推荐"};
  const target=intentContexts([request],"glm-5.2").get("post")!;
  const value={posts:[{id:"post",category:"buyer_request",subject:"求购",current_listing:null}],results:[{id:"post",decision:"positive",reason:"buyer_request",evidence:[{source_id:"post",quote:request.postTitle}],needs:[]}]};
  assert.equal(validateModelOutput(value,[target],new Map()).assessments[0].decision,"positive");
  const reply={...comment,text:"好看",postTitle:request.postTitle};const c=intentContexts([request,reply],"glm-5.2").get("comment")!;
  assert.throws(()=>validateModelOutput({...value,results:[{...value.results[0],id:"comment",evidence:[{source_id:"comment",quote:request.postTitle}]}]},[c],new Map()),/本人/);
});
test("missing preview cannot establish a current need from past-only evidence, and vague short replies do not prove an agent role",()=>{
  const history={...post,text:"去年开始看房，预算有限",postTitle:"买房小记",mediaPending:true};
  const c=intentContexts([history],"glm-5.2").get("post")!;
  const a:Assessment={id:"post",decision:"positive",reason:"buyer_request",evidence:[{source_id:"post",quote:history.text}],needs:[]};
  assert.equal(guardedAssessment(a,c).decision,"needs_context");
  const active=intentContexts([{...history,text:"去年买过，现在准备再买两房"}],"glm-5.2").get("post")!;
  assert.equal(guardedAssessment(a,active).decision,"positive");
  assert.equal(guardedAssessment(a,{...c,target:{...c.target,incomplete:false}}).decision,"positive");
  const titleOnly=intentContexts([{...history,text:"#买房[话题]# #香港买房[话题]#",postTitle:"预算2000万求推荐"}],"glm-5.2").get("post")!;
  assert.equal(guardedAssessment(a,titleOnly).decision,"needs_context","A title with no acquired media body cannot distinguish an actual buyer from promotional content");
  const reply=intentContexts([post,{...comment,text:"想咨询"}],"glm-5.2").get("comment")!;
  assert.equal(guardedAssessment({...a,id:"comment",decision:"negative",reason:"agent_offer"},reply).decision,"needs_context");
});
test("server model decisions override old rules and local tags; pending and old-version rows never leak into feed or favorites",()=>{
  const positive={...comment,text:"私信我，想下周睇楼",intentVersion:INTENT_VERSION,intentDecision:"positive" as const};
  const negative={...comment,intentVersion:INTENT_VERSION,intentDecision:"negative" as const};
  assert.equal(hasPotentialIntent(positive,{comment:"other"}),true);
  for(const r of [negative,{...negative,intentDecision:"pending" as const},{...positive,intentVersion:"older"}])assert.equal(hasPotentialIntent(r,{comment:"purchase"}),false);
  assert.equal(savedMessages([negative],{...DEFAULT_STORE,favorites:["comment"]}).length,0);
  assert.equal(savedMessages([positive],{...DEFAULT_STORE,favorites:["comment"]}).length,1);
});
test("inbox and favorites show only positive comments and replies while keeping post context",()=>{
  const positivePost={...post,intentVersion:INTENT_VERSION,intentDecision:"positive" as const};
  const positiveComment={...comment,intentVersion:INTENT_VERSION,intentDecision:"positive" as const};
  const positiveReply={...positiveComment,id:"reply",nativeId:"r",kind:"reply" as const,parentId:"c",text:"下周可以约看吗？",publishedAt:"2026-10-03T00:00:00Z"};
  const negative={...positiveComment,id:"negative",intentDecision:"negative" as const};
  const rows=[positivePost,positiveComment,negative,positiveReply];
  const before=structuredClone(rows);
  const store={...DEFAULT_STORE,favorites:rows.map(r=>r.id),readMessages:[positiveComment.id]};
  const options={platform:"all",from:"",to:"",order:"desc" as const,saved:false};
  assert.equal(hasPotentialIntent(positivePost),true,"Post classification is independent of inbox eligibility");
  assert.deepEqual(filterMessages(rows,store,options).map(r=>r.id),["reply","comment"]);
  const feed=filterMessageFeed(rows,store,options);
  assert.deepEqual(feed.map(r=>r.id),["reply","comment"]);
  assert.deepEqual(feed.filter(r=>!store.readMessages.includes(r.id)).map(r=>r.id),["reply"]);
  assert.deepEqual(filterMessageFeed(rows,store,{...options,saved:true}).map(r=>r.id),["reply","comment"]);
  assert.deepEqual(savedMessages(rows,store).map(r=>r.id),["reply","comment"]);
  assert.equal(savedMessages([{...post,intentVersion:undefined}],{...DEFAULT_STORE,favorites:[post.id]}).length,0,"Legacy saved posts do not reappear");
  const context=intentContexts(rows,"glm-5.2").get("reply")!;
  assert.equal(context.post?.id,post.id);
  assert.equal(context.post?.text,post.text);
  assert.equal(context.parents[0].id,comment.id);
  assert.deepEqual(rows,before,"Hiding posts never deletes or alters acquired records");
  assert.deepEqual(store.favorites,rows.map(r=>r.id),"Existing saved IDs remain recoverable");
});
test("a bare price question on a rent-and-sale listing cannot establish a purchase enquiry",()=>{
  const mixed={...post,text:"香港两房租售均可，售价600万，月租18000"};
  const price={...comment,text:"多少钱？"};
  const context=intentContexts([mixed,price],"glm-5.2").get("comment")!;
  const assessment:Assessment={id:"comment",decision:"positive",reason:"property_enquiry",evidence:[{source_id:"comment",quote:price.text}],needs:[]};
  assert.equal(guardedAssessment(assessment,context).decision,"needs_context");
  assert.equal(guardedAssessment(assessment,intentContexts([post,price],"glm-5.2").get("comment")!).decision,"positive","A sale-only listing still establishes the object of a short price enquiry");
  const purchase={...comment,text:"买下来首期要准备多少？"};
  assert.equal(guardedAssessment({...assessment,evidence:[{source_id:"comment",quote:purchase.text}]},intentContexts([mixed,purchase],"glm-5.2").get("comment")!).decision,"positive");
});
test("durable worker caches posts and results, exposes no evidence, and reclassifies only changed input",async()=>{
  setup();const db=new CollectorDatabase(":memory:");let calls=0;
  const transport:typeof callGlm=async(input)=>{calls++;return {value:output(input),inputTokens:100,outputTokens:100,requestId:"test"};};
  try{
    const rs=[post,comment];await runIntent(db,rs,transport);
    const snapshot=snapshotIntent(db,rs);assert.equal(snapshot[1].intentDecision,"positive");assert.equal(snapshot[0].intentDecision,"negative");assert.equal("evidence" in snapshot[1],false);
    await runIntent(db,rs,transport);assert.equal(calls,1);
    const changed=[post,{...comment,text:"可以看房吗？"}];assert.equal(snapshotIntent(db,changed)[1].intentDecision,"pending");
    const c=intentContexts(changed,"glm-5.2").get("comment")!;const cached=JSON.parse(String(db.db.prepare("SELECT body FROM intent_posts WHERE signature=?").get(c.postSignature!)?.body)) as PostFacts;
    assert.equal(modelInput([c],new Map([[post.id,cached]])).posts[0].cached_facts?.category,"listing");
    await runIntent(db,changed,transport);assert.equal(calls,2);assert.equal(intentStatus(db).budgetUsedCny,.0072);
    assert.equal(snapshotIntent(db,[{...post,text:"改成租赁房源"},changed[1]])[1].intentDecision,"pending");
  }finally{db.close();}
});
test("invalid provider output, request failures, exhausted budgets and concurrent workers remain pending without keyword fallback",async()=>{
  setup();const db=new CollectorDatabase(":memory:");
  try{
    db.set("intentLease",new Date(Date.now()+60000).toISOString());let calls=0;
    const fail:typeof callGlm=async()=>{calls++;throw Error("connection reset");};
    assert.equal((await runIntent(db,[post,comment],fail)).busy,true);assert.equal(calls,0);
    db.set("intentLease","");await runIntent(db,[post,comment],fail);assert.equal(calls,1);assert.equal(snapshotIntent(db,[post,comment])[1].intentDecision,"pending");
    await runIntent(db,[post,comment],fail);assert.equal(calls,1,"Backoff survives repeated refreshes");
    await runIntent(db,[post,{...comment,id:"another-new-record"}],fail);assert.equal(calls,1,"Provider failure backs off the whole queue, not just one batch");
    assert.ok(intentStatus(db).budgetUsedCny>0,"Uncertain bill stays reserved");
    assert.equal(retryFailedIntent(db),2);assert.equal(snapshotIntent(db,[post,comment])[1].intentDecision,"pending");
    process.env.INTENT_TOTAL_CNY="0.001";const other={...comment,id:"new"};await runIntent(db,[post,other],fail);assert.equal(calls,1);assert.match(intentStatus(db).notice!,/预算/);
    delete process.env.INTENT_TOTAL_CNY;
  }finally{db.close();delete process.env.INTENT_TOTAL_CNY;}
});
test("context insufficiency is cached until new evidence arrives, not repeatedly billed or treated as a negative",async()=>{
  setup();const db=new CollectorDatabase(":memory:");let calls=0;
  const transport:typeof callGlm=async(input)=>{calls++;return {value:{...output(input),results:input.targets.map(t=>({id:t.target.id,decision:"needs_context",reason:"insufficient_context",evidence:[],needs:["post_text"]}))},inputTokens:100,outputTokens:100,requestId:null};};
  try{await runIntent(db,[comment],transport);assert.equal(snapshotIntent(db,[comment])[0].intentDecision,"needs_context");await runIntent(db,[comment],transport);assert.equal(calls,1);assert.equal(snapshotIntent(db,[post,comment])[1].intentDecision,"pending");}finally{db.close();}
});
test("GLM adapter supports the selected Coding endpoint, rejects insecure URLs and incomplete output, and preserves usage",async()=>{
  assert.equal(glmConfig({INTENT_API_KEY:"secret",INTENT_MODEL:"glm-5.2",INTENT_BASE_URL:"https://open.bigmodel.cn/api/coding/paas/v4"})?.url,"https://open.bigmodel.cn/api/coding/paas/v4/chat/completions");
  assert.throws(()=>glmConfig({INTENT_API_KEY:"secret",INTENT_MODEL:"glm-5.2",INTENT_BASE_URL:"http://example.com"}),/HTTPS/);
  const config={key:"test",model:"glm-5.2",url:"https://open.bigmodel.cn/api/paas/v4/chat/completions"};const input=modelInput([],new Map());
  const fake=(body:unknown)=>async()=>new Response(JSON.stringify(body),{status:200,headers:{"Content-Type":"application/json"}});
  await assert.rejects(callGlm(input,config,fake({choices:[{finish_reason:"length",message:{content:"{}"}}]}) as typeof fetch),/完整/);
  await assert.rejects(callGlm(input,config,fake({choices:[{finish_reason:"stop",message:{content:"{}"}}]}) as typeof fetch),/用量/);
  const malformed=await callGlm(input,config,fake({choices:[{finish_reason:"stop",message:{content:"not JSON",reasoning_content:"discard me"}}],usage:{prompt_tokens:10,completion_tokens:20}}) as typeof fetch);
  assert.equal(malformed.value,null);assert.equal(malformed.inputTokens,10);assert.equal("reasoning_content" in malformed,false);
  await assert.rejects(callGlm(input,config,(async()=>new Response(JSON.stringify({error:{code:"1113",message:"provider message must not enter logs"}}),{status:429})) as typeof fetch),/额度不足（1113）/);
});
test("partial post refresh cannot overwrite previously collected full body",()=>{
  const db=new CollectorDatabase(":memory:");try{db.putRecords([post]);db.putRecords([{...post,text:"摘要",textSource:"summary",mediaPending:true}]);assert.equal(db.records()[0].text,post.text);assert.equal(db.records()[0].mediaPending,false);}finally{db.close();}
});
