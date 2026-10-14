# Railway 展示环境

独立私有仓库： https://github.com/gongye19/estate-client-pwa ，分支 main。
独立 Railway 项目： estate-client-pwa / production / web。
项目 ID： b2592974-b2a9-46f4-a403-80daea753242。
公网地址： https://web-production-82491.up.railway.app 。

## 运行方式

Railway 从 GitHub main 构建 Dockerfile；运行 Node 25.9.0、Next standalone 和独立采集进程。服务单实例、不自动休眠，健康检查 `/api/health`，失败最多重启十次。SQLite 持久盘挂载 `/data`；换版本保留原始记录、账号池、分页任务和已发生费用。Next 和采集进程由同一启动脚本管理，采集异常退出会使服务重启恢复。浏览器每五秒读取现有数据；新采集批次仍按十二小时建立，不承诺分钟级或全网全量。

首次迁移通过 SQLite backup 获得一致快照，再使用 Railway volume files 上传到 `/initial-collector.sqlite`。启动脚本在服务与监控开始前校验和导入，拒绝覆盖已有记录或费用账本，导入文件保留为 `.imported`。数据库、原始 API 响应和访问凭证不提交到 GitHub。

2026-10-04 按用户要求启用 `DEMO_PUBLIC_ACCESS=1`：打开网址直接进入工作区，无需访问密码，页面、RSC 和采集数据接口公开可访问。移除登录入口与退出按钮；旧 `/login` 地址自动转到消息看板。写操作继续校验站点 Origin 和 Host，采集预算账本与调用上限保持。这个开关只存在服务端配置；关闭开关后恢复密码保护，缺少访问凭证的 Railway 服务仍拒绝启动。恢复密码保护时可轮换 DEMO_SESSION_SECRET 注销旧会话。HTTPS 公网源由 APP_URL 配置，增加自定义域名时同步修改。

## GLM 分类上线（2026-10-07）

按用户要求使用本机 `code/.env` 的 Coding URL 及对应 Key，GLM-5.2 实测返回200。密钥已通过 stdin 配置到 Railway 服务端，未放入 Git、客户端或验证报告。普通 URL 的1113余额问题是前一阶段阻塞；当前已换接口解决。

`purchase-context-v2` 在已取得的239条真实记录上完成分类，其中117条评论／回复。当前可见32条（25条评论、7条本人需求帖子）；195条负类、12条等待上下文，模型错误待分类0条。所有旧数据仍保留，消息和收藏以新版结果显示，不使用旧标签或关键词回退。时间仍为原始发布时间，不把重新分类时间当作新评论时间。

39项自动测试、TypeScript、lint、生产构建通过。28种模型边界回归案例全部符合预设结果；117条评论是推理前制作的代理初标，24条明确正类全部保留，5条短回复与初标仍有分歧（1条询价进入消息，4条短推荐保守待补），不是客户确认标签或独立留出集，不能用于宣传准确率。浏览器已验证消息内联展开、用户ID／原帖定位、收藏和收藏资料展开，无浏览器错误；GET读取不会调用GLM。

GLM采用每日5元、累计20元的公开价等值预算及每日80次上限；`budgetUsedCny` 为按用量估算或保守预留，Coding套餐实际使用额度，不能把它说成实扣人民币。TREG累计上限仍为0.25美元，采集账本未修改。

验证后的私有分类结果、帖子缓存和用量账本上传至持久盘 `/data/initial-intent.json`，再推送 `cloud main`。新启动脚本在网页和 worker 开始前幂等导入并归档文件，避免空列表切换及重复模型调用。原始私有结果和密钥不提交到GitHub。部署完成后须核对公网版本、32条可见项、账号池与采集费用均一致。

## 售房账号范围

2026-10-07 售房范围校正：发现／查找／添加仅接受有售房证据的账号；停止旧默认“美联Evan探房”身份监控，核对该ID当前为“Evan看房日记”，原默认XHS池替换为Chris，历史数据和账本保留。四平台发现改为“香港买房”“香港新盘”，原预算不提高。来源、回归验证和上线记录见 [SALES_ACCOUNT_SCOPE.md](SALES_ACCOUNT_SCOPE.md)。

## 手机安装

在 iPhone Safari 打开公网地址，再通过分享菜单「添加到主屏幕」。图标启动进入消息看板，HTTPS 支持 PWA。离线仅显示重连提示；私有工作区页面和 API 不写入 service worker 缓存。

## 采集和费用

TREG_TOKEN 在 Railway 配置，MONITOR_ENABLED=1 时启用后台监控。展示版沿用当前已发生费用 US$0.25 与累计上限 US$0.25，单轮 US$0.05、每日 US$1、月度 US$30；达到上限时保留队列、停止付费调用，已有内容正常展示。充值并获得预算授权后再提高 COLLECTOR_TOTAL_USD，不能通过清空账本绕过额度。

Railway 托管和持久盘会产生其账户下的费用。Supabase 和 Stripe 尚未连接，后续可分别迁移用户与数据、接入订阅。当前已读和收藏保存在设备浏览器；更换设备、浏览器或域名不会自动同步收藏。


## Supabase 个人登录发布配置（2026-10-14）

免费项目 `estate-client` / `fjofbsolvqusllxhfvxo` / Singapore Nano，个人收藏、已读和监控选择由 RLS 按 Auth user ID 隔离；原始公开线索与费用账本仍共用持久 SQLite。`AUTH_ENABLED=1` 高于旧公开开关；缺配置拒绝启动。个人连接只需 SUPABASE_URL 和 SUPABASE_PUBLISHABLE_KEY，不部署数据库密码或service-role key。

按用户明确选择，Demo 暂不验证邮箱、注册后直接登录，AUTH_EMAIL_VERIFICATION=0，邮件找回入口关闭；正式邮件流程需另配SMTP并恢复确认开关。云端两账号与RLS测试已通过；详情见 AUTH.md。
