import { after, NextRequest, NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { CollectorDatabase } from "@/lib/collector/database";
import { monitorSnapshot } from "@/lib/collector/snapshot";
import { enqueueCycle, runCollector } from "@/lib/collector/worker";
import { salesAccountDirectory } from "@/lib/collector/sales-scope";
import { runIntent } from "@/lib/intent/engine";
import { allowLocalRequest } from "@/lib/collector/request";
import { ACCESS_COOKIE, accessRequired, allowCloudRequest, validAccessSession } from "@/lib/workspace-access";
import { authEnabled } from "@/lib/auth-config";
import { workspaceSession } from "@/lib/workspace-session";
import { personalSourceKeys, personalSources } from "@/lib/personal-state";
import { requestOriginAllowed } from "@/lib/request-origin";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=300;
function allowed(request:NextRequest,mutation=false){
  if(authEnabled())return requestOriginAllowed(request,mutation);
  const protectedWorkspace=accessRequired();
  if(protectedWorkspace&&!validAccessSession(request.cookies.get(ACCESS_COOKIE)?.value))return false;
  // Public mode skips the password, while retaining cloud host and write-origin checks.
  if(process.env.RAILWAY_PROJECT_ID||protectedWorkspace)return allowCloudRequest(request.headers.get("host"),request.headers.get("origin"),mutation);
  return allowLocalRequest(request.nextUrl.href,request.headers.get("host"),request.headers.get("origin"),mutation);
}
async function sessionFor(request: NextRequest) {
  const session = authEnabled() ? await workspaceSession() : null;
  if (authEnabled() && !session) throw new Error("unauthorized");
  if (session && request.headers.get("X-Workspace-User") && request.headers.get("X-Workspace-User") !== session.user.id) throw new Error("account_changed");
  return session;
}
async function snapshotFor(db: CollectorDatabase, session: Awaited<ReturnType<typeof workspaceSession>>) {
  const snapshot = monitorSnapshot(db);
  if (session) snapshot.status.sources = personalSources(snapshot.status.sources, await personalSourceKeys(session.client, session.user.id));
  return snapshot;
}
function failure(error: unknown) {
  const code = error instanceof Error ? error.message : "";
  return NextResponse.json({ error: code === "unauthorized" ? "请重新登录。" : code === "account_changed" ? "账号已切换，请重新加载。" : "操作未完成，请稍后重试。" }, { status: code === "unauthorized" ? 401 : code === "account_changed" ? 409 : 503, headers: { "Cache-Control": "private, no-store" } });
}
export async function GET(request:NextRequest){
  if(!allowed(request))return NextResponse.json({error:"当前工作区仅开放本机及已配置的局域网预览。"},{status:403});
  const db=new CollectorDatabase();
  try{
    const session=await sessionFor(request);
    const body=JSON.stringify(await snapshotFor(db,session));
    const etag=`W/"${createHash("sha256").update(body).digest("hex")}"`;
    const headers={"Cache-Control":"private, no-store",ETag:etag};
    if(request.headers.get("if-none-match")===etag)return new NextResponse(null,{status:304,headers});
    return new NextResponse(body,{headers:{...headers,"Content-Type":"application/json"}});
  }catch(error){return failure(error);}finally{db.close();}
}
export async function POST(request:NextRequest){
  if(!allowed(request,true))return NextResponse.json({error:"无法验证请求来源。"},{status:403});
  const db=new CollectorDatabase();let kick=false;
  try{
    const session=await sessionFor(request);
    const raw=await request.text();
    if(raw.length>4096)return NextResponse.json({error:"请求过长。"},{status:413});
    const body=JSON.parse(raw);
    if(body.action==="refresh"){enqueueCycle(db,true);kick=true;}
    else if(body.action==="add"){
      const account=salesAccountDirectory(db).find(a=>a.platform===body.platform&&a.stableId===body.stableId);
      if(!account)return NextResponse.json({error:"请从已确认售房业务的账号中选择。"},{status:400});
      if(session){
        const {error}=await session.client.from("personal_monitors").upsert({user_id:session.user.id,platform:account.platform,stable_id:account.stableId},{onConflict:"user_id,platform,stable_id"});
        if(error)throw error;
      }
      if(!db.sources().some(s=>s.platform===account.platform&&s.stableId===account.stableId)){
        const source={id:randomUUID(),platform:account.platform,name:account.name,stableId:account.stableId,url:account.url,mode:"candidate" as const,interval:15 as const,paused:false,discovery:account.discovery};
        db.putSource(source);enqueueCycle(db);kick=true;
      }
    }else if(body.action==="remove"&&typeof body.id==="string"){
      if(session){
        const source=db.sources().find(s=>s.id===body.id);
        if(!source?.stableId)return NextResponse.json({error:"账号不存在。"},{status:404});
        const {error}=await session.client.from("personal_monitors").delete().eq("user_id",session.user.id).eq("platform",source.platform).eq("stable_id",source.stableId);
        if(error)throw error;
      }else db.removeSource(body.id);
    }
    else return NextResponse.json({error:"操作无效。"},{status:400});
    const snapshot=await snapshotFor(db,session);
    if(kick)after(async()=>{const worker=new CollectorDatabase();try{await runCollector(worker);if(process.env.INTENT_ENABLED==="1")await runIntent(worker);}finally{worker.close();}});
    return NextResponse.json(snapshot,{headers:{"Cache-Control":"private, no-store"}});
  }catch(error){return failure(error);}
  finally{db.close();}
}
