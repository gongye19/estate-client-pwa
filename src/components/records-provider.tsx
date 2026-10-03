"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { type RecordItem } from "@/lib/domain";
import type { MonitorStatus } from "@/lib/collector/types";

const RecordsContext = createContext<{
  records: RecordItem[];
  status: MonitorStatus | null;
  error: string | null;
  refreshing: boolean;
  mutate: (input: Record<string,string>) => Promise<string | null>;
} | null>(null);

export function RecordsProvider({ initialRecords, children }: { initialRecords: RecordItem[]; children: React.ReactNode }) {
  const [records,setRecords]=useState(initialRecords);
  const [status,setStatus]=useState<MonitorStatus|null>(null);
  const [error,setError]=useState<string|null>(null);
  const [refreshing,setRefreshing]=useState(false);
  const apply=useCallback((data:{records:RecordItem[];status:MonitorStatus})=>{setRecords(data.records);setStatus(data.status);setError(null);},[]);
  useEffect(()=>{
    let cancelled=false;
    async function refresh(){
      if(document.visibilityState==="hidden")return;
      try{const response=await fetch("/api/monitor",{cache:"no-store"});if(response.status===401){window.location.replace("/login");return;}if(!response.ok)throw new Error();const data=await response.json();if(!cancelled)apply(data);}
      catch{if(!cancelled)setError("更新连接暂时中断，已加载的消息可继续查看。");}
    }
    void refresh();const timer=setInterval(refresh,5000);
    document.addEventListener("visibilitychange",refresh);
    return()=>{cancelled=true;clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
  },[apply]);
  async function mutate(input:Record<string,string>){
    if(refreshing)return "操作正在处理中。";
    setRefreshing(true);
    try{const response=await fetch("/api/monitor",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input)});const data=await response.json();if(!response.ok)throw new Error(data.error??"操作未完成。");apply(data);return null;}
    catch(e){const message=e instanceof Error?e.message:"操作未完成，请重试。";setError(message);return message;}
    finally{setRefreshing(false);}
  }
  return <RecordsContext.Provider value={{ records,status,error,refreshing,mutate }}>{children}</RecordsContext.Provider>;
}

export function useRecords() {
  const value = useContext(RecordsContext);
  if (!value) throw new Error("看板数据未加载");
  return value;
}
