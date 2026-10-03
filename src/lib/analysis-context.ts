import { customerKey, type RecordItem } from "./domain.ts";

// Both the UI and a future model call consume this exact evidence envelope.
// Context authors are deliberately separate from the person being evaluated.
export function judgmentContext(targets: RecordItem[], allRecords: RecordItem[]) {
  if (!targets.length) throw new Error("判断至少需要一条本人发言");
  const subject = customerKey(targets[0]);
  if (targets.some(r => customerKey(r) !== subject)) throw new Error("不能混合不同身份的发言");
  // ponytail: scan small demo datasets; index threads before processing full platform histories.
  const unique = [...new Map(targets.map(r => [r.id, r])).values()];
  const messages = unique.sort((a,b) => (a.publishedAt ?? "").localeCompare(b.publishedAt ?? "") || a.id.localeCompare(b.id)).map(message => {
    const thread = allRecords.filter(r => r.dataset === message.dataset && r.platform === message.platform && r.sourceId === message.sourceId && r.postId === message.postId);
    const post = message.kind === "post" ? message : thread.find(r => r.kind === "post") ?? null;
    const parent = message.parentId ? thread.find(r => r.kind !== "post" && r.nativeId === message.parentId) ?? null : null;
    const missing: string[] = [];
    if (!post?.text.trim()) missing.push("原帖正文缺失");
    if (post?.mediaPending) missing.push("原帖图片正文待识别");
    if (message.parentId && !parent) missing.push("父评论缺失");
    if (parent?.mediaPending) missing.push("父评论媒体待识别");
    if (!message.text.trim() || message.mediaPending) missing.push("本人发言正文不完整");
    return { message, post, parent, missing };
  });
  return { version: "post-context-v1", subject, messages, complete: messages.every(m => !m.missing.length) };
}

export function judgmentSignature(targets: RecordItem[], allRecords: RecordItem[]) {
  // Includes post/parent text and identity: editing any evidence invalidates the result.
  return JSON.stringify(judgmentContext(targets, allRecords));
}
