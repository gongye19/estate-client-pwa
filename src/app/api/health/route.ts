import { NextResponse } from "next/server";
import { accessReady, accessRequired } from "@/lib/workspace-access";
import { authConfig, authEnabled } from "@/lib/auth-config";
export const dynamic = "force-dynamic";
export function GET() {
  let ready = false;
  if (authEnabled()) { try { authConfig(); ready = true; } catch { /* Fail closed on incomplete configuration. */ } }
  else ready = !accessRequired() || accessReady();
  return NextResponse.json({ ok: ready }, { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
