"use client";

import { WorkspaceLink } from "./workspace-link";
import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, ExternalLink, MessageSquare, Search, SearchX, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Item, ItemGroup } from "@/components/ui/item";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { customerProfile, markMessageRead, safeUrl, savedMessages, toggleFavorite, type RecordItem } from "@/lib/domain";
import { useDemoStore } from "@/lib/store";
import { useRecordItems } from "./records-provider";
import { PlatformFilter, PlatformMark } from "./signal-labels";
import { formatTime } from "./record-detail";
import {CopyValue} from "./copy-value";

function FavoriteProfile({ record, profile }: { record: RecordItem; profile: ReturnType<typeof customerProfile> }) {
  const [visible,setVisible] = useState(8);
  const userId = record.authorHandle || record.authorId;
  return <section className="favorite-profile" aria-label={`${record.authorName} 的客户资料`}>
    <dl className="favorite-profile-info">
      <div><dt>用户 ID</dt><dd>{userId ? <CopyValue value={userId} label="用户 ID" /> : "未取得"}</dd></div>
      <div><dt>来源账号</dt><dd>{record.sourceName}</dd></div>
      <div><dt>首次取得</dt><dd>{profile.firstCollectedOn ?? "未提供"}</dd></div>
      <div><dt>涉及帖子</dt><dd>{profile.postCount} 篇</dd></div>
    </dl>
    <h3>发言记录</h3>
    <ol className="favorite-activity-list">{profile.records.slice(0,visible).map(r=>{
      const url = safeUrl(r.url);
      return <li key={r.id}><div className="favorite-activity-heading">{url ? <a href={url} target="_blank" rel="noopener noreferrer">{r.postTitle}<ExternalLink aria-hidden="true" /></a> : <strong>{r.postTitle}</strong>}<time dateTime={r.publishedAt ?? undefined}>{formatTime(r.publishedAt)}</time></div><p>{r.text}</p></li>;
    })}</ol>
    {visible < profile.records.length && <Button variant="ghost" size="sm" onClick={()=>setVisible(visible+8)}>查看更多发言</Button>}
  </section>;
}

export function FavoritesView() {
  const records = useRecordItems();
  const { store,save } = useDemoStore();
  const [platform,setPlatform] = useState("all");
  const [query,setQuery] = useState("");
  const [selected,setSelected] = useState<string | null>(null);
  const [notice,setNotice] = useState<{ error:boolean; text:string } | null>(null);
  useEffect(() => {
    if (!notice || notice.error) return;
    const timer = setTimeout(() => setNotice(null), 2800);
    return () => clearTimeout(timer);
  }, [notice]);
  const entries = useMemo(()=>savedMessages(records,store).map(record=>({record,profile:customerProfile(record,records)})),[records,store]);
  const filtered = entries.filter(({record,profile})=>(platform==="all" || record.platform===platform) && profile.records.some(r=>`${r.authorName} ${r.authorId ?? ""} ${r.text} ${r.postTitle}`.toLowerCase().includes(query.trim().toLowerCase())));
  function openRecord(record: RecordItem) {
    if (selected===record.id) { setSelected(null);return; }
    setSelected(record.id);
    if (!store.readMessages.includes(record.id)) {
      const error = save(markMessageRead(store,record.id));
      if (error) setNotice({error:true,text:error});
    }
  }
  function remove(record: RecordItem) {
    const error = save(toggleFavorite(store,record.id));
    if (error) setNotice({error:true,text:error});
    else { if(selected===record.id)setSelected(null);setNotice({error:false,text:"已取消收藏。"}); }
  }
  function reset() { setPlatform("all");setQuery("");setSelected(null); }
  const empty = entries.length===0;
  return <div data-demo-ready="favorites">
    <div className="page-heading"><h1>收藏夹 <span className="result-count" aria-live="polite">{filtered.length}</span></h1></div>
    <div className="board-toolbar messages-toolbar"><PlatformFilter value={platform} onChange={value=>{setPlatform(value);setSelected(null);}} /><div className="search-field collection-search"><Search aria-hidden="true" /><Input aria-label="搜索收藏" name="saved-query" autoComplete="off" placeholder="搜索收藏…" value={query} onChange={e=>{setQuery(e.target.value);setSelected(null);}} /></div></div>
    {notice && <Alert variant={notice.error ? "destructive" : "default"} className="action-notice feed-notice">{notice.error ? <AlertCircle /> : <Check />}<AlertDescription role={notice.error ? "alert" : "status"}>{notice.text}</AlertDescription><Button className="feed-notice-close" variant="ghost" size="icon-sm" aria-label="关闭操作提示" onClick={()=>setNotice(null)}><X aria-hidden="true" /></Button></Alert>}
    {!filtered.length ? <Empty><EmptyHeader><EmptyMedia variant="icon">{empty ? <Star /> : <SearchX />}</EmptyMedia><EmptyTitle>{empty ? "还没有收藏消息" : "没有符合条件的收藏"}</EmptyTitle><EmptyDescription>{empty ? "在消息看板点击星标，消息就会保存在这里。" : "试试其他筛选条件。"}</EmptyDescription></EmptyHeader>{empty ? <Button variant="outline" asChild><WorkspaceLink href="/leads">查看消息</WorkspaceLink></Button> : <Button variant="outline" onClick={reset}>清除筛选</Button>}</Empty> : <ItemGroup className="favorite-list" aria-label="已收藏客户资料">{filtered.map(({record,profile})=>{
      const expanded = selected===record.id;
      const id = `favorite-profile-${record.id}`;
      return <Item role="listitem" key={record.id} className="favorite-card" data-state={expanded ? "selected" : undefined}>
        <div className="favorite-card-row"><button className="favorite-card-trigger" onClick={()=>openRecord(record)} aria-label={`${expanded ? "收起" : "展开"} ${record.authorName} 的客户资料`} aria-expanded={expanded} aria-controls={id}><span className="favorite-post-preview">{record.text || record.postTitle}</span><span className="favorite-card-heading"><strong>{record.authorName || "昵称未提供"}</strong><span className="metadata-separator" aria-hidden="true">·</span><PlatformMark platform={record.platform} /><span className="favorite-entry-count" title={`已收录 ${profile.messageCount} 次发言`} aria-label={`已收录 ${profile.messageCount} 次发言`}><MessageSquare aria-hidden="true" />{profile.messageCount}</span></span></button><Button variant="ghost" size="icon" onClick={()=>remove(record)} aria-label={`取消收藏 ${record.authorName}`}><Star className="saved-star" aria-hidden="true" /></Button></div>
        <div id={id} hidden={!expanded}>{expanded && <FavoriteProfile key={record.id} record={record} profile={profile} />}</div>
      </Item>;
    })}</ItemGroup>}
  </div>;
}
