"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { appendUnique, customerIntents, type RecordItem } from "@/lib/domain";
import { REPLAY_RECORDS } from "@/lib/demo-fixtures";

const RecordsContext = createContext<{
  records: RecordItem[]; customers: ReturnType<typeof customerIntents>;
  cursor: number; playing: boolean; toggleReplay: () => void; resetReplay: () => void;
} | null>(null);

export function RecordsProvider({ initialRecords, children }: { initialRecords: RecordItem[]; children: React.ReactNode }) {
  const [cursor,setCursor] = useState(0);
  const [playing,setPlaying] = useState(false);
  useEffect(() => {
    if (!playing || cursor >= REPLAY_RECORDS.length) return;
    const timer = setTimeout(() => { setCursor(cursor + 1); if (cursor + 1 === REPLAY_RECORDS.length) setPlaying(false); },4000);
    return () => clearTimeout(timer);
  },[playing,cursor]);
  const records = useMemo(() => appendUnique(initialRecords,REPLAY_RECORDS.slice(0,cursor)),[initialRecords,cursor]);
  const customers = useMemo(() => customerIntents(records),[records]);
  return <RecordsContext.Provider value={{ records, customers, cursor, playing, toggleReplay: () => setPlaying(!playing), resetReplay: () => { setPlaying(false);setCursor(0); } }}>{children}</RecordsContext.Provider>;
}

export function useRecords() {
  const value = useContext(RecordsContext);
  if (!value) throw new Error("看板数据未加载");
  return value;
}
