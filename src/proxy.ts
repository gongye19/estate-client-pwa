import { NextRequest, NextResponse } from "next/server";
import { ACCESS_COOKIE, accessReady, accessRequired, allowCloudRequest, appOrigin, validAccessSession } from "@/lib/workspace-access";

export function proxy(request:NextRequest) {
  const path=request.nextUrl.pathname;
  if(path.startsWith("/_next/")||path.startsWith("/icons/")||["/sw.js","/offline.html","/icon.svg","/favicon.ico","/manifest.webmanifest","/api/health"].includes(path))return NextResponse.next();
  if(process.env.RAILWAY_PROJECT_ID&&!allowCloudRequest(request.headers.get("host"),null))return new NextResponse("请求地址无效。",{status:403});
  if(!accessRequired())return path==="/login"?NextResponse.redirect(new URL("/leads",appOrigin()??request.url)):NextResponse.next();
  if(!accessReady())return new NextResponse("工作区访问保护尚未配置。",{status:503});
  if(path==="/login"||path==="/api/access")return NextResponse.next();
  if(validAccessSession(request.cookies.get(ACCESS_COOKIE)?.value))return NextResponse.next();
  if(path.startsWith("/api/"))return NextResponse.json({error:"请先输入访问密码。"},{status:401,headers:{"Cache-Control":"no-store"}});
  return NextResponse.redirect(new URL("/login",appOrigin()??request.url));
}
export const config={matcher:["/((?!_next/static|_next/image).*)"]};
