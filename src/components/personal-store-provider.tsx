"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { subscribeAuthChanges } from "@/lib/auth-events";
import { PersonalStoreContext, type WorkspaceStore } from "@/lib/store";
import { personalStore, type PersonalState, type PersonalMutation } from "@/lib/personal-state";

export function PersonalStoreProvider({ initialState, children }: { initialState: PersonalState; children: React.ReactNode }) {
  const [store, setStore] = useState(() => personalStore(initialState));
  const [identityChanged, setIdentityChanged] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const active = useRef(true), pending = useRef(new Set<string>()), revision = useRef(0);
  const userId = initialState.userId;
  useEffect(() => {
    active.current = true;
    const controller = new AbortController();
    const unsubscribe = subscribeAuthChanges(() => { setIdentityChanged(true); window.location.reload(); });
    let fetching = false;
    async function sync() {
      if (document.visibilityState === "hidden" || fetching || pending.current.size) return;
      const version = revision.current;
      fetching = true;
      try {
        const response = await fetch("/api/personal", { cache: "no-store", signal: controller.signal, headers: { "X-Workspace-User": userId } });
        if (response.status === 401) { window.location.replace("/login"); return; }
        if (response.status === 409) { window.location.reload(); return; }
        if (!response.ok) throw new Error();
        const data: PersonalState = await response.json();
        if (data.userId !== userId) { window.location.reload(); return; }
        if (active.current && revision.current === version && !pending.current.size) {
          setStore(previous => JSON.stringify([previous.favorites, previous.readMessages]) === JSON.stringify([data.favorites, data.readMessages]) ? previous : personalStore(data));
          setError(null);
        }
      } catch { if (active.current && !controller.signal.aborted) setError("云端同步暂时中断，正在显示已加载的收藏。"); }
      finally { fetching = false; }
    }
    const timer = setInterval(sync, 15000);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("focus", sync);
    return () => { active.current = false; unsubscribe(); controller.abort(); clearInterval(timer); document.removeEventListener("visibilitychange", sync); window.removeEventListener("focus", sync); };
  }, [userId]);
  const mutate = useCallback(async (input: PersonalMutation) => {
    const key = `${input.field}:${input.id}`;
    if (pending.current.has(key)) return "正在保存，请稍候。";
    pending.current.add(key); revision.current++;
    try {
      const response = await fetch("/api/personal", { method: "POST", headers: { "Content-Type": "application/json", "X-Workspace-User": userId }, body: JSON.stringify(input) });
      if (response.status === 401) { window.location.replace("/login"); return "请重新登录。"; }
      if (response.status === 409) { window.location.reload(); return "账号已切换，正在重新加载。"; }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "云端保存失败，请重试。");
      if (data.userId !== userId) { window.location.reload(); return "账号已切换，正在重新加载。"; }
      if (!active.current) return null;
      setStore(previous => input.field === "saved"
        ? { ...previous, favorites: input.value ? [...new Set([...previous.favorites, input.id])] : previous.favorites.filter(id => id !== input.id) }
        : { ...previous, readMessages: [...new Set([...previous.readMessages, input.id])] });
      setError(null);
      return null;
    } catch (e) { const message = e instanceof Error ? e.message : "云端保存失败，请重试。"; if (active.current) setError(message); return message; }
    finally { pending.current.delete(key); revision.current++; }
  }, [userId]);
  const value = useMemo<WorkspaceStore>(() => ({ store, storageError: error, setFavorite: (id, saved) => mutate({ id, field: "saved", value: saved }), markRead: id => mutate({ id, field: "read", value: true }) }), [store, error, mutate]);
  if (identityChanged) return <main className="access-page" aria-busy="true">正在切换账号…</main>;
  return <PersonalStoreContext.Provider value={value}>{children}</PersonalStoreContext.Provider>;
}
