"use client";

import { useMemo, useSyncExternalStore } from "react";
import { parseStore, type Store } from "./domain";

const STORAGE_KEY = "estate-client-demo-v1";
const CHANGE_EVENT = "estate-client-store-change";
const UNAVAILABLE = "storage-unavailable";

function subscribe(listener: () => void) {
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => { window.removeEventListener(CHANGE_EVENT, listener); window.removeEventListener("storage", listener); };
}
function read() {
  try { return window.localStorage.getItem(STORAGE_KEY); } catch { return UNAVAILABLE; }
}
function serverSnapshot() { return null; }

export function useDemoStore() {
  const raw = useSyncExternalStore(subscribe, read, serverSnapshot);
  const { value, error } = useMemo(() => raw === UNAVAILABLE
    ? { ...parseStore(null), error: "浏览器无法访问本机存储。收藏和来源设置无法保存，请允许本站存储后重试。" }
    : parseStore(raw), [raw]);

  function save(next: Store): string | null {
    if (error) return error;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGE_EVENT));
      return null;
    } catch { return "本机保存失败，修改未写入。请检查浏览器存储空间后重试。"; }
  }
  return { store: value, save, storageError: error };
}
