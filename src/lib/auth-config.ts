export function authEnabled(env: Record<string, string | undefined> = process.env) {
  return env.AUTH_ENABLED === "1";
}
export function authConfig(env: Record<string, string | undefined> = process.env) {
  const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("用户登录尚未配置完成。");
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash) throw new Error("Supabase 地址配置无效。");
  // A service-role / secret key must never be used for user requests: it bypasses RLS.
  if (key.startsWith("sb_secret_")) throw new Error("用户登录必须使用公开密钥。");
  if (key.split(".").length === 3) {
    try { if (JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role !== "anon") throw new Error(); }
    catch { throw new Error("用户登录必须使用公开密钥。"); }
  } else if (!key.startsWith("sb_publishable_")) throw new Error("Supabase 公开密钥配置无效。");
  return { url: parsed.origin, key };
}
