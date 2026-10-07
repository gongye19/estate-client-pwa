"use client";

import { ExternalLink } from "lucide-react";
import { safeUrl, type RecordItem } from "@/lib/domain";
import {CopyValue} from "./copy-value";

const timeFormatter = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Hong_Kong", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });

export function formatTime(time: string | null) {
  if (!time) return "时间未提供";
  return timeFormatter.format(new Date(time));
}

export function RecordDetail({ record }: { record: RecordItem }) {
  const url = safeUrl(record.url);
  const userId = record.authorHandle || record.authorId;
  return <div className="message-details"><dl className="message-source-info" aria-label={`${record.authorName || "昵称未提供"} 的消息来源`}>
    <div><dt>来源账号</dt><dd>{record.sourceName}</dd></div>
    <div><dt>帖子</dt><dd>{url ? <a href={url} target="_blank" rel="noopener noreferrer">{record.postTitle || "打开原帖"}<ExternalLink aria-hidden="true" /></a> : record.postTitle || "未提供"}</dd></div>
    <div><dt>用户 ID</dt><dd>{userId ? <CopyValue value={userId} label="用户 ID" /> : "未取得"}</dd></div>
  </dl></div>;
}
