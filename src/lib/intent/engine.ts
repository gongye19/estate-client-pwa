import { randomUUID } from "node:crypto";
import type { RecordItem } from "../domain.ts";
import { INTENT_VERSION, type IntentDecision } from "../intent-policy.ts";
import { CollectorDatabase } from "../collector/database.ts";
import { monitorRecords } from "../collector/records.ts";
import { intentContexts, type IntentContext } from "./context.ts";
import { callGlm, glmConfig, guardedAssessment, modelInput, SYSTEM_PROMPT, validateModelOutput, type Assessment, type PostFacts } from "./model.ts";

function tables(db:CollectorDatabase){db.db.exec(`
  CREATE TABLE IF NOT EXISTS intent_results(record_id TEXT NOT NULL,signature TEXT NOT NULL,body TEXT,created TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,error TEXT,retry_at TEXT NOT NULL,PRIMARY KEY(record_id,signature));
  CREATE TABLE IF NOT EXISTS intent_posts(signature TEXT PRIMARY KEY,body TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS intent_calls(id TEXT PRIMARY KEY,created TEXT NOT NULL,reserved_micro INTEGER NOT NULL,charged_micro INTEGER,input_tokens INTEGER,output_tokens INTEGER,provider_id TEXT,error TEXT);
`);}
function positiveNumber(value:string|undefined,fallback:number){const n=Number(value??fallback);if(!Number.isFinite(n)||n<=0)throw new Error("模型预算配置无效");return n;}
export function intentLimits(){return {dailyMicro:Math.round(positiveNumber(process.env.INTENT_DAILY_CNY,5)*1e6),totalMicro:Math.round(positiveNumber(process.env.INTENT_TOTAL_CNY,20)*1e6),runCalls:Math.min(40,Math.floor(positiveNumber(process.env.INTENT_RUN_CALLS,8))),dailyCalls:Math.floor(positiveNumber(process.env.INTENT_DAILY_CALLS,80))};}
function rates(model:string){
  // 2026-10-06 official GLM-5.2 list price; do not silently apply it to other models.
  const input=positiveNumber(process.env.INTENT_INPUT_CNY_PER_MILLION,model==="glm-5.2"?8:NaN);
  const output=positiveNumber(process.env.INTENT_OUTPUT_CNY_PER_MILLION,model==="glm-5.2"?28:NaN);
  return {input,output};
}
function result(db:CollectorDatabase,c:IntentContext){const row=db.db.prepare("SELECT * FROM intent_results WHERE record_id=? AND signature=?").get(c.target.id,c.signature);return row;}

export function snapshotIntent(db:CollectorDatabase,records:RecordItem[]):RecordItem[]{
  tables(db);
  const model=process.env.INTENT_MODEL?.trim()||process.env.LLM_MODEL?.trim()||"unconfigured";
  const contexts=intentContexts(records,model);
  return records.map(r=>{
    const c=contexts.get(r.id)!,row=result(db,c);
    const decision:IntentDecision|"pending"=row?.body?guardedAssessment(JSON.parse(String(row.body)) as Assessment,c).decision:"pending";
    // Keep backend evidence and model credentials outside the public snapshot.
    return {...r,intentVersion:INTENT_VERSION,intentDecision:r.dataset==="demo"?"negative":decision};
  });
}
export function intentStatus(db:CollectorDatabase){
  tables(db);
  return {version:INTENT_VERSION,model:process.env.INTENT_MODEL||process.env.LLM_MODEL||null,notice:db.get("intentNotice")||null,
    calls:Number(db.db.prepare("SELECT COUNT(*) AS n FROM intent_calls").get()?.n),
    budgetUsedCny:Number(db.db.prepare("SELECT COALESCE(SUM(COALESCE(charged_micro,reserved_micro)),0) AS n FROM intent_calls").get()?.n)/1e6,
    costBasis:"list-price estimate/reservation, not provider billing; Coding endpoint consumes plan quota"};
}

export function retryFailedIntent(db:CollectorDatabase){
  tables(db);
  if((db.get("intentLease")??"")>new Date().toISOString())throw new Error("分类任务正在运行，稍后重试。");
  db.set("intentServiceRetryAt","");
  // Explicit operator retry after fixing provider access. Keep the paid-call ledger and
  // completed classifications; do not force-rebill context-insufficient results.
  return db.db.prepare("UPDATE intent_results SET attempts=0,retry_at=? WHERE body IS NULL AND error IS NOT NULL").run(new Date().toISOString()).changes;
}

export async function runIntent(db:CollectorDatabase,records=monitorRecords(db),transport:typeof callGlm=callGlm,maxCalls=intentLimits().runCalls){
  tables(db);const config=glmConfig();
  if(!config){db.set("intentNotice","语义分类尚未配置。");return {calls:0,classified:0,busy:false};}
  const prices=rates(config.model),cap=intentLimits();const now=new Date().toISOString();
  db.db.exec("BEGIN IMMEDIATE");
  if((db.get("intentLease")??"")>now){db.db.exec("COMMIT");return {calls:0,classified:0,busy:true};}
  db.set("intentLease",new Date(Date.now()+300000).toISOString());db.db.exec("COMMIT");
  let calls=0,classified=0;
  try{
    if((db.get("intentServiceRetryAt")??"")>now)return {calls:0,classified:0,busy:false};
    const contexts=intentContexts(records,config.model);
    const work=records.filter(r=>r.dataset!=="demo").map(r=>contexts.get(r.id)!).filter(c=>{
      const row=result(db,c);return !row||(!row.body&&Number(row.attempts)<2&&String(row.retry_at)<=now);
    });
    db.set("intentNotice","");
    while(work.length&&calls<maxCalls){
      const batch:IntentContext[]=[];
      while(work.length&&batch.length<8){
        const c=work[0];
        // Shared original posts are transmitted once, rather than counted once per comment.
        const bytes=Buffer.byteLength(JSON.stringify(modelInput([...batch,c],new Map())));
        if(batch.length&&bytes>65000)break;
        work.shift();batch.push(c);
      }
      const cached=new Map<string,PostFacts>();
      for(const c of batch)if(c.post&&c.postSignature){const row=db.db.prepare("SELECT body FROM intent_posts WHERE signature=?").get(c.postSignature);if(row)cached.set(c.post.id,JSON.parse(String(row.body)));}
      const input=modelInput(batch,cached);
      // UTF-8 bytes + framing safely overestimate prompt tokens, and full output is reserved.
      const reserved=Math.ceil((Buffer.byteLength(SYSTEM_PROMPT)+Buffer.byteLength(JSON.stringify(input))+1024)*prices.input+6000*prices.output);
      const id=randomUUID(),created=new Date().toISOString();
      db.db.exec("BEGIN IMMEDIATE");
      const totals=db.db.prepare("SELECT COALESCE(SUM(COALESCE(charged_micro,reserved_micro)),0) AS total,COALESCE(SUM(CASE WHEN substr(created,1,10)=? THEN COALESCE(charged_micro,reserved_micro) ELSE 0 END),0) AS daily,SUM(CASE WHEN substr(created,1,10)=? THEN 1 ELSE 0 END) AS calls FROM intent_calls").get(created.slice(0,10),created.slice(0,10))!;
      if(Number(totals.total)+reserved>cap.totalMicro||Number(totals.daily)+reserved>cap.dailyMicro||Number(totals.calls)>=cap.dailyCalls){db.db.exec("COMMIT");db.set("intentNotice","模型分类预算已用完，未处理内容保留待分类。");break;}
      db.db.prepare("INSERT INTO intent_calls(id,created,reserved_micro) VALUES(?,?,?)").run(id,created,reserved);
      for(const c of batch)db.db.prepare("INSERT INTO intent_results(record_id,signature,created,attempts,retry_at) VALUES(?,?,?,1,?) ON CONFLICT(record_id,signature) DO UPDATE SET attempts=attempts+1,retry_at=excluded.retry_at").run(c.target.id,c.signature,created,new Date(Date.now()+600000).toISOString());
      db.set("intentLease",new Date(Date.now()+300000).toISOString());db.db.exec("COMMIT");
      calls++;
      try{
        const reply=await transport(input,config);
        db.db.prepare("UPDATE intent_calls SET charged_micro=?,input_tokens=?,output_tokens=?,provider_id=? WHERE id=?").run(Math.ceil(reply.inputTokens*prices.input+reply.outputTokens*prices.output),reply.inputTokens,reply.outputTokens,reply.requestId,id);
        const validated=validateModelOutput(reply.value,batch,cached,true);
        db.db.exec("BEGIN IMMEDIATE");
        try{
          for(const a of validated.assessments){const c=contexts.get(a.id)!;db.db.prepare("UPDATE intent_results SET body=?,error=NULL,created=? WHERE record_id=? AND signature=?").run(JSON.stringify(a),new Date().toISOString(),a.id,c.signature);classified++;}
          for(const e of validated.errors){const c=contexts.get(e.id)!;db.db.prepare("UPDATE intent_results SET error=? WHERE record_id=? AND signature=?").run(e.message,e.id,c.signature);}
          for(const p of validated.posts){const c=batch.find(c=>c.post?.id===p.id)!;db.db.prepare("INSERT OR REPLACE INTO intent_posts VALUES(?,?)").run(c.postSignature!,JSON.stringify(p));}
          db.db.exec("COMMIT");
        }catch(e){db.db.exec("ROLLBACK");throw e;}
      }catch(e){
        // Never store provider response/error text, which may contain credentials or reasoning.
        const message=e instanceof Error&&/^(模型|正类)/.test(e.message)?e.message:"模型请求未完成，保留待分类。";
        db.db.prepare("UPDATE intent_calls SET error=? WHERE id=?").run(message,id);
        for(const c of batch)db.db.prepare("UPDATE intent_results SET error=? WHERE record_id=? AND signature=?").run(message,c.target.id,c.signature);
        db.set("intentNotice",message);
        if(/请求失败|请求未完成/.test(message)){
          db.set("intentServiceRetryAt",new Date(Date.now()+(message.includes("1113")?3600000:300000)).toISOString());
          break;
        }
      }
    }
    return {calls,classified,busy:false};
  }finally{db.set("intentLease","");}
}
