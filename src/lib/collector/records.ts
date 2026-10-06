import { getRecords } from "../data.ts";
import type { CollectorDatabase } from "./database.ts";

export function monitorRecords(db:CollectorDatabase){
  const byId=new Map(getRecords().map(r=>[r.id,r]));
  for(const record of db.records()){
    const prior=byId.get(record.id);
    const keepBody=prior?.kind==="post"&&prior.textSource==="body"&&record.textSource!=="body";
    byId.set(record.id,{...record,...(keepBody?{text:prior.text,textSource:prior.textSource,mediaPending:prior.mediaPending,imageCount:prior.imageCount}:{}),...(prior&&prior.collectedOn<record.collectedOn?{collectedOn:prior.collectedOn}:{})});
  }
  return [...byId.values()].map(record=>{const url=db.postUrl(record.platform,record.postId);return url?{...record,url}:record;});
}
