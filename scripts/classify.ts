import { CollectorDatabase } from "../src/lib/collector/database.ts";
import { runIntent, intentStatus, retryFailedIntent } from "../src/lib/intent/engine.ts";
const db=new CollectorDatabase();
try{if(process.argv.includes("--retry"))retryFailedIntent(db);console.log(JSON.stringify({run:await runIntent(db),status:intentStatus(db)}));}finally{db.close();}
