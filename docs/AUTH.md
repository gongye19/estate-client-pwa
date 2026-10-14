# 个人登录与云同步

2026-10-14：免费项目 `estate-client` 已创建于 Singapore，项目 ref 为 `fjofbsolvqusllxhfvxo`，Nano / Healthy。两表、RLS 与原子 RPC 已应用；云端 SQL 权限检查、两个真实 Auth 账号的注册／登录／跨设备同步／个人池隔离／SSR／退出验收通过。测试不增加采集费用。正式服务连接同一项目，发布后仍需核对公网版本与匿名保护。

用户明确选择 Demo 先不验证邮箱、直接注册登录：已关闭本项目 Confirm email，并以 `AUTH_EMAIL_VERIFICATION=0` 隐藏忘记密码入口、拒绝邮件找回接口。邮箱归属未经验证，当前不承诺重置邮件送达；正式客户服务接通 SMTP 后应恢复邮箱确认和找回功能。数据库密码保存在本机 `.data/supabase-db-password.txt`（0600、Git 忽略），项目 URL / publishable key 保存在 `.data/supabase-project.json`，均不写进提交。

## 数据和权限

- Supabase Auth 提供邮箱密码登录、注册确认、密码重置与退出。服务器用 `auth.getUser()` 验证用户，Proxy 刷新并回写 cookie。cookie 为 HttpOnly、SameSite=Lax，在 HTTPS 生产环境使用 Secure。
- `personal_messages` 按 `(user_id,message_id)` 保存收藏、已读状态；`personal_monitors` 按 `(user_id,platform,stable_id)` 保存个人账号池。两表启用 RLS；匿名无权限，已登录用户只能读写自己的行。用户端和个人接口均不使用可绕过 RLS 的 service-role／secret key。
- 收藏更新使用 `set_personal_message` 原子修改单条消息的一个属性。取消收藏保留 false 状态，另一设备的已读更新不会恢复收藏，也不会覆盖其他收藏。
- 收藏读操作每15秒同步，页面恢复可见或窗口获得焦点时补同步。保存成功才更新星标和显示成功提示；失败显示错误，允许重试。未实现离线写入排队。
- 切换账号／退出会广播给同源其他标签页，重新读取工作区；从浏览器历史缓存恢复时也重新校验。请求附带已加载页面的用户 ID，服务器发现身份变化时返回409，旧页面不能误写新账号。
- 新账号的收藏、已读和监控池为空。原 `estate-client-demo-v1` 浏览器数据保留，个人模式不读取它，也不自动归给任何新账号。没有未经确认的历史收藏迁移。
- 原始公开帖子／评论、去重缓存、采集任务和费用账本继续共用 Railway SQLite。**消息看板当前展示共享公开线索；收藏、已读、个人监控选择独立。** 删除个人监控选择不删除共用采集账号和原始数据，也不影响其他用户。
- 现有采集预算、增量算法、GLM 模型配置保持。Supabase 登录与收藏不依赖 Stripe，不需要上传原始响应或模型判断过程。

## 云端启用顺序

1. 在免费组织创建 `estate-client`（Singapore / `ap-southeast-1`）。不启用付费 compute、分支或升级套餐。
2. 对新空项目应用 `supabase/migrations/20261014135101_personal_workspace.sql`。它独立支持当前个人同步；较早的工作区、Stripe 和采集镜像迁移属于另一套后续准备，本次不需要应用或启用。
3. 已配置 Supabase Auth 的 Site URL 为 `https://web-production-82491.up.railway.app`，Redirect URLs 精确允许该站点 `/auth/confirm`（包括重置密码的查询参数）；本机测试仅额外允许实际使用的本机回调。正式邮箱验证模式保持 Confirm email 开启；本次依照用户明确授权的 Demo 例外关闭该设置。
4. 注册确认和找回密码使用 Supabase 默认 ConfirmationURL + SSR PKCE 回调，免费项目无需改邮件模板。默认 SMTP 只能给组织成员发邮件，不适用于客户注册；客户自行注册前需要配置自己的 SMTP，或者提供已配置的 OAuth 登录。本次用户已明确授权 Demo 不验证邮箱；后续邮件模式须恢复邮箱验证，不能把 Demo 设置当作正式身份校验。
5. Railway 运行环境配置 `SUPABASE_URL`、`SUPABASE_PUBLISHABLE_KEY` 和现有 `APP_URL`。个人功能不需要 `SUPABASE_SECRET_KEY`。最后启用 `AUTH_ENABLED=1`；其优先级高于旧 `DEMO_PUBLIC_ACCESS`，可同时将旧开关设0。缺配置会阻止启动和接口访问，不能退回公开模式。
6. 已完成两个真实账号登录、两设备收藏增删、两用户隔离、退出、生产 RLS 及安全／性能顾问检查（均无告警）。本次不使用注册／重置邮件；推送 `cloud main` 后验收公网部署。

## 可重复的本地验收

```bash
npm run check
npm run lint
npm test
npm run build
npm run test:auth
```

`npm test` 的 PGlite 测试运行真实 Postgres RLS，覆盖其他用户读／插入／更新／删除被拦截、账号池隔离、并发属性更新、收藏取消不被已读更新恢复，以及匿名和 RPC 权限。

`test:auth` 启动独立 Next 生产服务、两个测试用户和受控 Supabase HTTP transport；使用真实 Supabase SDK cookie 交换，覆盖 SSR、匿名保护、CSRF、两设备同步、个人池增删、旧标签页409和退出。采集库是临时文件，外部 fetch 被拒绝，TREG 路径禁用，最后确认调用账本为0并清理子进程／文件。**它不是远端 Supabase Auth 或邮件送达的验收。**

浏览器受控验收已确认：收藏后刷新仍保留、点击查看客户详情、账号位于侧栏底部、切换测试账号时旧标签页重新加载且收藏归零。手机视口模拟没有实际改变尺寸，本轮不据此声称 iPhone 实机验收。

官方依据：[Next.js 服务端登录](https://supabase.com/docs/guides/auth/server-side/nextjs)、[RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)、[SMTP 限制](https://supabase.com/docs/guides/auth/auth-smtp)。

云端验收：`supabase/tests/personal_isolation.sql` 在真实 Postgres 中完整执行并回滚；受控测试账号另经真实 Supabase Auth 与应用 API 验证，不使用模拟 transport。Supabase 自动 RLS 创建的 `public.rls_auto_enable()` 已撤销 PUBLIC／anon／authenticated 执行权限，保留事件触发器；安全与性能顾问均为空。
