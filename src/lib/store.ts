"use client";

import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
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
const noSubscription = () => () => {};

export type WorkspaceStore = {
  store: Store;
  storageError: string | null;
  setFavorite: (id: string, saved: boolean) => Promise<string | null>;
  markRead: (id: string) => Promise<string | null>;
};
export const PersonalStoreContext = createContext<WorkspaceStore | null>(null);
export function useDemoStore(): WorkspaceStore {
  const personal = useContext(PersonalStoreContext);
  // Personal mode does not subscribe to or read the shared legacy localStorage key.
  const local = useSyncExternalStore(personal ? noSubscription : subscribe, personal ? serverSnapshot : read, serverSnapshot);
  const parsed = useMemo(() => local === UNAVAILABLE ? { ...parseStore(null), error: "本机存储不可用。" } : parseStore(local), [local]);
  const saveLocal = (next: Store) => {
    if (parsed.error) return parsed.error;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); window.dispatchEvent(new Event(CHANGE_EVENT)); return null; }
    catch { return "本机保存失败，请重试。"; }
  };
  return personal ?? {
    store: parsed.value, storageError: parsed.error,
    setFavorite: async (id, saved) => { const latest = parseStore(read()); if (latest.error) return latest.error; return saveLocal({ ...latest.value, favorites: saved ? [...new Set([...latest.value.favorites, id])] : latest.value.favorites.filter(x => x !== id) }); },
    markRead: async id => { const latest = parseStore(read()); if (latest.error) return latest.error; return saveLocal({ ...latest.value, readMessages: [...new Set([...latest.value.readMessages, id])] }); },
  };
}
