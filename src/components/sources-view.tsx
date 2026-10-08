"use client";

import { useEffect, useState } from "react";
import { Plus, Search, Check, AlertCircle, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Item, ItemActions, ItemContent, ItemGroup } from "@/components/ui/item";
import { DetailPanel } from "./detail-panel";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { PLATFORMS, safeUrl, type Platform } from "@/lib/domain";
import { ACCOUNT_DIRECTORY, isSalesAccount, discoveryPage, type AccountMatch, type DiscoveredAccount } from "@/lib/account-directory";
import { useDemoStore } from "@/lib/store";
import { useRecords } from "./records-provider";
import { PlatformMark } from "./signal-labels";
import { formatTime } from "./record-detail";
import { CopyValue } from "./copy-value";

export function SourcesView() {
  const { store: preferences } = useDemoStore();
  const { records, status, mutate, refreshing } = useRecords();
  const directory = (status?.directory ?? ACCOUNT_DIRECTORY).filter(isSalesAccount);
  const store = { ...preferences, sources: (status?.sources ?? preferences.sources).filter(s=>directory.some(a=>a.platform===s.platform&&a.stableId===s.stableId)) };
  const searchAccounts = (p: Platform, q: string) => directory.filter(a => a.platform === p && `${a.name} ${a.stableId} ${a.aliases.join(" ")}`.toLowerCase().includes(q.trim().toLowerCase()));
  const [platform,setPlatform] = useState<Platform>("wechat");
  const [open,setOpen] = useState(false);
  const [lookupPlatform,setLookupPlatform] = useState<Platform>("wechat");
  const [query,setQuery] = useState("");
  const [matches,setMatches] = useState<AccountMatch[] | null>(null);
  const [match,setMatch] = useState<AccountMatch | null>(null);
  const [formError,setFormError] = useState<string | null>(null);
  const [notice,setNotice] = useState<{ error: boolean; text: string } | null>(null);
  useEffect(() => {
    if (!notice || notice.error) return;
    const timer = setTimeout(() => setNotice(null), 2800);
    return () => clearTimeout(timer);
  }, [notice]);
  const [selected,setSelected] = useState<string | null>(null);
  const [page,setPage] = useState(1);
  const sources = store.sources.filter(s => s.platform === platform);
  const selectedSource = sources.find(s=>s.id===selected);
  const sourceRecords = selectedSource ? records.filter(r=>r.platform===selectedSource.platform && r.sourceId===selectedSource.id) : [];
  const discoveries = directory.filter(a=>a.platform===platform && !store.sources.some(s=>s.platform===a.platform && s.stableId===a.stableId)).map(a=>({key:`${a.platform}:${a.stableId}`,name:a.name,platform:a.platform,stableId:a.stableId,url:a.url,discovery:a.discovery,discoveredOn:a.verifiedOn,demo:false}));
  const feed = discoveryPage(discoveries,page);
  const alreadyAdded = (a: AccountMatch) => store.sources.some(s=>s.platform===a.platform && s.stableId===a.stableId);

  function clearSearch() { setMatches(null);setMatch(null);setFormError(null); }
  function openLookup(p: Platform, name = "") {
    setLookupPlatform(p);setQuery(name);setMatches(name ? searchAccounts(p,name) : null);setMatch(null);setFormError(null);setOpen(true);
  }
  function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();setMatches(searchAccounts(lookupPlatform,query));setMatch(null);setFormError(null);
  }
  async function confirm() {
    if (!match || !matches?.includes(match)) return;
    const error=await mutate({action:"add",platform:match.platform,stableId:match.stableId});
    setFormError(error);
    if (!error) { setOpen(false);setPlatform(match.platform);setSelected(null);setPage(1);setNotice({error:false,text:`已加入「${match.name}」监控池。`}); }
  }
  async function addDiscovered(account: DiscoveredAccount) {
    if (!account.stableId) return;
    const error=await mutate({action:"add",platform:account.platform,stableId:account.stableId});
    setNotice({error:!!error,text:error ?? `已加入「${account.name}」监控池。`});
  }
  async function removeSource(id: string) {
    const error=await mutate({action:"remove",id});
    if (!error) setSelected(null);
    setNotice({error:!!error,text:error ?? "已移出监控池。"});
  }

  return <div data-demo-ready="sources">
    <div className="page-heading"><div><h1>监控账号 <span className="result-count" aria-live="polite">{store.sources.length}</span></h1></div></div><div className="sources-toolbar"><ToggleGroup className="platform-pool" type="single" value={platform} onValueChange={value=>{if(value){setPlatform(value as Platform);setSelected(null);setPage(1);setNotice(null);}}} variant="outline" aria-label="监控池平台">{Object.keys(PLATFORMS).map(key=><ToggleGroupItem key={key} value={key}><PlatformMark platform={key as Platform} /><span className="pool-count">{store.sources.filter(s=>s.platform===key).length}</span></ToggleGroupItem>)}</ToggleGroup><Dialog open={open} onOpenChange={v=>{if(v)openLookup(platform);else setOpen(false);}}><DialogTrigger asChild><Button className="source-add-trigger" aria-label="添加账号"><Plus data-icon="inline-start" aria-hidden="true"/><span>添加账号</span></Button></DialogTrigger><DialogContent className="source-dialog"><DialogHeader><DialogTitle>查找监控账号</DialogTitle><DialogDescription>选择已核验售房账号，加入对应平台的监控池。</DialogDescription></DialogHeader><form onSubmit={search}><FieldGroup><Field><FieldLabel htmlFor="source-platform">平台</FieldLabel><NativeSelect id="source-platform" value={lookupPlatform} onChange={e=>{setLookupPlatform(e.target.value as Platform);clearSearch();}}>{Object.entries(PLATFORMS).map(([key,name])=><NativeSelectOption key={key} value={key}>{name}</NativeSelectOption>)}</NativeSelect></Field><Field><FieldLabel htmlFor="source-query">账号名称或 ID</FieldLabel><div className="account-search"><Input id="source-query" name="account-query" spellCheck={false} autoComplete="off" placeholder="输入账号名称或 ID" required maxLength={256} value={query} onChange={e=>{setQuery(e.target.value);clearSearch();}} /><Button type="submit" variant="outline" disabled={!query.trim()}><Search aria-hidden="true" />查找</Button></div></Field></FieldGroup></form>
      {matches!==null && <div className="account-results" aria-live="polite">{matches.length===0 ? <p className="lookup-empty">未匹配到账号。当前账号库没有该结果，不代表平台上不存在。</p> : <><p className="detail-hint">匹配到 {matches.length} 个账号，请选择：</p>{matches.map(a=><button key={a.stableId} className="account-result" aria-pressed={match===a} disabled={alreadyAdded(a)} onClick={()=>{setMatch(a);setFormError(null);}}><div><strong>{a.name}</strong><PlatformMark platform={a.platform} /><span className="account-id">{a.stableId}</span></div>{alreadyAdded(a) ? <span>已添加</span> : match===a ? <Check aria-label="已选择" /> : <span className="selection-ring" aria-hidden="true" />}</button>)}</>}</div>}
      {formError && <Alert variant="destructive" className="action-notice"><AlertCircle /><AlertDescription role="alert">{formError}</AlertDescription></Alert>}<div className="form-actions"><Button variant="outline" onClick={()=>setOpen(false)}>取消</Button><Button onClick={confirm} disabled={refreshing || !match || alreadyAdded(match)}>确认保存</Button></div>
    </DialogContent></Dialog></div>
    {notice && <Alert variant={notice.error ? "destructive" : "default"} className="action-notice feed-notice">{notice.error ? <AlertCircle /> : <Check />}<AlertDescription role={notice.error ? "alert" : "status"}>{notice.text}</AlertDescription><Button className="feed-notice-close" variant="ghost" size="icon-sm" aria-label="关闭操作提示" onClick={()=>setNotice(null)}><X aria-hidden="true" /></Button></Alert>}

    <div className="record-workspace"><div className="source-workspace-main">
    <section className="table-view" aria-label={`${PLATFORMS[platform]}监控池`}><div className="view-label"><span>账号池</span><span>{PLATFORMS[platform]}</span></div>{!sources.length ? <p className="empty-pool">这个平台还没有账号。</p> : <Table className="records-table sources-table"><TableHeader><TableRow><TableHead>监控账号</TableHead><TableHead>接入状态</TableHead><TableHead>收录</TableHead></TableRow></TableHeader><TableBody>{sources.map(s=><TableRow key={s.id} data-state={selected===s.id ? "selected" : undefined}><TableCell className="primary-cell"><button className="table-record-button" onClick={()=>setSelected(selected===s.id ? null : s.id)} aria-label={`查看 ${s.name} 的账号信息`} aria-expanded={selected===s.id}><span className="table-identity"><span className="table-identity-content"><strong>{s.name}</strong></span></span></button></TableCell><TableCell data-label="接入状态"><Badge variant="outline" className="source-status" data-mode={s.mode}>{s.mode==="live" ? "已接入" : s.mode==="snapshot" ? "已导入" : s.stableId ? "等待更新" : "待核验"}</Badge></TableCell><TableCell data-label="已导入内容" className="numeric-cell">{records.filter(r=>r.platform===s.platform && r.sourceId===s.id).length} 条</TableCell></TableRow>)}</TableBody></Table>}<div className="table-summary"><span>{sources.length} 个账号</span><span>每天两轮 · 可手动更新</span></div></section>
    <section className="discovery-section" aria-label="发现账号"><div className="section-heading"><h2>发现账号 <span className="result-count" aria-live="polite">{discoveries.length}</span></h2><span className="detail-hint">{PLATFORMS[platform]} · 售房账号</span></div>{!discoveries.length ? <p className="empty-pool">这个平台暂无新的已确认售房账号。</p> : <ItemGroup className="signal-list discovery-list">{feed.items.map(a=><Item role="listitem" key={a.key} className="signal-item"><ItemContent><div className="signal-person"><strong>{a.name}</strong><PlatformMark platform={a.platform} /></div><p className="discovery-path">{a.discovery} · {a.discoveredOn}</p></ItemContent><ItemActions><Button variant="outline" size="sm" disabled={refreshing} onClick={()=>void addDiscovered(a)} aria-label={`添加 ${a.name}`}><Plus aria-hidden="true" />添加</Button></ItemActions></Item>)}</ItemGroup>}
      {discoveries.length > 20 && <nav className="discovery-pagination" aria-label="发现账号分页"><span className="detail-hint">每页20条</span><Button variant="outline" size="icon" disabled={feed.page===1} onClick={()=>setPage(feed.page-1)} aria-label="上一页"><ChevronLeft aria-hidden="true" /></Button><span className="page-number">{feed.page} / {feed.pages}</span><Button variant="outline" size="icon" disabled={feed.page===feed.pages} onClick={()=>setPage(feed.page+1)} aria-label="下一页"><ChevronRight aria-hidden="true" /></Button></nav>}
    </section>
    </div><DetailPanel key={selectedSource?.id} open={!!selectedSource} title="账号信息" description="平台账号 · 内容持续保存" onClose={()=>setSelected(null)}>{selectedSource && <div className="detail-body"><div className="detail-author"><div className="detail-identity"><div><strong>{selectedSource.name}</strong><div className="detail-platforms"><PlatformMark platform={selectedSource.platform} /></div></div></div><Badge variant="outline">{selectedSource.mode==="live" ? "已接入" : selectedSource.mode==="snapshot" ? "已导入" : "等待更新"}</Badge></div><dl className="record-metadata"><div><dt>账号 ID</dt><dd>{selectedSource.stableId ? <CopyValue value={selectedSource.stableId} label="账号 ID" /> : "待核验"}</dd></div>{selectedSource.discovery && <div><dt>发现路径</dt><dd>{selectedSource.discovery}</dd></div>}{selectedSource.url && <div><dt>公开链接</dt><dd>{safeUrl(selectedSource.url) ? <a className="source-link" href={safeUrl(selectedSource.url)!} target="_blank" rel="noopener noreferrer">打开账号主页</a> : selectedSource.url}</dd></div>}</dl><section className="detail-section"><h3>已导入内容 · {sourceRecords.length} 条</h3><p className="detail-hint">当前工作区已取得的原始内容。</p><div className="source-content-counts">{[["帖子","post"],["评论","comment"],["回复","reply"]].map(([label,kind])=><div key={kind}><strong>{sourceRecords.filter(r=>r.kind===kind).length}</strong><span>{label}</span></div>)}</div>{sourceRecords.some(r=>r.kind==="post") && <details className="detail-disclosure"><summary>查看已导入帖子</summary><ol className="source-posts">{sourceRecords.filter(r=>r.kind==="post").map(r=><li key={r.id}><strong>{r.postTitle}</strong><span>{formatTime(r.publishedAt)}</span>{safeUrl(r.url) && <a className="source-link" href={safeUrl(r.url)!} target="_blank" rel="noopener noreferrer">打开原帖</a>}</li>)}</ol></details>}</section><Button variant="outline" disabled={refreshing} onClick={()=>void removeSource(selectedSource.id)}>移出监控池</Button></div>}</DetailPanel></div>
  </div>;
}
