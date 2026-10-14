# 港房线索

已实现消息看板、收藏夹、监控账号三个页面。展示服务只监听本机回环地址；真实采集使用已登录的 TREG CLI 或服务端 TREG_TOKEN。个人登录与收藏云同步的配置、权限边界及验收状态见 [docs/AUTH.md](docs/AUTH.md)；Stripe 测试准备见 [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md)。

GitHub 私有仓库：[gongye19/estate-client-pwa](https://github.com/gongye19/estate-client-pwa)，默认分支 `main`。

## 启动

```bash
git clone https://github.com/gongye19/estate-client-pwa.git
cd estate-client-pwa
bun install --frozen-lockfile
bun run dev
```

打开 http://127.0.0.1:3000/leads 。依赖已安装时，只需最后一条命令。生产展示：`bun run build` 后运行 `bun run start`。使用 Bun 1.3.12；测试需要支持 TypeScript 类型擦除的 Node.js（本次 Node 25.9.0）。

## 界面使用

1. 消息看板显示已读圆点、作者、平台、发言摘要、时间与收藏。点击发言在本条下方展开全文和来源资料，并自动标记已读。
2. 未读为蓝色实心点，已读为空心点，刷新后保留；消息可按平台或文字搜索。
3. 消息点击星标后进入收藏夹，取消收藏即时移除；收藏夹支持平台和文本搜索。收藏列表显示已收录发言次数及帖子名称；点击帖子向下展开用户 ID、来源账号、首次取得日期、涉及帖子数和该稳定身份的全部已取得发言。旧客户看板地址跳转到收藏夹。
4. 监控账号页保留四个平台入口；发现栏跟随所选平台，只显示已核验账号，点击「添加」直接加入对应监控池。手动添加先查找已核验目录，选择匹配身份后保存。
5. 筛选和下载入口已移除；顶栏信息图标说明数据来源。

## 数据边界

已接通四个平台的账号列表及评论接口，并实测微信搜索、小红书搜索、抖音搜索。初始池为鉴观楼市（公众号）、汤姆港房（视频号／抖音）和Chris（小红书，旧账号已校正）。已有真实历史与新取得内容按平台原生 ID 去重，长数字 ID 完整保存。微信搜索的视频 exportId 先换取真实 objectId，不能用搜索哈希冒充视频 ID。搜索预览不会当作买家原文，小红书图文详情取得后才参与二分类。

消息仅显示有潜在购房意向的内容，不显示强弱分数和分析过程；全部原始内容保留。当前采用 GLM 对原帖标题／正文、评论、父评论及同一身份已取得的上下文联合判断；只显示 positive 评论／回复，待补上下文的内容不进入消息流。模型仍需真实客户标注校准，不宣传独立准确率。平台只返回公开／可访问内容，原始总评论数不等于可取得条数；历史、折叠、删除、图片文字和真实覆盖率仍待进一步验证，不能承诺全网全量或分钟级实时。

采集数据、共用账号池、分页任务、原始响应和费用账本存于 `.data/collector.sqlite`。旧公开模式将收藏和已读保存在浏览器；个人模式改为 Supabase 按账号保存，已通过真实云端验收。页面每5秒读取已有采集数据；账号池优先、关键词搜索每日补充，增量分页和活跃度调度见 [COLLECTOR.md](docs/COLLECTOR.md)。手动更新唤醒到期任务，不强制重复付费搜索。

```bash
# Node 25；另一终端持续运行，不依赖浏览器打开
npm run monitor
# 单轮低成本验证 / 手动更新 / 显式重试已失败任务
npm run collect -- --drain
npm run collect -- --refresh
npm run collect -- --retry
```

当前 Railway 累计采集上限和已发生费用均为 **US$0.50**，单轮上限 **US$0.05**。本轮未提高任何预算；达到上限时停止付费调用并保留未完成分页。配置示例在 `.env.example`，范围／限制见 [COLLECTOR.md](docs/COLLECTOR.md)。

Supabase 免费项目已创建，个人登录、收藏／已读云同步和个人监控池已经通过本地测试及真实云端验收。发布配置以 `AUTH_ENABLED=1` 启用个人登录，优先于旧公开访问开关。Demo 按用户选择免邮件验证，暂不提供邮件找回密码。Stripe 与可选采集镜像独立于本轮个人同步，尚未开放收费。

截图和本地服务凭证不上传 GitHub。

Railway 的独立展示环境、iPhone 安装和维护说明见 [DEPLOYMENT.md](docs/DEPLOYMENT.md)。

## 检查与项目记录

```bash
bun run lint
bun run check
bun run test
bun run build
npm run test:auth
```

评论者 ID 实测及意向识别优化方案见 [INTENT_RECOGNITION.md](docs/INTENT_RECOGNITION.md)。数据／安全检查在 [tests/demo.test.ts](tests/demo.test.ts)。需求与进度见 [docs/GOAL.md](docs/GOAL.md)、[docs/PROGRESS.md](docs/PROGRESS.md)；后续真实监控安排见 [docs/MVP_PLAN.md](docs/MVP_PLAN.md)。界面规则见 [DESIGN.md](DESIGN.md)。
