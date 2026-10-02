"use client";

import { useMemo, useState } from "react";
import { Download, Play, Pause, RotateCcw, SearchX, Star, Check, AlertCircle, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Item, ItemActions, ItemContent, ItemGroup } from "@/components/ui/item";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { customerKey, filterMessages, recordsCsv, type RecordItem, type Tag } from "@/lib/domain";
import { REPLAY_RECORDS } from "@/lib/demo-fixtures";
import { useDemoStore } from "@/lib/store";
import { useRecords } from "./records-provider";
import { RecordDetail, formatTime } from "./record-detail";
import { SignalAvatar, PlatformMark, PlatformFilter, ConfidenceLegend, DatasetMark, IntentMark } from "./signal-labels";

export function LeadsView() {
  const { store, save } = useDemoStore();
  const { records, customers, cursor, playing, toggleReplay, resetReplay } = useRecords();
  const [from,setFrom] = useState("");
  const [to,setTo] = useState("");
  const [order,setOrder] = useState<"asc" | "desc">("desc");
  const [saved,setSaved] = useState(false);
  const [platform,setPlatform] = useState("all");
  const [selected,setSelected] = useState<string | null>(null);
  const [notice,setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const selectedRecord = records.find(r => r.id === selected) ?? null;
  const filtered = useMemo(() => filterMessages(records,store,{ platform,from,to,order,saved }),[records,store,platform,from,to,order,saved]);

  function favorite(id: string) {
    const exists = store.favorites.includes(id);
    const error = save({ ...store, favorites: exists ? store.favorites.filter(x => x !== id) : [...store.favorites,id] });
    setNotice({ error: !!error, text: error ?? (exists ? "已取消收藏。" : "已收藏。") });
  }
  function updateTag(id: string, value: Tag | "auto") {
    const tags = { ...store.tags }; if (value === "auto") delete tags[id]; else tags[id] = value;
    const error = save({ ...store, tags });
    setNotice({ error: !!error, text: error ?? "人工类别已保存。" });
  }
  function resetFilters() { setPlatform("all");setFrom("");setTo("");setOrder("desc");setSaved(false); }
  function exportCsv() {
    try {
      const url = URL.createObjectURL(new Blob([recordsCsv(filtered,store.tags,records)],{type:"text/csv;charset=utf-8"}));
      const a = document.createElement("a");a.href=url;a.download="港房消息-demo.csv";document.body.appendChild(a);a.click();a.remove();
      setTimeout(() => URL.revokeObjectURL(url),1000);
      setNotice({ error: false, text: `已生成 ${filtered.length} 条消息的 CSV；请在浏览器下载中查看。` });
    } catch { setNotice({ error: true, text: "CSV 下载未启动，请允许本站下载后重试。" }); }
  }

  function star(r: RecordItem) { return <Button size="icon-sm" variant={store.favorites.includes(r.id) ? "secondary" : "ghost"} onClick={() => favorite(r.id)} aria-label={`${store.favorites.includes(r.id) ? "取消收藏" : "收藏"} ${r.authorName}`} aria-pressed={store.favorites.includes(r.id)}><Star /></Button>; }

  return <div data-demo-ready="messages">
    <div className="page-heading"><h1>消息看板 <span className="result-count" aria-live="polite">{filtered.length}</span></h1><div className="heading-actions"><Button variant="ghost" size="icon" onClick={exportCsv} disabled={!filtered.length} aria-label="导出 CSV" title="导出 CSV"><Download aria-hidden="true" /></Button><Button variant="outline" onClick={toggleReplay} disabled={cursor===REPLAY_RECORDS.length} aria-label={playing ? "暂停新增演示" : "播放新增演示"}>{playing ? <Pause data-icon="inline-start" /> : <Play data-icon="inline-start" />}{playing ? "暂停" : "演示新增"}</Button>{cursor>0 && <Button variant="ghost" size="icon" onClick={resetReplay} aria-label="重置演示" title="重置演示"><RotateCcw aria-hidden="true" /></Button>}</div></div>
    <div className="board-toolbar messages-toolbar"><PlatformFilter value={platform} onChange={setPlatform} /><details className="advanced-filters"><summary><SlidersHorizontal aria-hidden="true" />筛选{from || to || order!=="desc" || saved ? <span className="filter-dot" aria-label="筛选已启用" /> : null}</summary><div className="filters-content date-filters"><div className="date-range"><label>开始日期<input type="date" name="from" autoComplete="off" aria-label="开始日期（香港时间）" value={from} max={to || undefined} onChange={e=>setFrom(e.target.value)} /></label><label>结束日期<input type="date" name="to" autoComplete="off" aria-label="结束日期（香港时间）" value={to} min={from || undefined} onChange={e=>setTo(e.target.value)} /></label></div>{from && to && from>to && <p role="alert" className="filter-error">结束日期不能早于开始日期。</p>}<label className="sort-field">时间排序<NativeSelect aria-label="时间排序" value={order} onChange={e=>setOrder(e.target.value as "asc" | "desc")}><NativeSelectOption value="desc">最新在前 ↓</NativeSelectOption><NativeSelectOption value="asc">最早在前 ↑</NativeSelectOption></NativeSelect></label><label className="favorite-filter"><input type="checkbox" name="favorites" checked={saved} onChange={e=>setSaved(e.target.checked)} />只看收藏</label><Button variant="ghost" size="sm" onClick={resetFilters}>重置筛选</Button></div></details></div>
    <ConfidenceLegend />
    {(playing || cursor>0) && <div className="replay-status" role="status" aria-live="polite">{playing ? "回放中" : "回放结束"} {cursor}/{REPLAY_RECORDS.length}</div>}
    {notice && <Alert variant={notice.error ? "destructive" : "default"} className="action-notice">{notice.error ? <AlertCircle /> : <Check />}<AlertDescription role="status">{notice.text}</AlertDescription></Alert>}
    {!filtered.length ? <Empty><EmptyHeader><EmptyMedia variant="icon"><SearchX /></EmptyMedia><EmptyTitle>没有符合条件的消息</EmptyTitle><EmptyDescription>试试其他筛选条件。</EmptyDescription></EmptyHeader><Button variant="outline" onClick={resetFilters}>清除筛选</Button></Empty> : <ItemGroup className="signal-list" aria-label="潜在客户消息">{filtered.map(r=><Item role="listitem" key={r.id} className="signal-item" data-replay={r.nativeId.startsWith("demo-replay-")}><SignalAvatar name={r.authorName} /><ItemContent className="signal-content"><div className="signal-heading"><div className="signal-person"><strong title={r.authorName}>{r.authorName || "昵称未提供"}</strong><PlatformMark platform={r.platform} /><DatasetMark dataset={r.dataset} /></div><div className="signal-aside"><IntentMark records={[r]} /><span className="signal-time">{formatTime(r.publishedAt)}</span></div></div><button className="record-excerpt" onClick={()=>setSelected(r.id)} aria-label={`查看 ${r.authorName} 的原文`}><span className="excerpt-text">{r.text}</span></button></ItemContent><ItemActions className="signal-actions">{star(r)}</ItemActions></Item>)}</ItemGroup>}
    <RecordDetail record={selectedRecord} customer={selectedRecord ? customers.get(customerKey(selectedRecord)) ?? null : null} records={records} store={store} onClose={()=>setSelected(null)} onTag={updateTag} onFavorite={favorite} />
  </div>;
}
