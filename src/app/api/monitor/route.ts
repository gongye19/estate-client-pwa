import { after, NextRequest, NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { CollectorDatabase } from "@/lib/collector/database";
import { monitorSnapshot } from "@/lib/collector/snapshot";
import { enqueueCycle, runCollector } from "@/lib/collector/worker";
import { sourceTask } from "@/lib/collector/platforms";
import { salesAccountDirectory } from "@/lib/collector/sales-scope";
import { runIntent } from "@/lib/intent/engine";
import { allowLocalRequest } from "@/lib/collector/request";
import { ACCESS_COOKIE, accessRequired, allowCloudRequest, validAccessSession } from "@/lib/workspace-access";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=300;
function allowed(request:NextRequest,mutation=false){
  const protectedWorkspace=accessRequired();
  if(protectedWorkspace&&!validAccessSession(request.cookies.get(ACCESS_COOKIE)?.value))return false;
  // Public mode skips the password, while retaining cloud host and write-origin checks.
  if(process.env.RAILWAY_PROJECT_ID||protectedWorkspace)return allowCloudRequest(request.headers.get("host"),request.headers.get("origin"),mutation);
  return allowLocalRequest(request.nextUrl.href,request.headers.get("host"),request.headers.get("origin"),mutation);
}
export async function GET(request:NextRequest){
  if(!allowed(request))return NextResponse.json({error:"当前工作区仅开放本机及已配置的局域网预览。"},{status:403});
  const db=new CollectorDatabase();
  try{
    const body=JSON.stringify(monitorSnapshot(db));
    const etag=`W/"${createHash("sha256").update(body).digest("hex")}"`;
    const headers={"Cache-Control":"no-store",ETag:etag};
    if(request.headers.get("if-none-match")===etag)return new NextResponse(null,{status:304,headers});
    return new NextResponse(body,{headers:{...headers,"Content-Type":"application/json"}});
  }finally{db.close();}
}
export async function POST(request:NextRequest){
  if(!allowed(request,true))return NextResponse.json({error:"无法验证请求来源。"},{status:403});
  const db=new CollectorDatabase();let kick=false;
  try{
    const body=await request.json();
    if(body.action==="refresh"){enqueueCycle(db,true);kick=true;}
    else if(body.action==="add"){
      const account=salesAccountDirectory(db).find(a=>a.platform===body.platform&&a.stableId===body.stableId);
      if(!account)return NextResponse.json({error:"请从已确认售房业务的账号中选择。"},{status:400});
      if(!db.sources().some(s=>s.platform===account.platform&&s.stableId===account.stableId)){
        const source={id:randomUUID(),platform:account.platform,name:account.name,stableId:account.stableId,url:account.url,mode:"candidate" as const,interval:15 as const,paused:false,discovery:account.discovery};
        db.putSource(source);db.enqueue(sourceTask(source,`add:${source.id}`));kick=true;
      }
    }else if(body.action==="remove"&&typeof body.id==="string"){db.removeSource(body.id);}
    else return NextResponse.json({error:"操作无效。"},{status:400});
    const snapshot=monitorSnapshot(db);
    if(kick)after(async()=>{const worker=new CollectorDatabase();try{await runCollector(worker);if(process.env.INTENT_ENABLED==="1")await runIntent(worker);}finally{worker.close();}});
    return NextResponse.json(snapshot);
  }catch{return NextResponse.json({error:"操作未完成，请稍后重试。"},{status:400});}
  finally{db.close();}
}
