# 港房线索 · 本机 Demo

已实现消息看板、客户看板、监控账号三个页面。Demo 只监听本机回环地址，不需要 API 密钥；Supabase／Stripe 测试接入准备见 [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md)。

GitHub 私有仓库：[gongye19/estate-client](https://github.com/gongye19/estate-client)，默认分支 `main`。

## 启动

```bash
git clone https://github.com/gongye19/estate-client.git
cd estate-client
bun install --frozen-lockfile
bun run dev
```

打开 http://127.0.0.1:3000/leads 。依赖已安装时，只需最后一条命令。生产展示：`bun run build` 后运行 `bun run start`。使用 Bun 1.3.12；测试需要支持 TypeScript 类型擦除的 Node.js（本次 Node 25.9.0）。

## 2 分钟展示

1. 在消息看板查看用户名、平台、类别、消息分和发言摘要；点发言展开全文，可改类别或收藏。
2. 展开“筛选”，设置香港日期范围、时间顺序，或勾选只看收藏；消息搜索及其余高级筛选已移除。37 条真实原始记录仍完整保留在不可变快照及数据检查。
3. 点击“演示新增”，12 秒后切到客户看板：林的两条发言归为同一客户；颜色标记显示 Jev 判断置信度，点发言查看完整历史及折叠的意向依据。
4. 在监控账号页切换四个平台池；添加账号先查找已核验目录，选择匹配身份后确认保存。下方发现栏常显，每页20条。点击客户姓名查看帖子和评论历史。
5. 点击右上角下载图标导出 CSV，在浏览器下载中查看。右上角“演示环境”集中说明数据边界；列表不重复展示说明。

## 数据边界

真实内容来自既有接口快照；全部 37 条都已导入，不代表已经验证平台全部历史或评论。另有 11 条明确标记的演示样本及 3 条新增回放。公众号图片正文尚未识别。评论用户稳定 ID 未取得，不按昵称合并。

类别仍由规则初筛与人工选择；颜色使用14组实际 Jev 判断的本机缓存，不是自动在线分析。评分为 0–100 的规则复核优先级：70 起高意向、40 起中意向；不是成交概率。客户统一分析同平台稳定 ID 下各条发言的互补预算、时间与地区线索；最新明确否定或暂缓降低客户分，未知身份按单条候选保留。颜色与分数独立：confidence 表示判断确定性，非意向强度或成交概率。90／75／60／40% 为五档颜色分界；未识别购房意向为灰色，待分析为空心。具体计分及限制见 [docs/PRODUCT.md](docs/PRODUCT.md) 第 2.3 节；人工类别不自动改写规则分。

账号保存在本机，前端已移除间隔和暂停；后台 SQL 视图按有效订阅决定检查节奏，尚未执行远端迁移；真实采集、实时推送、登录、多工作区、订阅计费未接入。收藏和配置保存在当前浏览器的 `estate-client-demo-v1`，不会同步到其他设备；换浏览器或清空站点存储会失去这些配置。回放跨看板导航保持，刷新页面重置；第三条演示帖子同时产生未监控的账号发现。账号搜索只查2026-10-02已核验的22个身份，真实平台搜索和每日发现任务未接入。CSV 共 21 列，包含两种分数、评分依据及身份归组范围；筛选不会改变客户的已取得证据范围。

CSV 生成与安全检查已通过；内置浏览器的下载落盘事件尚未确认。已核验的真实样本导出备份保存在本机 `.ui-quality-gate/real-snapshot.csv`，生成的截图及检查报告不上传 GitHub。

## 检查与项目记录

```bash
bun run lint
bun run check
bun run test
bun run build
```

数据／安全检查在 [tests/demo.test.ts](tests/demo.test.ts)。需求与进度见 [docs/GOAL.md](docs/GOAL.md)、[docs/PROGRESS.md](docs/PROGRESS.md)；后续真实监控安排见 [docs/MVP_PLAN.md](docs/MVP_PLAN.md)。界面规则见 [DESIGN.md](DESIGN.md)。
