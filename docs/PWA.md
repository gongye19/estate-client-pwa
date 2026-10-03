# iPhone 与 PWA

已添加 Web App Manifest、192／512 PNG 图标、180 Apple Touch Icon、独立窗口模式、iPhone 安全区和生产环境 Service Worker。不开安装弹窗，iPhone 从 Safari 分享菜单手动添加到主屏幕。

## 同 Wi-Fi 临时预览

Node 25 环境，先 `npm run build`，再 `npm run start:lan`。脚本优先使用 en0 的私网 IPv4，只监听这个网卡地址，默认3002端口，打印手机访问地址；多网卡可用 `LAN_HOST` 指定本机已有私网地址。手机与电脑接同一网络，用 Safari 打开输出地址。电脑休眠或进程退出时不可访问；Wi-Fi 开启客户端隔离时可能互相无法连接。

局域网接口仅接受该进程显式配置的 `COLLECTOR_LAN_ORIGIN`，写操作继续校验 Origin 与 Host。默认 `npm run start` 仍仅监听127.0.0.1，局域网入口不放宽成任意域名。这个临时预览没有用户登录，局域网内能连接到该地址的设备可访问，不用于公网。

Safari → 分享 → 添加到主屏幕 → 若显示「作为网页 App 打开」则启用 → 添加。图标和独立模式已配置；HTTP 局域网预览不注册 Service Worker。完整离线能力需要有效 HTTPS，不能用自签证书警告来冒充已验证的 iPhone PWA。

## 公网访问

Railway 可以作为宿主，也可使用其他支持 Node 的平台。公网 HTTPS 地址才支持离开 Wi-Fi 后访问；部署前仍需接 Supabase 登录和工作区访问控制，目前尚未部署公网。当前采集数据库使用本机 SQLite，Railway 需挂持久卷并配置 `COLLECTOR_DB_PATH`，或者迁移正式数据入口到 Supabase；还需安排常驻采集进程，不能只发布前端。PWA 不会代替后台采集，也不会因 iPhone 关闭应用就自行采集。

收藏和已读仍按浏览器／设备本地保存，手机、电脑及不同地址尚未同步；推送通知尚未接入。在线显示真实数据；断线仅展示静态重连页，Service Worker 不缓存客户记录、接口响应或工作区 HTML。

参考：[Apple iPhone 网页 App](https://support.apple.com/zh-tw/guide/iphone/iphea86e5236/ios)、[Next.js PWA](https://nextjs.org/docs/app/guides/progressive-web-apps)。
