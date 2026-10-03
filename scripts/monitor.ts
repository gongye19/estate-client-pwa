import { CollectorDatabase } from "../src/lib/collector/database.ts";
import { enqueueCycle, runCollector } from "../src/lib/collector/worker.ts";

// Run beside Next.js in a persistent Node process. No browser needs to remain open.
let stopping=false;
process.on("SIGINT",()=>{stopping=true;});process.on("SIGTERM",()=>{stopping=true;});
while(!stopping){
  const db=new CollectorDatabase();
  try{
    enqueueCycle(db);
    const result=await runCollector(db);
    console.log(JSON.stringify({at:new Date().toISOString(),...result,notice:db.status().notice}));
  }catch{console.error("监控更新失败，任务及费用记录已保留。");}
  finally{db.close();}
  if(!stopping)await new Promise<void>(resolve=>{
    const finish=()=>{process.removeListener("SIGINT",stop);process.removeListener("SIGTERM",stop);resolve();};
    const timer=setTimeout(finish,60000);
    const stop=()=>{clearTimeout(timer);finish();};
    process.once("SIGINT",stop);process.once("SIGTERM",stop);
  });
}
