# 当前架构状态

最后复核：2026-10-03。当前展示路径是 Next.js → 本机采集数据库 → 四平台 TREG 数据接口；Supabase 是已准备、未配置的云保存接口，Stripe 暂不参与采集。下面的 TASK15 架构记载属于历史，不代表当前界面。

- `/api/monitor` 返回真实记录及状态；POST 仅允许本机同源刷新／已核验账号增删，端点由服务端白名单决定。
- Node 25 SQLite WAL 保存账号、所有原文、分页任务与费用。页结果和子任务同事务落盘；工作租约与请求幂等标识支持恢复。
- 调用前以整数微美元预留，按 TREG 实际费用结算。未知结算保持预留；每日、月度、单轮、累计上限均受控。
- 账号列表每12小时检查，微信／小红书／抖音关键词发现取首批，已选帖的一级／二级评论继续翻页。近期优先、旧帖每周复查；未完成状态保留。
- 消息二分类和收藏用户资料取代客户评分／置信颜色。前端每5秒读取已有结果；收藏和已读继续本机浏览器保存。
- `scripts/monitor.ts` 必须在持续运行的本机终端启动；机器睡眠／退出终端会暂停，云调度与登录尚未上线。

当前实现与实测边界见 [COLLECTOR.md](COLLECTOR.md)。

---

## 历史架构记载


最后复核：2026-10-02。TASK15 新增缓存 Jev 判断／五档置信色与四平台固定入口；TASK14 筛选与日期账号目录保留；TASK12 Supabase／Stripe 接入准备保留。正式四平台采集、远端数据库、登录、云任务及真实推送尚未接入。

## LAYER1 本机展示界面与浏览器配置

Next.js 16.3.8 App Router、React 19.2.8、TypeScript、Tailwind CSS 4 与 shadcn radix-nova。官方 starter 用 Bun 初始化；侧栏适配官方 sidebar-07，三页复用官方 Item 列表、Sheet、Dialog、Field 与 NativeSelect。三个页面 `/leads`（消息）、`/customers`（客户）、`/sources`（监控账号），完整信息按需展开。

监控账号以带图标／颜色的 ToggleGroup 切换四个平台池。TASK14 添加流程是选择平台 → 查找已核验账号库 → 选中匹配身份 → 确认保存；空结果或未选择不能保存，稳定 ID 去重。账号库由原快照及两次真实搜一搜查询形成 22 个去重的相关身份；两个搜索均只取首批结果，库的无匹配不代表平台无此账号。发现栏始终展示、每页 20 条；从该账号库和共享新记录发现未监控来源，保存后移出。真实每日发现任务和在线搜索应用凭证尚未接入。

消息筛选仅保留香港日期起止、升／降时间排序、收藏，平台选择在外；缺失发布时间不进入日期范围，升降序都将未知时间放最后。客户姓名及发言均可点击打开全部已取得帖子／评论历史。消息和客户使用共享 PlatformFilter，四个平台与“全部”固定可见。列表颜色取 Jev 购房判断的 confidence，悬停／键盘焦点与读屏给出含义及确切值；规则分另在详情／CSV 保留。平台复用 Lucide 图标与专用底色，小红书红字／浅红底。

入口在 [src/app/layout.tsx](../src/app/layout.tsx)，交互在 [src/components](../src/components)。[src/lib/store.ts](../src/lib/store.ts) 用浏览器 localStorage 保存账号、收藏和人工标签。旧 interval／paused 字段仅用于兼容既存配置，前端不展示或编辑，也不决定后台检查节奏。原文纯文本显示；公开来源链接仅接受 http/https；CSV 处理公式与长数字 ID。坏配置保留原数据并禁止覆盖。仅监听 127.0.0.1，不提供无鉴权公网服务。

## LAYER2 原始快照与演示记录

[src/lib/data.ts](../src/lib/data.ts) 在服务器读取既有 evidence/2026-10-02-jianguan-api-snapshot.json，经 [src/lib/domain.ts](../src/lib/domain.ts) 映射全部 8 帖、21 一级留言和 8 回复；字符串标识和父子关系保留，未知用户 ID 保持 null。原快照不变。

[src/lib/demo-fixtures.ts](../src/lib/demo-fixtures.ts) 提供另外三个平台的 11 条虚构记录及 3 条用户启动的新增回放；无真实来源链接。规则与人工标签继续初筛；14组实际 Jev 判断结果缓存用于 confidence 颜色。第三条回放为未监控演示用户王的购房帖子，同时验证发现栏自动更新。回放去重并保持正在查看的详情，回放通过根布局的 [RecordsProvider](../src/components/records-provider.tsx) 在三个页面共享，切换页面保持，刷新后重置。

[src/lib/domain.ts](../src/lib/domain.ts) 用 `messageIntent` 计算可解释的 0–100 规则分；`customerIntents` 按真实／演示数据、平台、用户 ID 分组，未知 ID 保留单条候选。规则 v2 统一分析同身份发言中的互补预算、时间和地区条件，每项只计一次；最新明确否定／暂缓降低客户分，重复记录不累计。图片待识别时为 null，人工类别不改写原文规则分。示例林使用明确的虚构 ID `demo-user-lin` 展示两条消息分不同、客户分一致的效果，真实评论用户 ID 不变。

现有研究材料在 docs/ 与 evidence/；一次只读会话曾经调用 TikHub 与 Just One API，应用没有在线调用代码。TASK14 新核验账号的日期目录在 [account-directory.ts](../src/lib/account-directory.ts)，原始搜索响应保留在 evidence/2026-10-02-account-search-*.json。核查文件 [tests/demo.test.ts](../tests/demo.test.ts) 使用 Node 内建检查，无额外测试框架。

TASK15 使用 [jev-confidence.ts](../src/lib/jev-confidence.ts) 与 [jev-sample.json](../src/lib/jev-sample.json)：对单条消息或同身份全部已取得发言计算输入签名（记录 ID／kind／原文排序），仅精确匹配缓存时读取经过类型／范围校验的结果。新消息或原文变更使旧组合失效，不取历史最高置信值。choice=no_purchase 保持灰色，不因高 confidence 变绿；choice=purchase 按90／75／60／40%分五档；未知结果为空心。客户与消息分析独立，缓存包含林两条发言的整体判断。原始响应、问题及17次调用的 US$0.000344 总账见 [Jev 实测](../evidence/2026-10-02-jev-confidence.json)。模型为 typesafe/jev-1.13-20260917，经 Treg／OpenRouter 调用；应用无在线模型凭证或自动推理，中文效果及阈值尚未校准，不把 confidence 当意向强度或成交概率。

## LAYER3 服务端云接入准备

官方 @supabase/ssr 0.12.7、@supabase/supabase-js 2.117.2 与 Stripe 23.0.0；server-only 隔离私钥访问。已实现 SSR cookie 客户端、工作区所有者校验的测试 Checkout，以及原始请求体签名 webhook。接口按需读取环境，未配置返回 503，公开 Demo 不自动连接。

[数据库迁移](../supabase/migrations/202610020001_initial.sql) 提供工作区／成员／来源／客户／消息／订阅／事件收据，全部 RLS；RPC 同事务写收据和订阅并处理重复、乱序及回滚。[订阅节奏迁移](../supabase/migrations/202610020002_subscription_cadence.sql) 删除来源的用户可编辑间隔，服务端专用视图按有效且未到期的 Standard／Fast／Realtime 订阅派生 15／5／1 分钟，仅 verified 来源可调度，其他返回 null。迁移没有在远端执行。PGlite 0.5.8 仅在 Node 原检查中实际执行 SQL／RLS，不是应用数据库。配置与远端待验收项见 [INTEGRATIONS.md](INTEGRATIONS.md)。未添加采集服务抽象、收费 UI、通用队列或模型工厂。

## 后续技术候选

TASK7 推荐 Supabase、Trigger.dev、AI SDK／Jev 与受控发现 Agent，TASK9 确定 Demo 优先，TASK10 实现上述本机切片。真实持续监控阶段接通已准备的工作区、存储、鉴权、后台任务和增量订阅；不先建通用队列或多个采集微服务。具体安排见 [MVP_PLAN.md](MVP_PLAN.md)。

微信客户端核验、图片 OCR、视频转写、运营者授权导出和历史存档仍待验证；供应商数量不等于覆盖率。真实全量、时效与商用许可未核实，不作为已运行架构。

## 已废弃架构项

无。最高已分配编号：LAYER3。


## 2026-10-04 当前工作区导航与读取

三个工作区视图由共享布局中的 `WorkspaceViews` 根据 `usePathname` 渲染，视图代码随首次工作区加载。`WorkspaceLink` 对普通内部点击调用 `history.pushState`；页面文件保留可直接访问的入口，布局与 proxy 的访问检查继续执行。读取仍每 5 秒一次，并保留已有预算／采集频率；监控接口用内容 ETag 返回 304，客户端不重复下载、解析与渲染未变数据。变化时保留未改记录引用，消息／收藏订阅独立记录 Context，状态变化不触发其重绘。

侧栏状态订阅与工作区内容分离，拖动只写侧栏 transform 和遮罩 opacity；输入与松手的收尾不额外等待 RAF。展开锁住背景输入与焦点，开关不修改 body overflow 或重设滚动。仅新消息使用短暂位移／透明度动画，初始列表不播放高度动画。参考 [Next.js Native History API](https://nextjs.org/docs/app/getting-started/linking-and-navigating#native-history-api)。
