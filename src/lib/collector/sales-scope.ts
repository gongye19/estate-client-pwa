import { ACCOUNT_DIRECTORY, isSalesAccount, type AccountMatch } from "../account-directory.ts";
import { SALES_ACCOUNT_SEEDS, NON_SALES_ACCOUNT_IDS } from "../sales-account-seeds.ts";
import { intentContexts } from "../intent/context.ts";
import { guardedAssessment, type Assessment } from "../intent/model.ts";
import { monitorRecords } from "./records.ts";
import type { CollectorDatabase } from "./database.ts";
import type { RecordItem } from "../domain.ts";

export const SALES_SEARCH_KEYWORDS = ["香港买房","香港新盘"] as const;

export function salesAccountDirectory(db:CollectorDatabase, records:RecordItem[]=monitorRecords(db)):AccountMatch[] {
  // Curated evidence overrides stale names and identity-only database rows.
  const accounts=new Map([...ACCOUNT_DIRECTORY,...db.directory(),...SALES_ACCOUNT_SEEDS].map(a=>[`${a.platform}:${a.stableId}`,a]));
  const exists=db.db.prepare("SELECT name FROM sqlite_master WHERE name='intent_results'").get();
  if(exists){
    const model=process.env.INTENT_MODEL?.trim()||process.env.LLM_MODEL?.trim()||"unconfigured";
    const contexts=intentContexts(records,model);
    for(const post of records){
      if(post.kind!=="post"||post.dataset==="demo"||!post.authorId)continue;
      const key=`${post.platform}:${post.authorId}`,account=accounts.get(key);
      if(!account||NON_SALES_ACCOUNT_IDS.has(key)||isSalesAccount(account))continue;
      const context=contexts.get(post.id)!;
      const row=db.db.prepare("SELECT body FROM intent_results WHERE record_id=? AND signature=?").get(post.id,context.signature);
      if(!row?.body)continue;
      const assessment=guardedAssessment(JSON.parse(String(row.body)) as Assessment,context);
      // A buyer's post, a rental-only post, a comment, or an old cached policy is
      // never sufficient to turn a user into a sale-account recommendation.
      if(assessment.decision!=="negative"||assessment.reason!=="seller_listing")continue;
      const facts=context.postSignature&&db.db.prepare("SELECT body FROM intent_posts WHERE signature=?").get(context.postSignature);
      if(facts&&JSON.parse(String(facts.body)).category==="rental")continue;
      const evidence=assessment.evidence.find(e=>e.source_id===post.id&&(post.text.includes(e.quote)||post.postTitle.includes(e.quote)));
      if(!evidence)continue;
      accounts.set(key,{...account,salesEvidence:{postId:post.postId,quote:evidence.quote},discovery:"出售房源帖子"});
    }
  }
  return [...accounts.values()].filter(a=>!NON_SALES_ACCOUNT_IDS.has(`${a.platform}:${a.stableId}`)&&isSalesAccount(a));
}
