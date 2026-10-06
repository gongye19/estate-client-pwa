import { readFileSync, writeFileSync, chmodSync } from "node:fs";
import { CollectorDatabase } from "../src/lib/collector/database.ts";
import { monitorRecords } from "../src/lib/collector/records.ts";
import { snapshotIntent, runIntent, intentStatus } from "../src/lib/intent/engine.ts";
import { hasPotentialIntent, type RecordItem } from "../src/lib/domain.ts";
import { intentScenarios } from "../tests/fixtures/intent/scenarios.ts";
import { INTENT_VERSION } from "../src/lib/intent-policy.ts";

const mode=process.argv[2]??"real";
const scenario=mode==="scenarios"?intentScenarios():null;
const db=new CollectorDatabase(scenario?".data/intent-scenarios.sqlite":".data/intent-evaluation.sqlite");
try{
  const online=JSON.parse(readFileSync(".data/intent-online-snapshot.json","utf8")) as {records:RecordItem[]};
  if(!scenario)db.putRecords(online.records);
  const records=scenario?.records??monitorRecords(db);
  const labels=scenario?.labels??JSON.parse(readFileSync("tests/fixtures/intent/real-review.json","utf8")).labels as {id:string;decision:string}[];
  // Explicit CLI invocation only; never invoked by a public GET or tests.
  const run=await runIntent(db,records,undefined,40);
  const snapshot=snapshotIntent(db,records),byId=new Map(snapshot.map(r=>[r.id,r]));
  let tp=0,fp=0,fn=0,tn=0,pending=0,abstained=0,correct=0;
  const mismatches=[];
  for(const label of labels){
    const r=byId.get(label.id)!;const prediction=r.intentDecision;
    if(prediction==="pending")pending++;
    if(prediction==="needs_context")abstained++;
    else if(prediction===label.decision)correct++;
    if(prediction!==label.decision)mismatches.push({id:r.id,text:r.text,expected:label.decision,actual:prediction});
    if(label.decision!=="needs_context"){
      if(label.decision==="positive"){if(prediction==="positive")tp++;else fn++;}
      else if(prediction==="positive")fp++;else if(prediction==="negative")tn++;
    }
  }
  const report={version:INTENT_VERSION,mode,labelSource:scenario?"Authored regression scenarios; not independent held-out accuracy":"Provisional agent labels, created before inference; not customer-verified held-out accuracy",run,status:intentStatus(db),labelled:labels.length,correct,pending,abstained,tp,fp,fn,tn,precision:tp+fp?tp/(tp+fp):null,endToEndRecall:tp+fn?tp/(tp+fn):null,legacyPositive:records.filter(r=>hasPotentialIntent(r)).length,newPositive:snapshot.filter(r=>r.intentDecision==="positive").length,mismatches};
  const path=`.data/intent-${mode}-report.json`;writeFileSync(path,JSON.stringify(report,null,2));chmodSync(path,0o600);
  console.log(JSON.stringify({...report,mismatches:mismatches.map(m=>({id:m.id,expected:m.expected,actual:m.actual}))}));
}finally{db.close();}
