import Stripe from "stripe";
import { integrationConfig, checkoutInput } from "@/lib/integration-config";
import { supabaseForUser } from "@/lib/supabase-server";

export const runtime = "nodejs";
export async function POST(request: Request) {
  const config = integrationConfig(process.env);
  if (!config.ready) return Response.json({ error: "支付接入尚未配置", missing: config.missing, errors: config.errors },{ status: 503 });
  if (request.headers.get("origin") !== config.values.APP_URL) return Response.json({ error: "请求来源不匹配" },{ status: 403 });
  let input;
  try { input = checkoutInput(await request.json()); } catch { input = null; }
  if (!input) return Response.json({ error: "只接受 workspaceId 和已配置套餐 plan" },{ status: 400 });
  try {
    const db = await supabaseForUser(config.values.NEXT_PUBLIC_SUPABASE_URL,config.values.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError || !user) return Response.json({ error: "请先登录" },{ status: 401 });
    const { data: workspace,error: workspaceError } = await db.from("workspaces").select("id,owner_id").eq("id",input.workspaceId).single();
    if (workspaceError || workspace?.owner_id !== user.id) return Response.json({ error: "只有工作区所有者可以订阅" },{ status: 403 });
    const { data: subscription,error: subscriptionError } = await db.from("subscriptions").select("stripe_customer_id,status").eq("workspace_id",input.workspaceId).maybeSingle();
    if (subscriptionError) throw new Error("subscription lookup failed");
    if (subscription && !["canceled","incomplete_expired"].includes(subscription.status)) return Response.json({ error: "已有订阅；变更套餐流程尚未开放" },{ status: 409 });
    const stripe = new Stripe(config.values.STRIPE_SECRET_KEY);
    const price = await stripe.prices.retrieve(config.prices[input.plan]);
    if (price.livemode || !price.active || !price.recurring) return Response.json({ error: "套餐必须使用有效的测试周期价格" },{ status: 503 });
    const session = await stripe.checkout.sessions.create({
      mode: "subscription", line_items: [{ price: price.id, quantity: 1 }],
      ...(subscription?.stripe_customer_id ? { customer: subscription.stripe_customer_id } : {}),
      client_reference_id: input.workspaceId,
      metadata: { workspace_id: input.workspaceId, plan: input.plan },
      subscription_data: { metadata: { workspace_id: input.workspaceId, plan: input.plan } },
      success_url: `${config.values.APP_URL}/customers?checkout=returned`,
      cancel_url: `${config.values.APP_URL}/customers?checkout=canceled`,
    },{ idempotencyKey: `${input.workspaceId}:${input.plan}:${Math.floor(Date.now()/300_000)}` });
    return Response.json({ url: session.url },{ headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "订阅服务暂时不可用，请稍后重试" },{ status: 502 }); }
}
