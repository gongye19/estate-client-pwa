"use client";

import {RefreshCw} from "lucide-react";
import {Button} from "./ui/button";
import {Popover,PopoverContent,PopoverTrigger} from "./ui/popover";
import {useRecords} from "./records-provider";
import {formatTime} from "./record-detail";

export function MonitorActivity(){
  const {records,status,error,refreshing,mutate}=useRecords();
  const busy=refreshing||status.running>0;
  const notice=error??status.notice;
  const label=error?"连接中断":busy?"正在更新":notice?"更新暂停":status.lastCollectedAt?"已同步":"等待更新";
  const tone=error?"error":busy?"working":notice?"paused":status.lastCollectedAt?"ready":"idle";
  return <div className="monitor-toolbar">
    <span className="monitor-updated">{status.lastCollectedAt?`采集于 ${formatTime(status.lastCollectedAt)}`:"尚未采集"}</span>
    <Popover><PopoverTrigger asChild><Button variant="ghost" size="sm" className="monitor-status-trigger" aria-label={`查看采集状态：${label}`}><span className="monitor-status-dot" data-tone={tone} aria-hidden="true"/>{label}</Button></PopoverTrigger><PopoverContent align="end" className="monitor-status-popover"><h2>采集状态</h2>{notice&&<p className="monitor-status-notice" role="status">{notice}</p>}<dl><div><dt>上次采集</dt><dd>{status.lastCollectedAt?formatTime(status.lastCollectedAt):"尚未采集"}</dd></div><div><dt>收录内容</dt><dd>{records.length} 条</dd></div><div><dt>等待更新</dt><dd>{status.pending} 项</dd></div></dl><p className="monitor-status-footnote">已收录的消息和收藏可继续查看。</p></PopoverContent></Popover>
    <Button variant="outline" size="sm" className="monitor-refresh" disabled={busy} onClick={()=>void mutate({action:"refresh"})} aria-label="更新消息"><RefreshCw className={busy?"animate-spin":""} aria-hidden="true"/><span>更新</span></Button>
  </div>;
}
