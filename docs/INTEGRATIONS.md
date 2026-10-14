# Supabase 与 Stripe 接入准备

**更新：2026-10-14 的个人登录／收藏同步见 [AUTH.md](AUTH.md)。本页保留旧工作区／订阅设计，不能当作当前个人模式的部署步骤。**

TASK12：2026-10-02。已提供 SDK、环境模板、数据库迁移、测试 Checkout 和签名 webhook。尚未连接云项目、创建真实订阅或收费；Demo 继续使用本机快照。售价、额度与实际取数时效仍待确认。

## 1. 配置本机环境

```bash
cp .env.example .env.local
```

在本机编辑 `.env.local`；该文件被忽略。模板没有凭证，密钥不放入聊天、前端或仓库。`NEXT_PUBLIC_SUPABASE_*` 只包含项目根 URL 和公开 publishable key，`SUPABASE_SECRET_KEY` 为服务端 secret key。Stripe 只接受 `sk_test_`，webhook 使用 `whsec_`。

创建三个不同的周期性测试 Price，分别填入 `STRIPE_PRICE_STANDARD`、`STRIPE_PRICE_FAST`、`STRIPE_PRICE_REALTIME`，对应已采纳的 15／5／1 分钟目标检查档位；不是取数 SLA，金额没有写死。`APP_URL` 为根地址，本机使用 `http://127.0.0.1:3000`，远端要求 HTTPS。

```bash
bun run integration:check
```

只输出缺少的变量名及格式错误，不打印密钥，不发远程请求。未配置时退出码 1 表示尚未就绪。配置变更后重新构建并启动。

## 2. 新 Supabase 项目应用迁移

按文件名顺序执行 [初始迁移](../supabase/migrations/202610020001_initial.sql) 和 [订阅节奏迁移](../supabase/migrations/202610020002_subscription_cadence.sql)。使用新项目 SQL Editor 或官方 CLI；尚未对远端执行。

| 数据表 | 用途与写入边界 |
|---|---|
| workspaces／workspace_members | 工作区所有者与成员；所有者管理成员，成员不能自行加入其他工作区 |
| sources | 四平台候选账号与身份状态；成员可管理来源，检查间隔由服务端订阅视图派生 |
| customers／messages | 客户分析及发言证据；成员只读，采集／分析服务写入 |
| subscriptions | 工作区订阅状态；成员只读，签名 webhook 更新 |
| stripe_events | 重复事件收据；仅服务端访问，与订阅更新同事务 |

全部表启用 RLS，匿名用户无表权限。关联外键包含工作区，消息不能关联其他工作区的账号／客户。按工作区、数据类型、平台、稳定用户 ID 分组；未知 ID 保持 null，采集时为每条未知发言建立独立候选，不按昵称合并。原文、字符串 ID、帖子与父评论关系保留。迁移不导入演示数据。

本机检查以 PGlite 实际执行迁移和 Postgres RLS，检查隔离、成员权限、订阅只读及失败回滚。PGlite 仅为离线检查依赖，应用不使用它存储生产数据；托管 Auth／数据库／Realtime 仍需远端验证。

## 3. 接登录后测试 Checkout

[supabase-server.ts](../src/lib/supabase-server.ts) 复用官方 SSR cookie 客户端，Checkout 通过 `auth.getUser()` 验证身份。个人登录页、Auth 回调与 Next.js Proxy 会话刷新已增加；远端启用尚待项目配置。此处工作区创建和 Checkout 界面仍未开放，后续须另行验证。服务端 key 不导入客户端。

`POST /api/billing/checkout` 同源请求体仅接受：

```json
{"workspaceId":"工作区 UUID","plan":"standard"}
```

`plan` 只接受 `standard`、`fast`、`realtime`。校验所有者、服务器价格白名单、测试模式和周期性价格。已有未取消订阅返回 409；套餐变更／客户门户尚未开放。Stripe 返回 Checkout 地址，跳回 `/customers?checkout=returned` 不等于付款成功，不据此开通权限。

未配置 503，来源错误 403，输入错误 400，未登录 401，无所有者权限 403，服务失败 502。幂等键按工作区／套餐／5 分钟窗口抑制重复点击；不同套餐并发 Checkout 的数据库预约及生产验收尚未实现，没有开放收费 UI。

## 4. 签名 webhook 联调

安装并登录官方 Stripe CLI 后，可将测试订阅事件转发到本机：

```bash
stripe listen --events customer.subscription.created,customer.subscription.updated,customer.subscription.deleted --forward-to http://127.0.0.1:3000/api/billing/webhook
```

将 CLI 显示的监听 secret 仅填入 `.env.local`。完成本工作区的测试 Checkout 后核查 subscriptions／stripe_events。通用 CLI fixture 缺少本应用的工作区元数据，不能代替完整链路验收。

接口先验证原始请求体签名及测试模式，再取 Stripe 当前订阅状态，核对唯一 Price 及服务端创建的 workspace／plan 元数据。RPC 在工作区锁下同时写收据和订阅；重复返回 duplicate，更早事件返回 stale，保存失败整体回滚并返回 500，允许 Stripe 重试。有效的其他事件确认后忽略。

离线检查覆盖签名正确／篡改失败、数据库重复／乱序与回滚；没有远端付款。正式收费前仍需支付／取消／退款／升级／失败重试及并发验收，明确订阅可用状态和配额规则。同秒状态变化及远端暂时不一致需定期对账，不能只靠事件时间戳。

## 5. 云数据接到两个看板

[RecordsProvider](../src/components/records-provider.tsx) 为两个看板共同的数据入口，回放跨页面保持。真实接入时读取已鉴权工作区的 messages，按稳定 ID 归组，再订阅有权限的数据库变更，断线后补齐；不把 Demo 自动上传。迁移已提供工作区字段和只读 RLS，Realtime publication 与前端订阅尚未开启。

本机核验：`bun run test`、`bun run check`、`bun run lint`、`bun run build`。采集与完整性继续按 [GOAL.md](GOAL.md) 验收。

官方依据：[Supabase Next.js SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs)、[Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)、[Stripe Checkout Session](https://docs.stripe.com/api/checkout/sessions/create)、[Stripe webhook](https://docs.stripe.com/webhooks)。


TASK14 增加迁移 `202610020002_subscription_cadence.sql`，按文件名顺序应用两个迁移。检查频率不再存于可编辑来源行；只有 service_role 可读取 `source_monitoring_schedule`，有效且未到期的 standard／fast／realtime 分别派生15／5／1分钟，未核验来源和无有效订阅返回null。PGlite已验证，远端尚未应用，当前Demo不开始平台轮询。
