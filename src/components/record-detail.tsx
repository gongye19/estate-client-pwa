"use client";

import { PlatformMark, AnalysisDetail } from "./signal-labels";

import Link from "next/link";
import { ExternalLink, Star } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { TAGS, classify, effectiveTag, intentLevel, messageIntent, safeUrl, type CustomerIntent, type RecordItem, type Store, type Tag } from "@/lib/domain";

export function formatTime(time: string | null) {
  if (!time) return "时间未提供";
  return new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Hong_Kong", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(time));
}

export function RecordDetail({ record, customer, records, store, onClose, onTag, onFavorite }: {
  record: RecordItem | null; customer: CustomerIntent | null; records: RecordItem[]; store: Store; onClose: () => void;
  onTag: (id: string, tag: Tag | "auto") => void; onFavorite: (id: string) => void;
}) {
  const parent = record?.parentId ? records.find(r => r.postId === record.postId && r.platform === record.platform && r.nativeId === record.parentId && r.kind === "comment") : null;
  const replies = record?.kind === "comment" ? records.filter(r => r.postId === record.postId && r.platform === record.platform && r.parentId === record.nativeId) : [];
  const original = record ? records.find(r => r.platform === record.platform && r.postId === record.postId && r.kind === "post") : null;
  const url = safeUrl(record?.url ?? null);
  const intention = record ? messageIntent(record) : null;
  return (
    <Sheet open={record !== null} onOpenChange={open => { if (!open) onClose(); }}>
      <SheetContent className="detail-sheet" aria-describedby="record-description">
        <SheetHeader>
          <SheetTitle>消息详情</SheetTitle>
          <SheetDescription id="record-description" className="sr-only">完整原文、上下文与意向依据。</SheetDescription>
        </SheetHeader>
        {record && <div className="detail-body">
          <div className="detail-author"><div><strong>{record.authorName || "昵称未提供"}</strong><div className="detail-platforms"><PlatformMark platform={record.platform} /><span>{record.sourceName}</span></div></div><Badge variant="outline">{record.dataset === "snapshot" ? "真实历史样本" : "演示数据"}</Badge></div>
          <section className="detail-section" aria-label="完整发言"><h3>{record.kind === "post" ? "帖子正文" : record.kind === "reply" ? "回复原文" : "留言原文"}</h3><p className="original-text">{record.text}</p></section>
          <AnalysisDetail records={[record]} />
          {intention && <details className="detail-disclosure"><summary>消息意向 <span className="message-score">{intention.score===null ? "待评分" : `${intention.score} / 100`} · {intentLevel(intention.score)}</span></summary><ul className="customer-reasons">{intention.reasons.map(reason=><li key={reason}>{reason}</li>)}</ul><p className="detail-hint">规则评分，非成交概率；人工类别不改写原文规则分。</p></details>}
          {parent && <section className="context-section"><h3>父评论 · {parent.authorName}</h3><p className="original-text">{parent.text}</p></section>}
          {!!replies.length && <section className="detail-section"><h3>已导入回复 · {replies.length} 条</h3><ol className="reply-list">{replies.map(r => <li key={r.id}><strong>{r.authorName}</strong><p className="original-text">{r.text}</p><span>{formatTime(r.publishedAt)}</span></li>)}</ol></section>}
          <section className="detail-section"><div className="flex items-center justify-between gap-3"><h3>客户类别</h3><Badge variant="secondary">{store.tags[record.id] ? "人工标签" : "规则初筛"}</Badge></div><Field><FieldLabel htmlFor="detail-tag" className="sr-only">客户类别</FieldLabel><NativeSelect id="detail-tag" value={store.tags[record.id] ?? "auto"} onChange={e => onTag(record.id,e.target.value as Tag | "auto")}><NativeSelectOption value="auto">规则初筛：{TAGS[classify(record).tag]}</NativeSelectOption>{Object.entries(TAGS).map(([key,label]) => <NativeSelectOption key={key} value={key}>{label}</NativeSelectOption>)}</NativeSelect></Field><details className="detail-disclosure compact"><summary>分类依据</summary><p className="detail-hint">{classify(record).evidence}</p><p className="detail-hint">当前类别：{TAGS[effectiveTag(record,store.tags)]}</p></details></section>
          {original && original.id !== record.id && <details className="post-context"><summary>原帖：{record.postTitle}</summary><p className="original-text">{original.text}</p></details>}
          <details className="detail-disclosure"><summary>记录信息</summary><dl className="record-metadata">
            <div><dt>原帖标题</dt><dd>{record.postTitle}</dd></div>
            <div><dt>发布时间</dt><dd>{formatTime(record.publishedAt)}（香港时间）</dd></div>
            <div><dt>取得日期</dt><dd>{record.collectedOn}</dd></div>
            <div><dt>记录 ID</dt><dd>{record.nativeId}</dd></div>
            <div><dt>用户 ID</dt><dd>{record.authorId ?? "未取得；不会按昵称合并用户"}</dd></div>
            {record.parentId && <div><dt>父评论 ID</dt><dd>{record.parentId}</dd></div>}
          </dl>
          {record.dataset === "snapshot" && <p className="detail-hint">接口快照，历史覆盖及全部留言尚未独立核验。{record.imageCount > 0 ? `原帖有 ${record.imageCount} 张图片，未下载或识别。` : ""}</p>}</details>
          {customer && <Link className="source-link" href="/customers" onClick={onClose}>查看客户看板</Link>}
          <div className="detail-actions"><Button variant={store.favorites.includes(record.id) ? "secondary" : "outline"} onClick={() => onFavorite(record.id)}><Star data-icon="inline-start" />{store.favorites.includes(record.id) ? "取消收藏" : "收藏记录"}</Button>{url ? <Button asChild><a href={url} target="_blank" rel="noopener noreferrer">打开原帖<ExternalLink data-icon="inline-end" /></a></Button> : <span className="detail-hint">演示记录没有真实来源链接</span>}</div>
        </div>}
      </SheetContent>
    </Sheet>
  );
}
