import { CollectorDatabase } from "../src/lib/collector/database.ts";
import { enqueueCycle, enqueueMissingChannelsLinks, retryFailed, runCollector } from "../src/lib/collector/worker.ts";
import { runIntent } from "../src/lib/intent/engine.ts";

const db=new CollectorDatabase();
try {
  if(process.argv.includes("--retry"))retryFailed(db);
  const linksOnly=process.argv.includes("--links");
  if(linksOnly)enqueueMissingChannelsLinks(db);
  else if(process.argv.includes("--refresh"))enqueueCycle(db,true);
  else if(!process.argv.includes("--drain"))enqueueCycle(db);
  console.log(JSON.stringify(await runCollector(db,undefined,undefined,linksOnly?"share":undefined)));
  if(process.env.INTENT_ENABLED==="1")console.log(JSON.stringify({intent:await runIntent(db)}));
  const status=db.status();
  console.log(JSON.stringify({lastCollectedAt:status.lastCollectedAt,pending:status.pending,failed:status.failed,dailySpentUsd:status.dailySpentUsd,dailyLimitUsd:status.dailyLimitUsd,notice:status.notice}));
}finally{db.close();}
