# Railway 展示环境

独立私有仓库： https://github.com/gongye19/estate-client-pwa ，分支 main。
独立 Railway 项目： estate-client-pwa / production / web。
项目 ID： b2592974-b2a9-46f4-a403-80daea753242。
公网地址： https://web-production-82491.up.railway.app 。

## 运行方式

Railway 从 GitHub main 构建 Dockerfile；运行 Node 25.9.0、Next standalone 和独立采集进程。服务单实例、不自动休眠，健康检查 `/api/health`，失败最多重启十次。SQLite 持久盘挂载 `/data`；换版本保留原始记录、账号池、分页任务和已发生费用。Next 和采集进程由同一启动脚本管理，采集异常退出会使服务重启恢复。浏览器每五秒读取现有数据；新采集批次仍按十二小时建立，不承诺分钟级或全网全量。

首次迁移通过 SQLite backup 获得一致快照，再使用 Railway volume files 上传到 `/initial-collector.sqlite`。启动脚本在服务与监控开始前校验和导入，拒绝覆盖已有记录或费用账本，导入文件保留为 `.imported`。数据库、原始 API 响应和访问凭证不提交到 GitHub。

访问密码和会话密钥只配置在 Railway 服务端变量中，工作区页面、RSC 和 API 都受保护。会话使用 HttpOnly/Secure/SameSite cookie，写操作校验站点 Origin；登录错误次数存在持久盘并限流。没有配置保护时公网服务拒绝启动。修改访问密码时同时轮换 DEMO_SESSION_SECRET 以注销既有会话。HTTPS 公网源由 APP_URL 配置，增加自定义域名时同步修改。

## 手机安装

在 iPhone Safari 打开公网地址，输入展示密码，再通过分享菜单「添加到主屏幕」。图标启动进入消息看板，HTTPS 支持 PWA。离线仅显示重连提示；私有工作区页面和 API 不写入 service worker 缓存。

## 采集和费用

TREG_TOKEN 在 Railway 配置，MONITOR_ENABLED=1 时启用后台监控。展示版沿用当前已发生费用 US$0.25 与累计上限 US$0.25，单轮 US$0.05、每日 US$1、月度 US$30；达到上限时保留队列、停止付费调用，已有内容正常展示。充值并获得预算授权后再提高 COLLECTOR_TOTAL_USD，不能通过清空账本绕过额度。

Railway 托管和持久盘会产生其账户下的费用。Supabase 和 Stripe 尚未连接，后续可分别迁移用户与数据、接入订阅。当前已读和收藏保存在设备浏览器；更换设备、浏览器或域名不会自动同步收藏。
