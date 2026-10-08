"use client";

import { useEffect, useMemo, useState } from "react";
import { SearchX, Star, Check, AlertCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Item, ItemContent, ItemGroup } from "@/components/ui/item";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { filterMessageFeed, hasPotentialIntent, toggleFavorite, markMessageRead, type RecordItem } from "@/lib/domain";
import { useDemoStore } from "@/lib/store";
import { useRecordItems } from "./records-provider";
import { RecordDetail, formatTime } from "./record-detail";
import { PlatformMark, PlatformFilter } from "./signal-labels";

export function LeadsView() {
  const { store, save } = useDemoStore();
  const records = useRecordItems();
  const [firstRecords] = useState(()=>new Set(records.filter(record=>hasPotentialIntent(record)).map(record=>record.id)));
  const [platform,setPlatform] = useState("all");
  const [selected,setSelected] = useState<string | null>(null);
  const [notice,setNotice] = useState<{ error: boolean; text: string } | null>(null);
  useEffect(() => {
    if (!notice || notice.error) return;
    const timer = setTimeout(() => setNotice(null), 2800);
    return () => clearTimeout(timer);
  }, [notice]);
  const filtered = useMemo(() => filterMessageFeed(records,store,{ platform,from:"",to:"",order:"desc",saved:false }),[records,store,platform]);
  const selectedRecord = filtered.find(r => r.id === selected) ?? null;


  function favorite(id: string) {
    const exists = store.favorites.includes(id);
    const error = save(toggleFavorite(store,id));
    setNotice({ error: !!error, text: error ?? (exists ? "已取消收藏。" : "已收藏。") });
  }
  function openMessage(record: RecordItem) {
    if (selected === record.id) { setSelected(null); return; }
    setSelected(record.id);
    if (!store.readMessages.includes(record.id)) {
      const error = save(markMessageRead(store,record.id));
      if (error) setNotice({ error: true, text: error });
    }
  }
  function star(r: RecordItem) { return <Button size="icon-sm" variant={store.favorites.includes(r.id) ? "secondary" : "ghost"} onClick={() => favorite(r.id)} aria-label={`${store.favorites.includes(r.id) ? "取消收藏" : "收藏"} ${r.authorName}`} aria-pressed={store.favorites.includes(r.id)}><Star /></Button>; }

  return <div data-demo-ready="messages">
    <div className="page-heading"><h1>消息看板 <span className="result-count" aria-live="polite">{filtered.length}</span></h1></div>
    <div className="board-toolbar messages-toolbar"><PlatformFilter value={platform} onChange={value=>{setPlatform(value);setSelected(null);}} /></div>
    {notice && <Alert variant={notice.error ? "destructive" : "default"} className="action-notice feed-notice">{notice.error ? <AlertCircle /> : <Check />}<AlertDescription role={notice.error ? "alert" : "status"}>{notice.text}</AlertDescription><Button className="feed-notice-close" variant="ghost" size="icon-sm" aria-label="关闭操作提示" onClick={()=>setNotice(null)}><X aria-hidden="true" /></Button></Alert>}
    <div className="record-workspace">
    <div className="message-feed">
      {!filtered.length ? <Empty><EmptyHeader><EmptyMedia variant="icon"><SearchX /></EmptyMedia><EmptyTitle>没有符合条件的消息</EmptyTitle><EmptyDescription>收到有潜在意向的新消息后，会自动显示在这里。</EmptyDescription></EmptyHeader>{platform!=="all" && <Button variant="outline" onClick={()=>{setPlatform("all");setSelected(null);}}>查看全部消息</Button>}</Empty> : <ItemGroup className="feed-items" aria-label="潜在客户消息流">{filtered.map(r=>{
        const expanded = selectedRecord?.id === r.id;
        const detailsId = `message-details-${r.id}`;
        return <div className="feed-entry" data-arriving={!firstRecords.has(r.id)||undefined} role="listitem" key={r.id}><div className="feed-entry-inner"><div className="feed-message" data-state={expanded ? "selected" : undefined}>
          <Item className="feed-card">
            <ItemContent className="feed-card-content">
              <button className="feed-row-trigger" onClick={()=>openMessage(r)} aria-label={`${expanded ? "收起" : "展开"} ${r.authorName || "昵称未提供"} 的消息`} aria-expanded={expanded} aria-controls={detailsId}>
                <span className="message-read-dot" data-read={store.readMessages.includes(r.id)} role="img" aria-label={store.readMessages.includes(r.id) ? "已读" : "未读"} title={store.readMessages.includes(r.id) ? "已读" : "未读"} />
                <span className="feed-row-preview"><span className="feed-text"><span>{r.kind==="post"&&!r.text.startsWith(r.postTitle)?`${r.postTitle}\n${r.text}`:r.text}</span></span><span className="feed-row-heading"><span className="feed-author">{r.authorName || "昵称未提供"}</span><span className="metadata-separator" aria-hidden="true">·</span><PlatformMark platform={r.platform} /><time className="message-published-time" dateTime={r.publishedAt ?? undefined} title="发布时间（香港时间）">{r.publishedAt?formatTime(r.publishedAt):"—"}</time></span></span>
              </button>
            </ItemContent>
            <div className="feed-row-actions"><time className="message-time" dateTime={r.publishedAt ?? undefined} title="发布时间（香港时间）">{r.publishedAt?formatTime(r.publishedAt):"—"}</time>{star(r)}</div>
          </Item>
          <div id={detailsId} hidden={!expanded}>{expanded && <RecordDetail record={r} />}</div>
        </div></div></div>;
      })}</ItemGroup>}
      <div className="feed-summary"><span>{filtered.length} 条符合条件的消息</span><span>按接收顺序，最新在前</span></div>
    </div>
    </div>
  </div>;
}
