export const PLANS = ["standard", "fast", "realtime"] as const;
export type Plan = typeof PLANS[number];
export const INTEGRATION_KEYS = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_PRICE_STANDARD", "STRIPE_PRICE_FAST", "STRIPE_PRICE_REALTIME", "APP_URL"] as const;

export function integrationConfig(env: Record<string,string | undefined>) {
  const missing = INTEGRATION_KEYS.filter(key => !env[key]?.trim());
  const errors: string[] = [];
  const values = Object.fromEntries(INTEGRATION_KEYS.map(key=>[key,env[key]?.trim() ?? ""])) as Record<typeof INTEGRATION_KEYS[number],string>;
  if (values.STRIPE_SECRET_KEY && !values.STRIPE_SECRET_KEY.startsWith("sk_test_")) errors.push("STRIPE_SECRET_KEY 必须是测试密钥");
  if (values.STRIPE_WEBHOOK_SECRET && !values.STRIPE_WEBHOOK_SECRET.startsWith("whsec_")) errors.push("STRIPE_WEBHOOK_SECRET 格式无效");
  for (const key of ["APP_URL","NEXT_PUBLIC_SUPABASE_URL"] as const) if (values[key]) {
    try {
      const url = new URL(values[key]);
      const local = ["127.0.0.1","localhost","[::1]"].includes(url.hostname);
      if ((url.protocol !== "https:" && !(url.protocol === "http:" && local)) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) throw new Error();
      values[key] = url.origin;
    } catch { errors.push(`${key} 必须是 HTTPS 或本机 HTTP 根地址`); }
  }
  const prices = { standard: values.STRIPE_PRICE_STANDARD, fast: values.STRIPE_PRICE_FAST, realtime: values.STRIPE_PRICE_REALTIME };
  for (const price of Object.values(prices)) if (price && !/^price_[a-zA-Z0-9]+$/.test(price)) errors.push("Stripe Price ID 格式无效");
  if (Object.values(prices).filter(Boolean).length !== new Set(Object.values(prices).filter(Boolean)).size) errors.push("各套餐必须使用不同 Price ID");
  return { ready: missing.length === 0 && errors.length === 0, missing, errors, values, prices };
}

export function checkoutInput(value: unknown): { workspaceId: string; plan: Plan } | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string,unknown>;
  if (Object.keys(input).some(key=>!["workspaceId","plan"].includes(key)) || typeof input.workspaceId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.workspaceId) || !PLANS.includes(input.plan as Plan)) return null;
  return { workspaceId: input.workspaceId, plan: input.plan as Plan };
}
