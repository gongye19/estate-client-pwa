"use client";

import { useState } from "react";
import { Plus, Search, Check, AlertCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Item, ItemActions, ItemContent, ItemGroup } from "@/components/ui/item";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { PLATFORMS, safeUrl, validateSource, type Platform } from "@/lib/domain";
import { searchAccounts, discoveredAccounts, discoveryPage, type AccountMatch } from "@/lib/account-directory";
import { useDemoStore } from "@/lib/store";
import { useRecords } from "./records-provider";
import { SignalAvatar, PlatformMark } from "./signal-labels";

export function SourcesView() {
  const { store, save } = useDemoStore();
  const { records } = useRecords();
  const [platform,setPlatform] = useState<Platform>("wechat");
  const [open,setOpen] = useState(false);
  const [lookupPlatform,setLookupPlatform] = useState<Platform>("wechat");
  const [query,setQuery] = useState("");
  const [matches,setMatches] = useState<AccountMatch[] | null>(null);
  const [match,setMatch] = useState<AccountMatch | null>(null);
  const [formError,setFormError] = useState<string | null>(null);
  const [notice,setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const [selected,setSelected] = useState<string | null>(null);
  const [page,setPage] = useState(1);
  const sources = store.sources.filter(s => s.platform === platform);
  const selectedSource = store.sources.find(s=>s.id===selected);
  const discoveries = discoveredAccounts(records,store.sources);
  const feed = discoveryPage(discoveries,page);
  const alreadyAdded = (a: AccountMatch) => store.sources.some(s=>s.platform===a.platform && s.stableId===a.stableId);

  function clearSearch() { setMatches(null);setMatch(null);setFormError(null); }
  function openLookup(p: Platform, name = "") {
    setLookupPlatform(p);setQuery(name);setMatches(name ? searchAccounts(p,name) : null);setMatch(null);setFormError(null);setOpen(true);
  }
  function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();setMatches(searchAccounts(lookupPlatform,query));setMatch(null);setFormError(null);
  }
  function confirm() {
    if (!match || !matches?.includes(match)) return;
    const result = validateSource({name:match.name,platform:match.platform,url:match.url ?? "",stableId:match.stableId},store.sources);
    if (!result.value) { setFormError(result.error);return; }
    const pending = store.sources.filter(s=>s.platform===match.platform && s.name===match.name && s.stableId===null && s.mode==="candidate");
    const source = {...result.value,id:pending.length===1 ? pending[0].id : crypto.randomUUID(),discovery:`${match.discovery}；身份核对于 ${match.verifiedOn}`};
    const error = save({...store,sources:pending.length===1 ? store.sources.map(s=>s.id===source.id ? source : s) : [...store.sources,source]});
    setFormError(error);
    if (!error) { setOpen(false);setPlatform(match.platform);setNotice({error:false,text:`已保存「${match.name}」；真实监控待接入。`}); }
  }

  return <div data-demo-ready="sources">
    <div className="page-heading"><h1>监控账号 <span className="result-count" aria-live="polite">{store.sources.length}</span></h1><Dialog open={open} onOpenChange={v=>{if(v)openLookup(platform);else setOpen(false);}}><DialogTrigger asChild><Button><Plus data-icon="inline-start" />添加账号</Button></DialogTrigger><DialogContent className="source-dialog"><DialogHeader><DialogTitle>查找监控账号</DialogTitle><DialogDescription>查询已核验账号库（10月2日快照），匹配后确认保存。实时全网搜索待接入。</DialogDescription></DialogHeader><form onSubmit={search}><FieldGroup><Field><FieldLabel htmlFor="source-platform">平台</FieldLabel><NativeSelect id="source-platform" value={lookupPlatform} onChange={e=>{setLookupPlatform(e.target.value as Platform);clearSearch();}}>{Object.entries(PLATFORMS).map(([key,name])=><NativeSelectOption key={key} value={key}>{name}</NativeSelectOption>)}</NativeSelect></Field><Field><FieldLabel htmlFor="source-query">账号名称或 ID</FieldLabel><div className="account-search"><Input id="source-query" name="account-query" spellCheck={false} autoComplete="off" placeholder="例如：港房汤姆" required maxLength={100} value={query} onChange={e=>{setQuery(e.target.value);clearSearch();}} /><Button type="submit" variant="outline" disabled={!query.trim()}><Search aria-hidden="true" />查找</Button></div></Field></FieldGroup></form>
      {matches!==null && <div className="account-results" aria-live="polite">{matches.length===0 ? <p className="lookup-empty">未匹配到账号。当前账号库没有该结果，不代表平台上不存在。</p> : <><p className="detail-hint">匹配到 {matches.length} 个账号，请选择：</p>{matches.map(a=><button key={a.stableId} className="account-result" aria-pressed={match===a} disabled={alreadyAdded(a)} onClick={()=>{setMatch(a);setFormError(null);}}><div><strong>{a.name}</strong><PlatformMark platform={a.platform} /><span className="account-id">{a.stableId}</span></div>{alreadyAdded(a) ? <span>已添加</span> : match===a ? <Check aria-label="已选择" /> : <span className="selection-ring" aria-hidden="true" />}</button>)}</>}</div>}
      {formError && <Alert variant="destructive" className="action-notice"><AlertCircle /><AlertDescription role="alert">{formError}</AlertDescription></Alert>}<div className="form-actions"><Button variant="outline" onClick={()=>setOpen(false)}>取消</Button><Button onClick={confirm} disabled={!match || alreadyAdded(match)}>确认保存</Button></div>
    </DialogContent></Dialog></div>
    {notice && <Alert variant={notice.error ? "destructive" : "default"} className="action-notice">{notice.error ? <AlertCircle /> : <Check />}<AlertDescription role="status">{notice.text}</AlertDescription></Alert>}
    <ToggleGroup className="platform-pool" type="single" value={platform} onValueChange={value=>{if(value)setPlatform(value as Platform);}} variant="outline" aria-label="监控池平台">{Object.keys(PLATFORMS).map(key=><ToggleGroupItem key={key} value={key}><PlatformMark platform={key as Platform} /><span className="pool-count">{store.sources.filter(s=>s.platform===key).length}</span></ToggleGroupItem>)}</ToggleGroup>
    <section aria-label={`${PLATFORMS[platform]}监控池`}>{!sources.length ? <p className="empty-pool">这个平台还没有账号。</p> : <ItemGroup className="signal-list sources-list">{sources.map(s=><Item role="listitem" key={s.id} className="signal-item"><SignalAvatar name={s.name} /><ItemContent className="source-content"><div className="signal-person"><button className="source-name" onClick={()=>setSelected(s.id)} aria-label={`查看 ${s.name} 的账号信息`}>{s.name}</button></div></ItemContent><ItemActions><Badge variant="outline">{s.mode==="snapshot" ? "历史样本" : s.mode==="demo" ? "演示" : s.stableId ? "待接入" : "待核验"}</Badge></ItemActions></Item>)}</ItemGroup>}</section>
    <section className="discovery-section" aria-label="发现账号"><div className="section-heading"><h2>发现账号 <span className="result-count" aria-live="polite">{discoveries.length}</span></h2><span className="detail-hint">新发现的相关来源</span></div>{!discoveries.length ? <p className="empty-pool">暂无新的关联账号。</p> : <ItemGroup className="signal-list discovery-list">{feed.items.map(a=><Item role="listitem" key={a.key} className="signal-item"><ItemContent><div className="signal-person"><strong>{a.name}</strong><PlatformMark platform={a.platform} />{a.demo && <span className="dataset-mark">演示</span>}</div><p className="discovery-path">{a.discovery} · {a.discoveredOn}</p></ItemContent><ItemActions><Button variant="outline" size="sm" onClick={()=>openLookup(a.platform,a.name)} aria-label={`查找 ${a.name}`}>查找</Button></ItemActions></Item>)}</ItemGroup>}
      <nav className="discovery-pagination" aria-label="发现账号分页"><span className="detail-hint">每页20条</span><Button variant="outline" size="icon" disabled={feed.page===1} onClick={()=>setPage(feed.page-1)} aria-label="上一页"><ChevronLeft aria-hidden="true" /></Button><span className="page-number">{feed.page} / {feed.pages}</span><Button variant="outline" size="icon" disabled={feed.page===feed.pages} onClick={()=>setPage(feed.page+1)} aria-label="下一页"><ChevronRight aria-hidden="true" /></Button></nav>
    </section>
    <Sheet open={!!selectedSource} onOpenChange={v=>{if(!v)setSelected(null);}}><SheetContent className="detail-sheet"><SheetHeader><SheetTitle>账号信息</SheetTitle><SheetDescription>本机配置；检查节奏由订阅后台决定，真实监控待接入。</SheetDescription></SheetHeader>{selectedSource && <div className="detail-body"><div className="detail-author"><div><strong>{selectedSource.name}</strong><div className="detail-platforms"><PlatformMark platform={selectedSource.platform} /></div></div><Badge variant="outline">{selectedSource.mode==="snapshot" ? "历史样本" : selectedSource.mode==="demo" ? "演示" : selectedSource.stableId ? "待接入" : "待核验"}</Badge></div><dl className="record-metadata"><div><dt>账号 ID</dt><dd>{selectedSource.stableId ?? "待核验"}</dd></div>{selectedSource.discovery && <div><dt>发现路径</dt><dd>{selectedSource.discovery}</dd></div>}{selectedSource.url && <div><dt>公开链接</dt><dd>{safeUrl(selectedSource.url) ? <a className="source-link" href={safeUrl(selectedSource.url)!} target="_blank" rel="noopener noreferrer">打开账号主页</a> : selectedSource.url}</dd></div>}</dl></div>}</SheetContent></Sheet>
  </div>;
}
