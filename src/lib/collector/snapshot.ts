import { getRecords } from "../data.ts";
import { CollectorDatabase } from "./database.ts";

export function monitorSnapshot(db: CollectorDatabase) {
  const byId=new Map(getRecords().map(r=>[r.id,r]));
  for(const record of db.records()){
    const prior=byId.get(record.id);
    byId.set(record.id,prior&&prior.collectedOn<record.collectedOn?{...record,collectedOn:prior.collectedOn}:record);
  }
  return {records:[...byId.values()].map(record=>{const url=db.postUrl(record.platform,record.postId);return url?{...record,url}:record;}),status:db.status()};
}
