import { NextRequest, NextResponse } from "next/server";
import { workspaceSession } from "@/lib/workspace-session";
import { authEnabled } from "@/lib/auth-config";
import { personalMutation, personalState } from "@/lib/personal-state";
import { requestOriginAllowed } from "@/lib/request-origin";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
export async function GET(request: NextRequest) {
  if (!authEnabled()) return NextResponse.json({ error: "个人同步未启用。" }, { status: 404, headers });
  try {
    const session = await workspaceSession();
    if (!session) return NextResponse.json({ error: "请重新登录。" }, { status: 401, headers });
    if (request.headers.get("X-Workspace-User") && request.headers.get("X-Workspace-User") !== session.user.id) return NextResponse.json({ error: "账号已切换，请重新加载。" }, { status: 409, headers });
    return NextResponse.json(await personalState(session.client, session.user.id), { headers });
  } catch { return NextResponse.json({ error: "无法读取云端收藏，请稍后重试。" }, { status: 503, headers }); }
}
export async function POST(request: NextRequest) {
  if (!authEnabled()) return NextResponse.json({ error: "个人同步未启用。" }, { status: 404, headers });
  if (!requestOriginAllowed(request, true)) return NextResponse.json({ error: "请求来源无效。" }, { status: 403, headers });
  if (Number(request.headers.get("content-length") ?? 0) > 2048) return NextResponse.json({ error: "请求过长。" }, { status: 413, headers });
  try {
    const session = await workspaceSession();
    if (!session) return NextResponse.json({ error: "请重新登录。" }, { status: 401, headers });
    if (request.headers.get("X-Workspace-User") && request.headers.get("X-Workspace-User") !== session.user.id) return NextResponse.json({ error: "账号已切换，请重新加载。" }, { status: 409, headers });
    const body = await request.text();
    const input = body.length <= 2048 ? personalMutation(JSON.parse(body)) : null;
    if (!input) return NextResponse.json({ error: "操作无效。" }, { status: 400, headers });
    const { error } = await session.client.rpc("set_personal_message", { p_message_id: input.id, p_saved: input.field === "saved" ? input.value : null, p_read: input.field === "read" ? input.value : null });
    if (error) throw error;
    return NextResponse.json({ ok: true, userId: session.user.id }, { headers });
  } catch { return NextResponse.json({ error: "云端保存失败，修改未确认，请重试。" }, { status: 503, headers }); }
}
