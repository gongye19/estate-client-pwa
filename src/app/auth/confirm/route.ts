import { NextRequest, NextResponse } from "next/server";
import { authConfig, authEnabled } from "@/lib/auth-config";
import { supabaseForUser } from "@/lib/supabase-server";
import { appOrigin } from "@/lib/workspace-access";
export async function GET(request: NextRequest) {
  const origin = appOrigin() ?? request.nextUrl.origin;
  if (!authEnabled()) return NextResponse.redirect(new URL("/login", origin));
  try {
    const { url, key } = authConfig(), client = await supabaseForUser(url, key);
    const code = request.nextUrl.searchParams.get("code");
    const tokenHash = request.nextUrl.searchParams.get("token_hash");
    const type = request.nextUrl.searchParams.get("type");
    const result = code ? await client.auth.exchangeCodeForSession(code)
      : tokenHash && (type === "signup" || type === "recovery" || type === "email") ? await client.auth.verifyOtp({ token_hash: tokenHash, type }) : null;
    if (result && !result.error) {
      const reset = type === "recovery" || request.nextUrl.searchParams.get("next") === "reset";
      return NextResponse.redirect(new URL(reset ? "/reset-password" : "/leads", origin), { headers: { "Cache-Control": "private, no-store" } });
    }
  } catch { /* No token, email or internal error is echoed in redirect URLs. */ }
  return NextResponse.redirect(new URL("/login?error=confirmation", origin));
}
