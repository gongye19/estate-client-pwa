import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { authConfig, authEnabled } from "@/lib/auth-config";
import { ACCESS_COOKIE, accessReady, accessRequired, allowCloudRequest, appOrigin, validAccessSession } from "@/lib/workspace-access";

export async function proxy(request:NextRequest) {
  const path=request.nextUrl.pathname;
  if(path.startsWith("/_next/")||path.startsWith("/icons/")||["/sw.js","/offline.html","/icon.svg","/favicon.ico","/manifest.webmanifest","/api/health"].includes(path))return NextResponse.next();
  if(process.env.RAILWAY_PROJECT_ID&&!allowCloudRequest(request.headers.get("host"),null))return new NextResponse("请求地址无效。",{status:403});
  if (authEnabled()) {
    let response = NextResponse.next({ request });
    const finish = (result: NextResponse) => {
      for (const cookie of response.cookies.getAll()) result.cookies.set(cookie);
      result.headers.set("Cache-Control", "private, no-store");
      return result;
    };
    try {
      const { url, key } = authConfig();
      const client = createServerClient(url, key, { cookieOptions: { httpOnly: true, sameSite: "lax", secure: appOrigin()?.startsWith("https://") ?? false }, cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (updates, headers) => {
          for (const { name, value } of updates) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of updates) response.cookies.set(name, value, options);
          if (headers) for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
        },
      } });
      const { data: { user } } = await client.auth.getUser();
      const publicAuth = path === "/login" || path === "/api/auth" || path === "/auth/confirm";
      if (user || publicAuth) return finish(response);
      if (path.startsWith("/api/")) return finish(NextResponse.json({ error: "请先登录。" }, { status: 401 }));
      return finish(NextResponse.redirect(new URL("/login", appOrigin() ?? request.url)));
    } catch { return finish(new NextResponse("用户登录服务暂时不可用，请稍后重试。", { status: 503 })); }
  }
  if(!accessRequired())return path==="/login"?NextResponse.redirect(new URL("/leads",appOrigin()??request.url)):NextResponse.next();
  if(!accessReady())return new NextResponse("工作区访问保护尚未配置。",{status:503});
  if(path==="/login"||path==="/api/access")return NextResponse.next();
  if(validAccessSession(request.cookies.get(ACCESS_COOKIE)?.value))return NextResponse.next();
  if(path.startsWith("/api/"))return NextResponse.json({error:"请先输入访问密码。"},{status:401,headers:{"Cache-Control":"no-store"}});
  return NextResponse.redirect(new URL("/login",appOrigin()??request.url));
}
export const config={matcher:["/((?!_next/static|_next/image).*)"]};
