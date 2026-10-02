---
name: 港房线索
description: Clean 风格的白色工作区、浅灰侧栏与紧凑原文列表
colors:
  background: "#f6f8f7"
  surface: "#ffffff"
  foreground: "#182430"
  primary: "#166a52"
  secondary: "#edf3f0"
  secondary-foreground: "#185c49"
  muted: "#f5f7fa"
  muted-foreground: "#586775"
  destructive: "#b53232"
  border: "#dee5ea"
  input: "#cbd5dd"
  sidebar-accent: "#e4eee8"
  intent-medium: "#fff3da"
  intent-medium-foreground: "#805116"
  confidence-teal: "#157b77"
  confidence-blue: "#4269b5"
  confidence-amber: "#a46712"
  confidence-slate: "#64748b"
  platform-rose: "#b52b49"
  platform-rose-soft: "#fff0f2"
  platform-ink-soft: "#edf0f5"
typography:
  headline:
    fontFamily: "PingFang SC, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "32px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-.04em"
  headline-mobile:
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-.04em"
  title:
    fontSize: "18px"
    fontWeight: 600
  section:
    fontSize: "14px"
    fontWeight: 600
  body:
    fontFamily: "PingFang SC, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.6
  chip:
    fontSize: ".75rem"
    fontWeight: 500
    lineHeight: "1rem"
  navigation:
    fontSize: ".875rem"
    fontWeight: 600
    lineHeight: "1.25rem"
  workspace:
    fontSize: "16px"
    fontWeight: 600
    letterSpacing: "-.02em"
  record-author:
    fontSize: "15px"
    fontWeight: 600
  detail-author:
    fontSize: "16px"
    fontWeight: 600
rounded:
  md: "9.6px"
  lg: "12px"
  xl: "16.8px"
  4xl: "31.2px"
  navigation: "10px"
  confidence: "4px"
  confidence-legend: "2px"
spacing:
  "4": "4px"
  "6": "6px"
  "8": "8px"
  "12": "12px"
  "16": "16px"
  "20": "20px"
  "24": "24px"
  "28": "28px"
  "32": "32px"
  "40": "40px"
  "48": "48px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "4px 10px"
    height: "36px"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "4px 10px"
    height: "36px"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.secondary-foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "4px 10px"
    height: "36px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "4px"
    height: "36px"
    width: "28px"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "4px 10px"
    height: "32px"
  native-select:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "4px 32px 4px 10px"
    height: "32px"
  navigation-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    typography: "{typography.navigation}"
    rounded: "{rounded.navigation}"
    padding: "8px 14px"
    height: "44px"
  badge-outline:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    typography: "{typography.chip}"
    rounded: "{rounded.4xl}"
    padding: "2px 8px"
    height: "20px"
  context-card:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "16px"
  signal-item:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "0"
    padding: "16px 0"
  customer-name:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    typography: "{typography.section}"
    padding: "4px 8px"
    height: "36px"
  native-date:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "6px"
    height: "36px"
  account-result:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "12px"
  account-result-selected:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "12px"
  signal-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "0"
    padding: "0"
  platform-filter:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "8px"
    padding: "8px 12px"
    height: "40px"
  confidence-certain:
    backgroundColor: "{colors.primary}"
    rounded: "{rounded.confidence}"
    width: "14px"
    height: "14px"
  confidence-strong:
    backgroundColor: "{colors.confidence-teal}"
    rounded: "{rounded.confidence}"
    width: "14px"
    height: "14px"
  confidence-likely:
    backgroundColor: "{colors.confidence-blue}"
    rounded: "{rounded.confidence}"
    width: "14px"
    height: "14px"
  confidence-uncertain:
    backgroundColor: "{colors.confidence-amber}"
    rounded: "{rounded.confidence}"
    width: "14px"
    height: "14px"
  confidence-weak:
    backgroundColor: "{colors.confidence-slate}"
    rounded: "{rounded.confidence}"
    width: "14px"
    height: "14px"
  confidence-pending:
    backgroundColor: "transparent"
    rounded: "{rounded.confidence}"
    width: "14px"
    height: "14px"
  analysis-detail:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "16px"
---

# Design System: 港房线索

## Overview

**Creative North Star: "原文工作台"**

模式为 Operate。TASK17 使用 [Awesome Design Skills / Clean](https://github.com/bergside/awesome-design-skills/blob/main/skills/clean/SKILL.md)：白色工作区、浅灰侧栏、分段平台筛选与原文分隔列表。以用户名和发言为中心，用更强的导航选中状态和对齐帮助扫读。保留本项目绿色及中文系统字体，适配既有身份和中文可读性；不机械替换为示例蓝色或外部字体。

平台入口与 Jev 置信颜色在既有工作台中提供稳定的扫读线索；信息层级仍由昵称、来源、时间及原文建立。记录依据为全局 CSS、三个页面、详情与已使用的 shadcn 原语；真实历史样本、演示数据和待接入状态保持可辨认。

**Key Characteristics:**
- 原文、昵称与来源优先。
- 白色工作区与细分隔线承载紧凑记录。
- 固定四平台入口，图标与文字共同识别来源。
- 五档置信色可扫读，准确判断与原文可展开。

## Colors

前言中的 token 值为规范；保留源 CSS 的十六进制格式。绿色操作、平台色和置信色各自承担明确角色。

### Primary

`primary` 是主要操作、可打开的原帖链接及键盘焦点色，也用于最高置信档。`secondary` 与 `secondary-foreground` 表达收藏、辅助状态及回放记录；当前导航使用 `primary` 底与 `surface` 字，`sidebar-accent` 保留导航悬停。

### Secondary

`confidence-teal`、`confidence-blue`、`confidence-amber` 与 `confidence-slate` 分别承载其余四档正向购房判断的置信颜色。灰色也表达未识别购房意向，不能仅凭色块区分两者；Tooltip 与详情给出判断和准确值。

平台短标签保持 Lucide 图标与可读文字：公众号为 MessageCircle 与浅绿；视频号为 Video 与 `intent-medium` 浅橙底、`intent-medium-foreground` 深橙字；小红书为 BookOpen 与 `platform-rose-soft` 浅玫瑰底、`platform-rose` 字；抖音为 Music2 与 `platform-ink-soft` 淡墨底、正文墨色。平台色不表示分析结果。

### Neutral

`background` 是浅绿灰侧栏，也用于 outline 按钮、日期字段与筛选弹层；`surface` 对应源 CSS 的白色工作区、顶栏、card、popover 与主要按钮文字。`foreground` 用于原文与标题；`muted-foreground` 用于来源、时间、姓名首字标识及边界说明；摘要改为 `foreground`，提高正文对比。`muted` 用于父评论、分析摘要与悬停，`muted` 也用于页面结果计数及分段筛选底色。`border` 组织列表分隔，`input` 是字段轮廓。

`destructive` 只用于保存／输入错误，并配合文字及图标。源 CSS 声明的 `platform-blue-soft` 当前无渲染引用，不作为本系统的使用色。

**The Jev 置信标记 Rule.** 仅对 `choice=purchase` 按 confidence 上色：≥90% 绿、≥75% 且 <90% 青绿、≥60% 且 <75% 蓝、≥40% 且 <60% 橙、<40% 灰。`choice=no_purchase` 无论 confidence 多高均为实心灰；无匹配分析为空心灰色虚线方块。消息与客户标记为 14px 方块、4px 圆角，图例为 8px 方块、2px 圆角。标记保持可聚焦、读屏名称与悬停／键盘 Tooltip；准确值与模型信息另在详情展示。confidence 表示判断确定性，不表示意向强弱、规则分或成交概率。

## Typography

中文与英文共同使用前言的系统 sans 栈，无外部字体或展示字体。没有 Display 字级。

| 层级 | 实际用途 |
| --- | --- |
| headline / headline-mobile | 三个页面标题；手机降低一级字号。 |
| title / section | 对话框／侧栏标题及详情小节；发现栏标题为 16px。 |
| body / label | 原文与操作正文／来源、时间及说明。 |
| chip / navigation | 标签／当前侧栏链接；普通链接字重 400，当前项 600。 |
| workspace / record-author / detail-author | 工作区名／消息列表昵称／详情昵称。 |

字号与字重按 CSS 级联记录：按钮、输入与原生选择框继承所在容器字体，页内默认正文为 body。消息列表昵称桌面为 15px、手机为 14px；客户姓名为继承正文的 14px、600。平台筛选按钮为 13px，手机内的平台文字为 12px。列表摘要行高为 1.7，详情原文为 1.8；计数与时间使用等宽数字。

## Layout

侧栏桌面宽 14rem，收起为 3rem；手机改为 18rem 抽屉，点选链接后关闭。浅灰侧栏中的三项导航高 44px，绿色选中项配白字和 `aria-current=page`。顶部 32px Building2 图标是现有 Lucide 图标，表示置业工作区。顶栏最小高 60px、桌面内边距 8px 40px；白色主区内边距 40px 40px 48px，手机为 24px 16px 32px。

三个页面继续复用 shadcn Item。外层列表无独立圆角面板，只有顶线与记录分隔线；桌面行留白 16px 0、内部间距 4px，手机行留白 18px 0。姓名首字标识为 40px 方形、12px 圆角、中性浅灰底；只作扫读提示，标记 `aria-hidden`，不是平台头像或身份归并依据。手机隐藏该装饰，保留完整用户名。姓名、平台和数据标签在左，置信方块与时间在右，原文摘要在下方；最大行长 72ch、两行，详情保留全文。

≤767px 保留单一列表布局：昵称独占一行，平台与数据标签随后，右侧置信方块与时间纵排。消息和客户始终提供“全部”与四平台按钮，浅灰分段容器内选中项为白底边界。桌面按钮最小高 40px，手机 44px，窄屏允许换行；页面标题不收缩，空间不足时操作区换到下一行。客户搜索与置信筛选桌面高 40px、手机 44px。消息没有搜索框；日期／排序／收藏在原生 details 弹层内，桌面宽 320px，手机不超过视口宽 − 32px。置信图例常显。
来源池使用同样的浅灰分段平台切换，选中项白底，手机为两列；来源行显示账号名与状态，手机仍横排。发现栏常显，桌面与来源池间距 40px、手机 32px，沿用原文分隔线列表与上一页／下一页按钮，每页 20 条；发现行上下留白为 12px。

详情右侧栏宽为 min(640px, 100vw)，独立纵向滚动；手机铺满可用宽度。正文桌面左右留白 24px，手机 20px。添加账号表单在视口居中：默认两侧共留 2rem，≥640px 最大宽 24rem，最大高为 100dvh − 32px，内容可滚动。手机按钮、切换项、输入、选择框及消息筛选入口最小高 44px，图标按钮最小宽 44px；详情 summary 也为最小高 44px。详情底部兼顾安全区。

## Elevation & Depth

浅灰侧栏、白色工作区与浅色分析／上下文容器通过色层和细边界建立层级，列表默认无阴影。筛选弹层使用柔和浮层阴影，详情侧栏使用已有 shadow-lg；添加账号与演示说明对话框使用正文色 10% 的 1px 轮廓。遮罩为黑色 10%，支持时增加 4px 背景模糊；完整阴影值记录在 sidecar。

控件状态过渡沿用 150ms，遮罩／对话框 100ms，侧栏 200ms；新增回放只改变数据与背景标记。系统 reduced-motion 启用时关闭动画、过渡和滚动动效。

## Shapes

基础半径为 .75rem；前言中的半径是源公式在默认 16px 根字号下的实际值。输入、普通按钮与上下文容器用 lg，导航使用独立的 10px 半径；分段筛选容器为 12px、内部按钮为 8px，小图标按钮用 md，对话框用 xl，标签用 4xl。列表内记录为平直分隔行；置信标记使用小圆角方块。边框为单像素，不能用装饰性阴影替代可读分隔。

## Components

### Buttons

主要按钮为强调绿底与白字；outline 用画布底与细边界；secondary 表达已收藏；ghost 用于收藏、重播与关闭。桌面普通按钮最小高 36px，手机 44px，上下留白 4px。无图标按钮左右留白 10px，存在首／末图标时对应一侧收为 8px，图标按钮四周留白 4px。主按钮悬停为现有颜色的 80% 透明度；outline／ghost 悬停为浅灰，secondary 沿用源 CSS 的混色。焦点保留 2px 外轮廓、3px 偏移及原语焦点环；禁用态降低透明度并停止交互。

### Chips

紧凑 pill 标签用于详情数据范围、人工／规则来源及账号状态，沿用 outline 或 secondary。列表的数据标记使用 4px 半径的小边框文字；平台短标签带 13px Lucide 图标、2px 6px 内边距与 6px 半径。分段筛选中的平台文字只保留图标与颜色，避免重复背景。平台名始终可读；置信方块不增加常驻数字，准确含义由 Tooltip、读屏及详情给出。未知身份保留文字。

### Cards / Containers

工作台以白色工作区上的 Item 分隔线列表为主。浅灰父评论与 AnalysisDetail 使用 lg 半径与 16px 内边距，无独立阴影；发现栏常显。账号匹配项使用 lg 半径、12px 内边距与细边界；选中时为 secondary 浅绿底、primary 轮廓和勾选图标，未选中为空心选择环。

### Inputs / Fields

输入及原生选择框为透明底、input 轮廓、lg 半径；添加账号字段桌面高 32px，客户筛选字段为 40px。焦点变绿并保留焦点环，输入错误显示正文错误提示。消息日期采用原生 date 字段与日历，画布底、6px 内边距，桌面最小高 36px、手机 44px；标签明确为香港时间，日期起止相互约束，反向范围显示文字错误。

添加账号对话框采用上下排列的平台与账号名称／ID 字段，间距 20px；查询框与查找按钮同排，匹配结果区最大高 300px，可滚动。先查找、选中结果再确认保存；结果显示账号名、平台与稳定 ID。已添加结果禁用，未选中时确认按钮禁用；重复稳定 ID 显示错误。日期目录及空结果说明沿用真实边界文案，末行显示取消／确认保存。

### Navigation

提供消息看板（`/leads`）、客户看板（`/customers`）与监控账号（`/sources`）三项。浅灰侧栏中的当前项使用绿色底、白色文字与 600 字重，其他项使用次要文字色；悬停使用 sidebar-accent。桌面可收成图标并出现文字提示，手机从顶栏入口打开抽屉。跳到主内容链接只在键盘聚焦时出现。

### Platform Filters

消息与客户共用“全部／公众号／视频号／小红书／抖音”五个固定入口，以 `aria-pressed` 表达选中。容器为浅灰底；未选中为透明底，悬停为白底；选中统一白底、字段轮廓与 600 字重。平台自身图标及文字仍保留对应平台色，选中状态不改变置信色。Lucide 图标、平台文字与选中状态一起保留；没有该平台记录时仍可选择并显示空结果。

### Jev Confidence / AnalysisDetail

消息标记分析当前消息；客户标记分析该身份全部已取得发言。IntentMark 是带键盘焦点与 `role=img` 读屏名称的色块，Tooltip 显示购房判断、准确 confidence 及非成交概率说明。ConfidenceLegend 常显五档色块和区间；其说明按钮可悬停或聚焦，解释灰色实心与空心的含义。

AnalysisDetail 在消息与客户详情中显示相同标记、准确 confidence、判断、模型名称与结果保存日期。当前本机缓存为 2026-10-02 的真实 Jev 实测结果，匹配 14 种记录 ID／类型／原文组合；新增或变更发言造成签名不匹配时显示“Jev 分析待更新”。应用尚无自动在线模型推理，不能沿用旧组合分析或用规则分替代 confidence。规则意向分和依据另在详情保留。

### Records / Detail

点消息摘要打开完整发言、父评论／回复与人工标签；消息规则分数依据、分类依据、原帖标题及原生 ID 通过原生 details 展开。客户姓名和摘要均打开同一客户档案，帖子与评论区展示已取得的同平台、同稳定 ID 发言，保留完整原文、来源与数字分数。缺失 ID 保持未知，不按昵称合并。来源账号名称打开账号信息 Sheet；列表和账号 Sheet 不提供手动间隔、暂停／恢复或帖子／留言计数。全局「演示环境」入口打开一处数据说明对话框。

收藏与人工标签反馈以可读状态提示显示。消息筛选弹层仅保留香港日期起止、时间升降及只看收藏，关闭时内容不显示，已启用筛选用小绿点提示；平台选择保持在外，无结果可清除筛选。账号查找使用带日期的已核验目录，匹配为空只说明目录未收录，不代表平台账号不存在；保存反馈保留「真实监控待接入」。发现栏从共享记录展示未监控的相关来源，显示发现路径／日期与查找入口；回放中的新个人发帖可更新该栏。实时平台查找与每日采集尚未接入，不显示已成功运行。

新增演示按用户点击开始，每 4 秒追加一条虚构记录，可暂停和重播；追加时保留当前详情。

## Do's and Don'ts

### Do:

- **Do** 采用白色工作区、浅灰侧栏与紧凑原文列表，遵循 Clean 的层级和一致性。
- **Do** 保留真实历史样本、演示数据与待接入状态的文字标记。
- **Do** 保留固定四平台入口、置信图例、键盘焦点与准确分析详情。

### Don't:

- **Don't** 添加大幅欢迎区、虚构统计、装饰图表或未确立的品牌资产。
- **Don't** 将本机保存、虚构回放或日期缓存展示成真实监控或自动在线推理成功。
- **Don't** 用昵称合并未知用户，或把 confidence 当规则分、意向强弱或成交概率。


## TASK17 QA checklist

- 桌面及 390px／320px 手机宽度无横向溢出；四平台入口常显，选中状态可读。
- 用户名、原文、模型颜色及数据范围仍可读；详情保留原文及历史，不能把首字标识当作真实头像。
- 手机控件及详情展开入口至少 44px；保留键盘焦点、原生表单、读屏名称和 reduced-motion。
- 查找无结果不能保存；消息日期／排序／收藏、客户历史、侧栏收起继续可用。类型／lint／既有测试／生产构建通过，截图与 DOM 确认单独保存。
