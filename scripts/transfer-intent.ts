import {readFileSync,writeFileSync,chmodSync} from "node:fs";
import {CollectorDatabase} from "../src/lib/collector/database.ts";
import {INTENT_VERSION} from "../src/lib/intent-policy.ts";
import {glmConfig} from "../src/lib/intent/model.ts";
import {intentStatus} from "../src/lib/intent/engine.ts";

const mode=process.argv[2],path=process.argv[3];
if(!path||!["export","import"].includes(mode))throw Error("Usage: transfer-intent.ts export|import private-file.json");
const db=new CollectorDatabase();
try{
  const config=glmConfig();if(!config)throw Error("Model configuration missing");
  intentStatus(db);
  if(mode==="export"){
    const bundle={version:INTENT_VERSION,model:config.model,results:db.db.prepare("SELECT * FROM intent_results WHERE body IS NOT NULL").all(),posts:db.db.prepare("SELECT * FROM intent_posts").all(),calls:db.db.prepare("SELECT * FROM intent_calls").all()};
    writeFileSync(path,JSON.stringify(bundle));chmodSync(path,0o600);
    console.log(JSON.stringify({exported:bundle.results.length,postAnalyses:bundle.posts.length}));
  }else{
    const b=JSON.parse(readFileSync(path,"utf8")) as {version:string;model:string;results:{record_id:string;signature:string;body:string;created:string;attempts:number;error:null;retry_at:string}[];posts:{signature:string;body:string}[];calls:{id:string;created:string;reserved_micro:number;charged_micro:number|null;input_tokens:number|null;output_tokens:number|null;provider_id:string|null;error:string|null}[]};
    if(b.version!==INTENT_VERSION||b.model!==config.model)throw Error("Classifier version/model mismatch");
    db.db.exec("BEGIN IMMEDIATE");
    try{
      for(const r of b.results)db.db.prepare("INSERT OR IGNORE INTO intent_results VALUES(?,?,?,?,?,?,?)").run(r.record_id,r.signature,r.body,r.created,r.attempts,r.error,r.retry_at);
      for(const p of b.posts)db.db.prepare("INSERT OR IGNORE INTO intent_posts VALUES(?,?)").run(p.signature,p.body);
      for(const c of b.calls)db.db.prepare("INSERT OR IGNORE INTO intent_calls VALUES(?,?,?,?,?,?,?,?)").run(c.id,c.created,c.reserved_micro,c.charged_micro,c.input_tokens,c.output_tokens,c.provider_id,c.error);
      db.db.exec("COMMIT");
    }catch(e){db.db.exec("ROLLBACK");throw e;}
    console.log(JSON.stringify({imported:b.results.length,postAnalyses:b.posts.length,status:intentStatus(db)}));
  }
}finally{db.close();}
