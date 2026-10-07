import { createHash } from "node:crypto";
import { customerKey, type RecordItem } from "../domain.ts";
import { INTENT_VERSION } from "../intent-policy.ts";
import { SYSTEM_PROMPT } from "./model.ts";

export type Document = { id:string; kind:RecordItem["kind"]; authorKey:string; text:string; title:string; publishedAt:string|null; incomplete:boolean; truncated:boolean; textSource:string };
export type IntentContext = { target:Document; platform:string; post:Document|null; parents:Document[]; ownEarlier:Document[]; missing:string[]; signature:string; postSignature:string|null };
const hash=(value:unknown)=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
function document(r:RecordItem):Document {
  const limit=r.kind==="post"?16000:4000;
  return {id:r.id,kind:r.kind,authorKey:customerKey(r),text:r.text.slice(0,limit),title:r.postTitle.slice(0,1000),publishedAt:r.publishedAt,incomplete:r.mediaPending,truncated:r.text.length>limit,textSource:r.textSource??(r.platform==="channels"||r.platform==="douyin"?"description":"unknown")};
}

export function intentContexts(records:RecordItem[], model:string):Map<string,IntentContext> {
  const policyHash=hash(SYSTEM_PROMPT);
  const threads=new Map<string,RecordItem[]>();
  // Discovery and account monitoring can retrieve the same platform post with different source IDs.
  const key=(r:RecordItem)=>JSON.stringify([r.dataset==="demo"?"demo":"real",r.platform,r.postId]);
  for(const r of records){const k=key(r);const rows=threads.get(k)??[];rows.push(r);threads.set(k,rows);}
  const result=new Map<string,IntentContext>();
  for(const r of records){
    const thread=threads.get(key(r))!;
    const p=r.kind==="post"?r:thread.filter(x=>x.kind==="post").sort((a,b)=>Number(a.mediaPending)-Number(b.mediaPending)||b.text.length-a.text.length||a.id.localeCompare(b.id))[0];
    const missing:string[]=[];
    const target=document(r),post=p?document(p):null;
    if(!target.text.trim())missing.push("target_text");
    if(target.incomplete)missing.push("target_media");
    if(target.truncated)missing.push("target_truncated");
    if(!post?.text.trim())missing.push("post_text");
    if(post?.incomplete)missing.push("post_media");
    if(post?.truncated)missing.push("post_truncated");
    const parents:Document[]=[];const visited=new Set([r.nativeId]);let parentId=r.parentId;
    while(parentId&&parents.length<8){
      if(visited.has(parentId)){missing.push("parent_cycle");break;}
      visited.add(parentId);
      const parent=thread.find(x=>x.kind!=="post"&&x.nativeId===parentId);
      if(!parent){missing.push("parent_text");break;}
      const doc=document(parent);parents.push(doc);
      if(doc.incomplete||doc.truncated||!doc.text.trim())missing.push("parent_incomplete");
      parentId=parent.parentId;
    }
    if(parentId&&parents.length===8)missing.push("parent_depth");
    // Only verified identities, strictly earlier utterances, and the same thread. A greeting
    // must never inherit a purchase label just because this person previously enquired.
    const ownEarlier=r.authorId&&r.publishedAt?thread.filter(x=>x.id!==r.id&&x.publishedAt&&x.publishedAt<r.publishedAt!&&customerKey(x)===customerKey(r)).sort((a,b)=>b.publishedAt!.localeCompare(a.publishedAt!)||a.id.localeCompare(b.id)).slice(0,3).reverse().map(document):[];
    const evidence={target,platform:r.platform,post,parents,ownEarlier,missing:[...new Set(missing)]};
    result.set(r.id,{...evidence,signature:hash({version:INTENT_VERSION,policyHash,model,...evidence}),postSignature:post?hash({version:INTENT_VERSION,policyHash,model,platform:r.platform,post}):null});
  }
  return result;
}
