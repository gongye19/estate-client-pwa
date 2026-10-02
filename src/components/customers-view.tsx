"use client";

import { useState } from "react";
import { SearchX, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Item, ItemContent, ItemGroup } from "@/components/ui/item";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { TAGS, effectiveTag, messageIntent, safeUrl } from "@/lib/domain";
import { CONFIDENCE_BANDS, confidenceBand, jevAssessment } from "@/lib/jev-confidence";
import { useDemoStore } from "@/lib/store";
import { useRecords } from "./records-provider";
import { formatTime } from "./record-detail";
import { SignalAvatar, PlatformMark, PlatformFilter, ConfidenceLegend, AnalysisDetail, DatasetMark, IntentMark } from "./signal-labels";

export function CustomersView() {
  const { customers } = useRecords();
  const { store } = useDemoStore();
  const [platform,setPlatform] = useState("all");
  const [intent,setIntent] = useState("all");
  const [query,setQuery] = useState("");
  const [selected,setSelected] = useState<string | null>(null);
  const profiles = [...customers.entries()].filter(([,c]) =>
    c.records.some(r => ["purchase","inquiry","owner"].includes(effectiveTag(r,store.tags)))
    && (platform === "all" || c.latest.platform === platform)
    && (intent === "all" || confidenceBand(jevAssessment(c.records)) === intent)
    && c.records.some(r => `${r.authorName} ${r.authorId ?? ""} ${r.text}`.toLowerCase().includes(query.trim().toLowerCase()))
  );
  const customer = selected ? customers.get(selected) ?? null : null;
  return <div data-demo-ready="customers">
    <div className="page-heading"><h1>客户看板 <span className="result-count" aria-live="polite">{profiles.length}</span></h1></div>
    <PlatformFilter value={platform} onChange={setPlatform} /><div className="board-toolbar customer-controls"><Input aria-label="搜索客户" name="customer-query" autoComplete="off" placeholder="搜索客户…" value={query} onChange={e=>setQuery(e.target.value)} /><NativeSelect aria-label="客户置信度" value={intent} onChange={e=>setIntent(e.target.value)}><NativeSelectOption value="all">全部置信度</NativeSelectOption>{CONFIDENCE_BANDS.map(b=><NativeSelectOption key={b.id} value={b.id}>{b.label}</NativeSelectOption>)}<NativeSelectOption value="excluded">未识别购房意向</NativeSelectOption><NativeSelectOption value="pending">待分析</NativeSelectOption></NativeSelect></div>
    <ConfidenceLegend />
    {!profiles.length ? <Empty><EmptyHeader><EmptyMedia variant="icon"><SearchX /></EmptyMedia><EmptyTitle>没有符合条件的客户</EmptyTitle><EmptyDescription>试试其他筛选条件。</EmptyDescription></EmptyHeader><Button variant="outline" onClick={()=>{setPlatform("all");setIntent("all");setQuery("");}}>清除筛选</Button></Empty> : <ItemGroup className="signal-list" aria-label="客户候选">{profiles.map(([key,c])=><Item role="listitem" key={key} className="signal-item"><SignalAvatar name={c.latest.authorName} /><ItemContent className="signal-content"><div className="signal-heading"><div className="signal-person"><button className="customer-name" onClick={()=>setSelected(key)} aria-label={`查看 ${c.latest.authorName} 的客户档案`}>{c.latest.authorName || "昵称未提供"}</button><PlatformMark platform={c.latest.platform} /><DatasetMark dataset={c.latest.dataset} />{!c.identified ? <span className="identity-mark">待核验</span> : c.records.length>1 && <span className="identity-mark">{c.records.length} 条发言</span>}</div><div className="signal-aside"><IntentMark records={c.records} /><span className="signal-time">{formatTime(c.latest.publishedAt)}</span></div></div><button className="record-excerpt" aria-label={`查看 ${c.latest.authorName} 的客户档案`} onClick={()=>setSelected(key)}><span className="excerpt-text">{c.latest.text}</span></button></ItemContent></Item>)}</ItemGroup>}
    <Sheet open={customer!==null} onOpenChange={open=>{if(!open)setSelected(null);}}><SheetContent className="detail-sheet"><SheetHeader><SheetTitle>客户档案</SheetTitle><SheetDescription className="sr-only">发言历史与统一意向分析。</SheetDescription></SheetHeader>{customer && <div className="detail-body"><div className="detail-author"><div><strong>{customer.latest.authorName}</strong><div className="detail-platforms"><PlatformMark platform={customer.latest.platform} /><DatasetMark dataset={customer.latest.dataset} /></div></div><span className="detail-score"><IntentMark records={customer.records} />客户分 {customer.score ?? "待评分"}</span></div><AnalysisDetail records={customer.records} /><details className="detail-disclosure"><summary>账号信息 · {customer.records.length} 条发言</summary><dl className="record-metadata"><div><dt>客户类别</dt><dd>{TAGS[customer.tag]}</dd></div><div><dt>用户 ID</dt><dd>{customer.latest.authorId ?? "未取得；仅本条候选，身份待核验"}</dd></div><div><dt>最近发言</dt><dd>{formatTime(customer.latest.publishedAt)}（香港时间）</dd></div></dl></details><details className="detail-disclosure"><summary>意向依据</summary><ul className="customer-reasons">{customer.reasons.map(reason=><li key={reason}>{reason}</li>)}</ul></details><section className="detail-section"><h3>帖子与评论</h3><ol className="customer-timeline">{customer.records.map(r=>{const url=safeUrl(r.url);return <li key={r.id}><div className="timeline-heading"><span>{formatTime(r.publishedAt)} · {r.kind==="post" ? "帖子" : r.kind==="reply" ? "回复" : "评论"}</span><span className="detail-score"><IntentMark records={[r]} />消息分 {messageIntent(r).score ?? "待评分"}</span></div><p className="original-text">{r.text}</p><details className="detail-disclosure compact"><summary>来源信息</summary><p className="detail-hint">原帖：{r.postTitle}</p><p className="detail-hint">记录 ID：{r.nativeId}</p>{url && <a className="source-link" href={url} target="_blank" rel="noopener noreferrer">打开原帖<ExternalLink aria-hidden="true" /></a>}</details></li>;})}</ol></section></div>}</SheetContent></Sheet>
  </div>;
}
