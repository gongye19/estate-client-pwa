import { authEnabled } from "@/lib/auth-config";
import { NextRequest, NextResponse } from "next/server";
import { createHmac } from "node:crypto";
import { ACCESS_AGE, ACCESS_COOKIE, accessReady, accessRequired, allowCloudRequest, appOrigin, createAccessSession, passwordMatches } from "@/lib/workspace-access";
import { CollectorDatabase } from "@/lib/collector/database";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest) {
  if(authEnabled())return NextResponse.json({error:"请使用个人账号登录。"},{status:404});
  if(!accessRequired())return NextResponse.json({error:"当前工作区无需访问密码。"},{status:404});
  if(!accessReady())return NextResponse.json({error:"访问保护尚未配置。"},{status:503});
  const expected=appOrigin();
  const local=expected?.startsWith("http://127.0.0.1:")&&request.headers.get("host")===new URL(expected).host&&request.headers.get("origin")===expected;
  if(!local&&!allowCloudRequest(request.headers.get("host"),request.headers.get("origin"),true))return NextResponse.json({error:"请求来源无效。"},{status:403});
  if(Number(request.headers.get("content-length")??0)>2048)return NextResponse.json({error:"请求过长。"},{status:413});
  const db=new CollectorDatabase();
  try{
    const body=await request.json();
    if(body.action==="logout"){
      const response=NextResponse.json({ok:true});response.cookies.set(ACCESS_COOKIE,"",{path:"/",maxAge:0,httpOnly:true,secure:expected?.startsWith("https://"),sameSite:"lax"});return response;
    }
    const ip=request.headers.get("x-forwarded-for")?.split(",")[0].trim()??"local";
    const key=createHmac("sha256",process.env.DEMO_SESSION_SECRET!).update(ip).digest("hex");
    const now=Date.now();
    db.db.exec("CREATE TABLE IF NOT EXISTS access_attempts (key TEXT PRIMARY KEY, window INTEGER NOT NULL, count INTEGER NOT NULL)");
    const prior=db.db.prepare("SELECT window,count FROM access_attempts WHERE key=?").get(key);
    if(prior&&now-Number(prior.window)<300000&&Number(prior.count)>=10)return NextResponse.json({error:"尝试次数过多，请稍后重试。"},{status:429,headers:{"Retry-After":"300"}});
    if(typeof body.password!=="string"||body.password.length>256||!passwordMatches(body.password)){
      db.db.prepare("INSERT INTO access_attempts VALUES (?,?,1) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN ?-window>=300000 THEN 1 ELSE count+1 END, window=CASE WHEN ?-window>=300000 THEN ? ELSE window END").run(key,now,now,now,now);
      return NextResponse.json({error:"访问密码不正确。"},{status:401});
    }
    db.db.prepare("DELETE FROM access_attempts WHERE key=?").run(key);
    const response=NextResponse.json({ok:true},{headers:{"Cache-Control":"no-store"}});
    response.cookies.set(ACCESS_COOKIE,createAccessSession(),{path:"/",maxAge:ACCESS_AGE,httpOnly:true,secure:expected?.startsWith("https://"),sameSite:"lax"});
    return response;
  }catch{return NextResponse.json({error:"无法完成登录，请重试。"},{status:400});}
  finally{db.close();}
}
