import Stripe from "stripe";
import { integrationConfig, checkoutInput, type Plan } from "@/lib/integration-config";
import { supabaseAdmin } from "@/lib/supabase-server";

export const runtime = "nodejs";
export async function POST(request: Request) {
  const config = integrationConfig(process.env);
  if (!config.ready) return Response.json({ error: "支付接入尚未配置" },{ status: 503 });
  const stripe = new Stripe(config.values.STRIPE_SECRET_KEY);
  const signature = request.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "缺少签名" },{ status: 400 });
  let event: Stripe.Event;
  try { event = stripe.webhooks.constructEvent(await request.text(),signature,config.values.STRIPE_WEBHOOK_SECRET); }
  catch { return Response.json({ error: "签名验证失败" },{ status: 400 }); }
  if (event.livemode) return Response.json({ error: "只接受测试事件" },{ status: 400 });
  if (!["customer.subscription.created","customer.subscription.updated","customer.subscription.deleted"].includes(event.type)) return Response.json({ received: true });
  try {
    // Retrieve current state instead of trusting a delayed event's embedded subscription.
    const subscription = await stripe.subscriptions.retrieve((event.data.object as Stripe.Subscription).id);
    const price = subscription.items.data[0]?.price.id;
    const plan = Object.entries(config.prices).find(([,id])=>id === price)?.[0] as Plan | undefined;
    const input = checkoutInput({ workspaceId: subscription.metadata.workspace_id, plan });
    if (subscription.livemode || subscription.items.data.length !== 1 || !input || subscription.metadata.plan !== plan) return Response.json({ error: "订阅元数据或价格不匹配" },{ status: 400 });
    const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
    const db = supabaseAdmin(config.values.NEXT_PUBLIC_SUPABASE_URL,config.values.SUPABASE_SECRET_KEY);
    const { data,error } = await db.rpc("apply_stripe_subscription_event",{
      p_event_id: event.id, p_event_created: event.created, p_workspace_id: input.workspaceId,
      p_subscription_id: subscription.id, p_customer_id: customerId, p_price_id: price,
      p_plan: plan, p_status: subscription.status,
      p_period_end: new Date(subscription.items.data[0].current_period_end * 1000).toISOString(),
    });
    if (error) throw new Error("subscription update failed");
    return Response.json({ received: true, result: data });
  } catch { return Response.json({ error: "订阅状态未保存，请重试事件" },{ status: 500 }); }
}
