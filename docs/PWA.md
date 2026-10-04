# iPhone 与 PWA

已添加 Web App Manifest、192／512 PNG 图标、180 Apple Touch Icon、独立窗口模式、iPhone 安全区和生产环境 Service Worker。不开安装弹窗，iPhone 从 Safari 分享菜单手动添加到主屏幕。

## 同 Wi-Fi 临时预览

Node 25 环境，先 `npm run build`，再 `npm run start:lan`。脚本优先使用 en0 的私网 IPv4，只监听这个网卡地址，默认3002端口，打印手机访问地址；多网卡可用 `LAN_HOST` 指定本机已有私网地址。手机与电脑接同一网络，用 Safari 打开输出地址。电脑休眠或进程退出时不可访问；Wi-Fi 开启客户端隔离时可能互相无法连接。

局域网接口仅接受该进程显式配置的 `COLLECTOR_LAN_ORIGIN`，写操作继续校验 Origin 与 Host。默认 `npm run start` 仍仅监听127.0.0.1，局域网入口不放宽成任意域名。这个临时预览没有用户登录，局域网内能连接到该地址的设备可访问，不用于公网。

Safari → 分享 → 添加到主屏幕 → 若显示「作为网页 App 打开」则启用 → 添加。图标和独立模式已配置；HTTP 局域网预览不注册 Service Worker。完整离线能力需要有效 HTTPS，不能用自签证书警告来冒充已验证的 iPhone PWA。

## 公网访问

已部署独立 Railway 展示环境：[港房线索](https://web-production-82491.up.railway.app)。公网使用 HTTPS，按用户要求免访问密码，SQLite 挂载持久盘，云端常驻监控受既有预算限制。iPhone 在 Safari 打开后，通过分享菜单「添加到主屏幕」。离开 Wi-Fi 后也可以访问，电脑无需持续开机。配置和数据迁移见 [DEPLOYMENT.md](DEPLOYMENT.md)。PWA 不代替后台采集；当前浏览器收藏和已读仍未接 Supabase 同步。

收藏和已读仍按浏览器／设备本地保存，手机、电脑及不同地址尚未同步；推送通知尚未接入。在线显示真实数据；断线仅展示静态重连页，Service Worker 不缓存客户记录、接口响应或工作区 HTML。

参考：[Apple iPhone 网页 App](https://support.apple.com/zh-tw/guide/iphone/iphea86e5236/ios)、[Next.js PWA](https://nextjs.org/docs/app/guides/progressive-web-apps)。

## 手机手势导航

从页面左侧 72 像素范围向右滑动拉出侧栏，向左滑动收回，页面纵向滚动保持原生行为。输入框和其他弹窗不触发侧栏手势。侧栏与遮罩始终各保留一个 DOM 元素，拖动、回弹和展开均使用同一层，消除预览交接的遮罩叠加与闪动。手机使用非被动 touchmove 处理，在起手时选择方向，斜向拉动优先侧栏；横向锁定后阻止纵向滚动抢占，明确纵向动作放行原生滚动。鼠标／笔仍使用 Pointer Events，忽略手机同时产生的指针事件。松手后开启焦点约束、背景 inert 与滚动锁，关闭时恢复原滚动位置。拖动在原生输入事件内立即更新侧栏 transform 与遮罩 opacity，不再额外等待下一次 animation frame，不更新整页 CSS 变量；合成层保持，侧栏遮罩不实时模糊。松手立即提交状态，剩余动画按距离与速度在 60～150 毫秒内收尾，已经拖到端点时无额外动画。可在动画中重新抓取并反向拖动。滚动锁通过触摸／滚轮拦截及背景 inert 实现，开合不改变 body 的 overflow，也不重设页面滚动位置。左侧细把手保留无障碍入口。


工作区的消息、收藏、账号页面共享已加载的数据与组件；普通内部点击使用 Native History API 直接切换视图，不等待 Railway 页面请求。直接打开 URL 仍走原有服务端检查，前进／后退及修饰键新标签打开保持可用。未变化的监控读取使用 ETag 返回 304，不传输／解析完整记录；数据有变化才更新 React，后台读取优先级低于用户交互。消息页首次显示不再同时播放所有行的高度动画，只有新增记录播放短暂的 transform／opacity 动画。
