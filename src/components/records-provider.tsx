"use client";

import { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { type RecordItem } from "@/lib/domain";
import { reconcileMonitor, type MonitorSnapshot } from "@/lib/monitor-state";

const RecordItemsContext = createContext<RecordItem[] | null>(null);
const RecordsContext = createContext<(MonitorSnapshot & {
  error: string | null;
  refreshing: boolean;
  mutate: (input: Record<string,string>) => Promise<string | null>;
}) | null>(null);

export function RecordsProvider({ initialSnapshot, userId, children }: { initialSnapshot: MonitorSnapshot; userId?: string; children: React.ReactNode }) {
  const [snapshot,setSnapshot]=useState(initialSnapshot);
  const [error,setError]=useState<string|null>(null);
  const [refreshing,setRefreshing]=useState(false);
  const mutating=useRef(false);
  const apply=useCallback((data:MonitorSnapshot)=>{setSnapshot(previous=>reconcileMonitor(previous,data));setError(null);},[]);
  useEffect(()=>{
    let cancelled=false,fetching=false,etag:string|null=null;
    const controller=new AbortController();
    async function refresh(){
      if(document.visibilityState==="hidden"||fetching)return;
      fetching=true;
      try{
        const response=await fetch("/api/monitor",{cache:"no-store",signal:controller.signal,headers:{...(etag?{"If-None-Match":etag}:{}),...(userId?{"X-Workspace-User":userId}:{})}});
        if(response.status===401){window.location.replace("/login");return;}
        if(response.status===409){window.location.reload();return;}
        if(response.status===304){if(!cancelled)startTransition(()=>setError(null));return;}
        if(!response.ok)throw new Error();
        const data:MonitorSnapshot=await response.json();
        etag=response.headers.get("ETag");
        if(!cancelled)startTransition(()=>apply(data));
      }catch{if(!cancelled)setError("更新连接暂时中断，已加载的消息可继续查看。");}
      finally{fetching=false;}
    }
    // The initial server snapshot includes status, so it needs no duplicate fetch on mount.
    const timer=setInterval(refresh,5000);
    document.addEventListener("visibilitychange",refresh);
    return()=>{cancelled=true;controller.abort();clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
  },[apply,userId]);
  const mutate=useCallback(async(input:Record<string,string>)=>{
    if(mutating.current)return "操作正在处理中。";
    mutating.current=true;setRefreshing(true);
    try{const response=await fetch("/api/monitor",{method:"POST",headers:{"Content-Type":"application/json",...(userId?{"X-Workspace-User":userId}:{})},body:JSON.stringify(input)});if(response.status===401){window.location.replace("/login");return "请重新登录。";}if(response.status===409){window.location.reload();return "账号已切换。";}const data=await response.json();if(!response.ok)throw new Error(data.error??"操作未完成。");apply(data);return null;}
    catch(e){const message=e instanceof Error?e.message:"操作未完成，请重试。";setError(message);return message;}
    finally{mutating.current=false;setRefreshing(false);}
  },[apply,userId]);
  const value=useMemo(()=>({...snapshot,error,refreshing,mutate}),[snapshot,error,refreshing,mutate]);
  return <RecordsContext.Provider value={value}><RecordItemsContext.Provider value={snapshot.records}>{children}</RecordItemsContext.Provider></RecordsContext.Provider>;
}

export function useRecordItems() {
  const value=useContext(RecordItemsContext);
  if(!value)throw new Error("看板数据未加载");
  return value;
}
export function useRecords() {
  const value = useContext(RecordsContext);
  if (!value) throw new Error("看板数据未加载");
  return value;
}
