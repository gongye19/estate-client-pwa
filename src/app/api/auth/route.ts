import { NextRequest, NextResponse } from "next/server";
import { authConfig, authEnabled } from "@/lib/auth-config";
import { supabaseForUser } from "@/lib/supabase-server";
import { requestOriginAllowed } from "@/lib/request-origin";
import { appOrigin } from "@/lib/workspace-access";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
export async function POST(request: NextRequest) {
  if (!authEnabled()) return NextResponse.json({ error: "个人登录未启用。" }, { status: 404, headers });
  if (!requestOriginAllowed(request, true)) return NextResponse.json({ error: "请求来源无效。" }, { status: 403, headers });
  if (Number(request.headers.get("content-length") ?? 0) > 4096) return NextResponse.json({ error: "请求过长。" }, { status: 413, headers });
  try {
    const raw = await request.text();
    if (raw.length > 4096) return NextResponse.json({ error: "请求过长。" }, { status: 413, headers });
    const body = JSON.parse(raw);
    const { url, key } = authConfig();
    const client = await supabaseForUser(url, key);
    if (body.action === "logout") {
      const expectedUser = request.headers.get("X-Workspace-User");
      const { data: { user } } = await client.auth.getUser();
      if (expectedUser && user && user.id !== expectedUser) return NextResponse.json({ error: "账号已切换。" }, { status: 409, headers });
      const { error } = await client.auth.signOut();
      if (error) throw error;
      return NextResponse.json({ ok: true }, { headers });
    }
    if (body.action === "password") {
      const { data: { user } } = await client.auth.getUser();
      if (!user) return NextResponse.json({ error: "重置链接已失效，请重新申请。" }, { status: 401, headers });
      if (typeof body.password !== "string" || body.password.length < 10 || body.password.length > 256) return NextResponse.json({ error: "密码需要 10–256 个字符。" }, { status: 400, headers });
      const { error } = await client.auth.updateUser({ password: body.password });
      if (error) throw error;
      return NextResponse.json({ ok: true }, { headers });
    }
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "请输入有效的邮箱地址。" }, { status: 400, headers });
    const origin = appOrigin() ?? new URL(request.headers.get("origin")!).origin;
    if (body.action === "recover") {
      if (process.env.AUTH_EMAIL_VERIFICATION === "0") return NextResponse.json({ error: "当前演示暂未开启邮件找回密码。" }, { status: 503, headers });
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/confirm?next=reset` });
      if (error) throw error;
      return NextResponse.json({ message: "如果该邮箱已注册，你将收到密码重置邮件。" }, { headers });
    }
    const password = body.password;
    if (typeof password !== "string" || password.length > 256 || (body.action === "signup" ? password.length < 10 : !password.length)) return NextResponse.json({ error: "请输入密码；新密码至少 10 个字符。" }, { status: 400, headers });
    if (body.action === "signup") {
      const { data, error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: `${origin}/auth/confirm` } });
      if (error) throw error;
      return NextResponse.json({ ok: !!data.session, message: "请查收确认邮件，验证邮箱后即可登录。" }, { headers });
    }
    if (body.action !== "login") return NextResponse.json({ error: "操作无效。" }, { status: 400, headers });
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return NextResponse.json({ ok: true }, { headers });
  } catch (e) {
    const code = e && typeof e === "object" && "code" in e ? String(e.code) : "";
    const message = code === "invalid_credentials" ? "邮箱或密码不正确。" : code === "email_not_confirmed" ? "请先通过邮件验证邮箱。" : ["over_email_send_rate_limit", "over_request_rate_limit"].includes(code) ? "操作过于频繁，请稍后再试。" : code === "email_address_not_authorized" ? "注册邮件服务尚未开放，请联系管理员。" : "操作未完成，请稍后重试。";
    return NextResponse.json({ error: message }, { status: 400, headers });
  }
}
