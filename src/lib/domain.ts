export const PLATFORMS = {
  wechat: "微信公众号",
  channels: "微信视频号",
  xhs: "小红书",
  douyin: "抖音",
} as const;

export type Platform = keyof typeof PLATFORMS;
export type Dataset = "snapshot" | "demo";
export type Kind = "post" | "comment" | "reply";
export const TAGS = {
  purchase: "买房／看房",
  inquiry: "询盘待复核",
  owner: "已购／收租",
  property: "房源／资讯",
  rental: "租房需求",
  other: "一般讨论",
  unclassified: "待分类",
} as const;
export type Tag = keyof typeof TAGS;

export type RecordItem = {
  id: string;
  nativeId: string;
  platform: Platform;
  dataset: Dataset;
  kind: Kind;
  sourceId: string;
  sourceName: string;
  postId: string;
  parentId: string | null;
  authorName: string;
  authorId: string | null;
  text: string;
  postTitle: string;
  url: string | null;
  publishedAt: string | null;
  collectedOn: string;
  mediaPending: boolean;
  imageCount: number;
};

export type Source = {
  id: string;
  name: string;
  platform: Platform;
  stableId: string | null;
  url: string | null;
  mode: "snapshot" | "demo" | "candidate";
  // Legacy local-store fields remain readable; they do not control monitoring cadence.
  interval: 1 | 5 | 15;
  paused: boolean;
  discovery: string | null;
};

export const INITIAL_SOURCES: Source[] = [
  { id: "jianguan", name: "鉴观楼市", platform: "wechat", stableId: "gh_142b55a1382b", url: null, mode: "snapshot", interval: 15, paused: false, discovery: null },
  { id: "demo-xhs", name: "演示 · 香港置业日记", platform: "xhs", stableId: null, url: null, mode: "demo", interval: 5, paused: false, discovery: null },
  { id: "demo-channels", name: "演示 · 港房观察", platform: "channels", stableId: null, url: null, mode: "demo", interval: 5, paused: false, discovery: null },
  { id: "demo-douyin", name: "演示 · 香港看房笔记", platform: "douyin", stableId: null, url: null, mode: "demo", interval: 15, paused: false, discovery: null },
];

type RawReply = { id: string; parent_id: string; nickname: string; content: string; created_at_unix?: number };
type RawComment = { id: string; nickname: string; content: string; created_at_unix?: number; replies: RawReply[] };
export type Snapshot = {
  account: { name: string; username: string };
  collected_on: string;
  posts: { id: string; type: string; title: string; url: string; content_text: string; created_at_unix?: number; images: unknown[]; comments: RawComment[] }[];
};

export function recordKey(platform: Platform, postId: string, kind: Kind, nativeId: string) {
  return `${platform}:${postId}:${kind}:${nativeId}`;
}

export function safeUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

function timestamp(value: number | undefined) {
  if (value === undefined) return null;
  if (!Number.isFinite(value)) throw new Error("样本包含无效时间戳");
  return new Date(value * 1000).toISOString();
}

export function normalizeSnapshot(snapshot: Snapshot): RecordItem[] {
  const records: RecordItem[] = [];
  if (!snapshot.account?.name || !Array.isArray(snapshot.posts)) throw new Error("快照结构无效");
  for (const post of snapshot.posts) {
    if (typeof post.id !== "string" || typeof post.content_text !== "string" || !Array.isArray(post.comments)) throw new Error("帖子标识或原文格式无效");
    const base = {
      platform: "wechat" as const, dataset: "snapshot" as const, sourceId: "jianguan", sourceName: snapshot.account.name,
      postId: post.id, postTitle: post.title, url: safeUrl(post.url), collectedOn: snapshot.collected_on,
    };
    records.push({ ...base, id: recordKey("wechat", post.id, "post", post.id), nativeId: post.id, kind: "post", parentId: null,
      authorName: snapshot.account.name, authorId: snapshot.account.username, text: post.content_text,
      publishedAt: timestamp(post.created_at_unix), mediaPending: post.type === "image", imageCount: post.images?.length ?? 0 });
    for (const comment of post.comments) {
      if (typeof comment.id !== "string" || typeof comment.content !== "string" || !Array.isArray(comment.replies)) throw new Error("留言标识或原文格式无效");
      records.push({ ...base, id: recordKey("wechat", post.id, "comment", comment.id), nativeId: comment.id,
        kind: "comment", parentId: null, authorName: comment.nickname, authorId: null, text: comment.content,
        publishedAt: timestamp(comment.created_at_unix), mediaPending: false, imageCount: 0 });
      for (const reply of comment.replies) {
        if (typeof reply.id !== "string" || reply.parent_id !== comment.id || typeof reply.content !== "string") throw new Error("回复标识或父子关系无效");
        records.push({ ...base, id: recordKey("wechat", post.id, "reply", reply.id), nativeId: reply.id,
          kind: "reply", parentId: reply.parent_id, authorName: reply.nickname, authorId: null, text: reply.content,
          publishedAt: timestamp(reply.created_at_unix), mediaPending: false, imageCount: 0 });
      }
    }
  }
  if (new Set(records.map(r => r.id)).size !== records.length) throw new Error("快照包含重复记录");
  return records;
}

export function classify(record: RecordItem): { tag: Tag; evidence: string } {
  // ponytail: rules demonstrate triage; use a validated model and review for production scoring.
  const text = record.text;
  if (record.mediaPending) return { tag: "unclassified", evidence: "图片正文尚未识别，保留待分类。" };
  if (record.dataset === "snapshot" && record.kind === "post") return { tag: "property", evidence: "公众号房产内容，未据此判断作者的购房意向。" };
  if (/求租|想租|租金|月租|租房/.test(text)) return { tag: "rental", evidence: "原文提及租赁，需与购房需求区分。" };
  if (!/买不起|買不起|不买|不買|没打算|沒有打算/.test(text) && /打算.{0,8}[买買]|想.{0,8}[买買]|计划.{0,8}[买買]|準備.{0,8}[买買]|准备.{0,8}[买買]|想.{0,12}(看房|睇楼|睇樓)|可以.{0,12}(看房|睇楼|睇樓)|想约|想約/.test(text)) {
    return { tag: "purchase", evidence: "原文表达买房或看房需求，仍需人工复核。" };
  }
  if (/我.{0,8}(收租|买了|買咗)|每月收租|刚买|啱買|已买|已買/.test(text)) return { tag: "owner", evidence: "自述已购或收租，不自动认定有再次购房需求。" };
  if (record.kind === "post" && /房源|放盘|放盤|新盘|新盤/.test(text)) return { tag: "property", evidence: "房源或楼盘信息，不直接视为作者购房需求。" };
  if (/请问|請問|想问|想問|多少钱|幾錢|几钱|[?？]/.test(text)) return { tag: "inquiry", evidence: "存在相关询问，但购买意向尚不明确。" };
  return { tag: "other", evidence: "未发现明确购买信号；原文仍完整保留。" };
}

export type Store = { sources: Source[]; favorites: string[]; tags: Record<string, Tag> };
export const DEFAULT_STORE: Store = { sources: INITIAL_SOURCES, favorites: [], tags: {} };

export function parseStore(raw: string | null): { value: Store; error: string | null } {
  if (raw === null) return { value: DEFAULT_STORE, error: null };
  try {
    const parsed = JSON.parse(raw) as Store;
    if (!parsed || !Array.isArray(parsed.sources) || !Array.isArray(parsed.favorites) || !parsed.tags || Array.isArray(parsed.tags) || typeof parsed.tags !== "object") throw new Error();
    if (!parsed.sources.every(s => typeof s.id === "string" && typeof s.name === "string" && Object.hasOwn(PLATFORMS,s.platform) && [1,5,15].includes(s.interval) && typeof s.paused === "boolean" && ["snapshot","demo","candidate"].includes(s.mode) && (s.stableId === null || typeof s.stableId === "string") && (s.url === null || (typeof s.url === "string" && safeUrl(s.url) !== null)) && (s.discovery === null || typeof s.discovery === "string"))) throw new Error();
    if (!parsed.favorites.every(x => typeof x === "string") || !Object.values(parsed.tags).every(x => typeof x === "string" && Object.hasOwn(TAGS,x))) throw new Error();
    return { value: parsed, error: null };
  } catch { return { value: DEFAULT_STORE, error: "本机配置无法读取，原数据已保留。请先备份配置再修复；当前不覆盖它。" }; }
}

export function validateSource(input: { platform: Platform; name: string; url: string; stableId: string }, existing: Source[]): { error: string | null; value: Omit<Source, "id"> | null } {
  const name = input.name.trim();
  const stableId = input.stableId.trim() || null;
  if (!Object.hasOwn(PLATFORMS,input.platform)) return { error: "请选择一个支持的平台。", value: null };
  if (!name || name.length > 100) return { error: "请输入 1–100 字的账号名称。", value: null };
  if (stableId && stableId.length > 128) return { error: "账号 ID 不能超过 128 字。", value: null };
  if (input.url.length > 2048) return { error: "链接过长，请填写公开主页或帖子链接。", value: null };
  const url = safeUrl(input.url.trim());
  if (input.url.trim() && !url) return { error: "请填写有效的 http 或 https 公开链接。", value: null };
  if (stableId && existing.some(s => s.platform === input.platform && s.stableId === stableId)) return { error: "这个平台账号 ID 已在来源列表中。", value: null };
  if (url && existing.some(s => s.platform === input.platform && safeUrl(s.url) === url)) return { error: "这个链接已经保存。", value: null };
  return { error: null, value: { name, platform: input.platform, stableId, url, mode: "candidate", interval: 15, paused: false, discovery: null } };
}

export function appendUnique(records: RecordItem[], additions: RecordItem[]) {
  const ids = new Set(records.map(r => r.id));
  return [...records, ...additions.filter(r => { if (ids.has(r.id)) return false; ids.add(r.id); return true; })];
}

export function effectiveTag(record: RecordItem, tags: Store["tags"]) { return tags[record.id] ?? classify(record).tag; }

export type IntentScore = { score: number | null; reasons: string[] };
export type CustomerIntent = IntentScore & { records: RecordItem[]; identified: boolean; latest: RecordItem; tag: Tag };
const INTENT_SIGNALS: [RegExp, number, string][] = [
  [/预算.{0,12}\d|預算.{0,12}\d|\d[\d.,，]*\s*(万|萬)\s*(港币|港幣)?/i,15,"具体资金或预算"],
  [/周[末一二三四五六日天]|星期|下个月|下個月|本月|月底|明天|这周|這周|下周|下週/,15,"明确时间安排"],
  [/将军澳|將軍澳|启德|啟德|红磡|紅磡|港岛|港島|新界|薄扶林|[一二三四两兩\d]+房|户型|戶型|尺|楼龄|樓齡/,10,"具体地区或户型条件"],
];

export function messageIntent(record: RecordItem): IntentScore {
  // ponytail: uncalibrated rules rank review priority; replace with a validated model when labeled data exists.
  const tag = classify(record).tag;
  if (tag === "unclassified") return { score: null, reasons: ["图片正文尚未识别，无法评分。"] };
  const base = { purchase: 55, inquiry: 25, owner: 15, rental: 5, property: 0, other: 0 }[tag];
  const reasons = [classify(record).evidence + ` 基础分 ${base}。`];
  if (!["purchase","inquiry"].includes(tag)) return { score: base, reasons };
  let score = base;
  for (const [pattern, points, reason] of INTENT_SIGNALS) if (pattern.test(record.text)) { score += points; reasons.push(`${reason} +${points}。`); }
  if (/买不起|買不起|不买|不買|没打算|沒有打算/.test(record.text)) {
    score = Math.min(score,20); reasons.push("包含购房否定或能力限制，最多 20 分；仍保留询问。")
  }
  return { score: Math.min(score,tag === "purchase" ? 95 : 65), reasons };
}

export function customerKey(record: RecordItem) {
  // Unknown identity stays a separate candidate even when two nicknames match.
  return JSON.stringify([record.dataset,record.platform,record.authorId ? "user" : "record",record.authorId || record.id]);
}

export function latestFirst(records: RecordItem[]) {
  // Missing timestamps remain unknown; arrival order resolves equal timestamps without inventing dates.
  return [...records].reverse().sort((a,b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
}

export function filterMessages(records: RecordItem[], store: Store, options: { platform: string; from: string; to: string; order: "asc" | "desc"; saved: boolean }) {
  const filtered = records.filter(r => {
    if (!["purchase","inquiry"].includes(effectiveTag(r,store.tags))) return false;
    if (options.platform !== "all" && r.platform !== options.platform) return false;
    if (options.saved && !store.favorites.includes(r.id)) return false;
    const day = r.publishedAt ? new Date(new Date(r.publishedAt).getTime()+8*60*60*1000).toISOString().slice(0,10) : null;
    if ((options.from || options.to) && !day) return false;
    return (!options.from || day! >= options.from) && (!options.to || day! <= options.to);
  });
  if (options.order === "desc") return latestFirst(filtered);
  return filtered.sort((a,b) => !a.publishedAt ? (b.publishedAt ? 1 : 0) : !b.publishedAt ? -1 : a.publishedAt.localeCompare(b.publishedAt));
}

export function customerIntents(records: RecordItem[]): Map<string,CustomerIntent> {
  const groups = new Map<string,CustomerIntent>();
  const seen = new Set<string>();
  for (const record of latestFirst(records)) {
    if (seen.has(record.id)) continue;
    seen.add(record.id);
    const key = customerKey(record);
    const message = messageIntent(record);
    const existing = groups.get(key);
    if (existing) {
      existing.records.push(record);
      if (message.score !== null && (existing.score === null || message.score > existing.score)) { existing.score = message.score; existing.reasons = message.reasons; existing.tag = classify(record).tag; }
    } else groups.set(key,{ ...message, records: [record], identified: !!record.authorId, latest: record, tag: classify(record).tag });
  }
  for (const customer of groups.values()) {
    if (!customer.identified || customer.records.length < 2) continue;
    if (["purchase","inquiry"].includes(customer.tag)) {
      const base = customer.tag === "purchase" ? 55 : 25;
      let combined = base;
      const reasons = [`统一分析 ${customer.records.length} 条同身份发言，${TAGS[customer.tag]}基础分 ${base}。`];
      for (const [pattern,points,reason] of INTENT_SIGNALS) {
        const evidence = customer.records.find(r => !["rental","property","owner","unclassified"].includes(classify(r).tag) && !/买不起|買不起|不买|不買|没打算|沒有打算|暂缓买|暫緩買|不看房|不睇樓|不睇楼/.test(r.text) && pattern.test(r.text));
        if (evidence) { combined += points;reasons.push(`${reason} +${points}；依据记录 ${evidence.nativeId}。`); }
      }
      customer.score = Math.max(customer.score ?? 0,Math.min(combined,customer.tag === "purchase" ? 95 : 65));
      customer.reasons = reasons;
    }
    if (/买不起|買不起|不买|不買|没打算|沒有打算|暂缓买|暫緩買|不看房|不睇樓|不睇楼/.test(customer.latest.text)) {
      customer.score = Math.min(customer.score ?? 0,20);
      customer.reasons.push("最新发言明确暂缓或否定购买／看房，客户分降至最多 20；历史证据保留。")
    }
  }
  return groups;
}

export function intentLevel(score: number | null) { return score === null ? "待评分" : score >= 70 ? "高意向" : score >= 40 ? "中意向" : "低意向"; }

export function csvCell(value: string, identifier = false) {
  // Numeric IDs stay text when opened in spreadsheet software; formula-like text cannot execute.
  const safe = /^\s*[=+\-@\t\r]/.test(value) || (identifier && /^\d{15,}$/.test(value)) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function recordsCsv(records: RecordItem[], tags: Store["tags"], allRecords = records) {
  const customers = customerIntents(allRecords);
  const header = ["平台", "数据类型", "记录类型", "账号来源", "昵称", "用户ID", "帖子ID", "记录ID", "父评论ID", "原文", "客户类别", "分类方式", "来源链接", "发布时间", "取得日期", "消息意向分", "客户意向分", "客户身份状态", "客户已取得发言数", "消息评分依据", "评分方式"];
  return "\uFEFF" + [header.map(v => csvCell(v)).join(","), ...records.map(r => [
    PLATFORMS[r.platform], r.dataset === "snapshot" ? "真实历史样本" : "演示数据", r.kind, r.sourceName,
    r.authorName, r.authorId ?? "", r.postId, r.nativeId, r.parentId ?? "", r.text, TAGS[effectiveTag(r,tags)],
    tags[r.id] ? "人工标签" : "规则初筛", r.url ?? "", r.publishedAt ?? "", r.collectedOn,
    String(messageIntent(r).score ?? ""), String(customers.get(customerKey(r))!.score ?? ""),
    r.authorId ? "平台用户 ID 已取得" : "身份待核验，仅本条候选", String(customers.get(customerKey(r))!.records.length), messageIntent(r).reasons.join(" "), "规则评分 v2，客户统一分析，非成交概率",
  ].map((v,i) => csvCell(v, [5,6,7,8].includes(i))).join(","))].join("\r\n");
}
