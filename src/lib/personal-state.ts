import type { SupabaseClient } from "@supabase/supabase-js";
import type { Store, Source } from "./domain.ts";

export type PersonalState = { userId: string; favorites: string[]; readMessages: string[] };
export type PersonalMutation = { id: string; field: "saved" | "read"; value: boolean };
export function personalMutation(input: unknown): PersonalMutation | null {
  if (!input || typeof input !== "object") return null;
  const p = input as Record<string, unknown>;
  if (typeof p.id !== "string" || !p.id.length || p.id.length > 500 || /[\x00-\x1f]/.test(p.id) || !["saved", "read"].includes(String(p.field)) || typeof p.value !== "boolean" || (p.field === "read" && !p.value)) return null;
  return { id: p.id, field: p.field as "saved" | "read", value: p.value };
}
export async function personalState(client: SupabaseClient, userId: string): Promise<PersonalState> {
  const favorites: string[] = [], readMessages: string[] = [];
  // PostgREST caps individual responses. Paginate so large collections remain complete.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from("personal_messages").select("message_id,saved,is_read").eq("user_id", userId).order("saved_at").order("message_id").range(from, from + 999);
    if (error) throw new Error("无法读取云端收藏，请稍后重试。");
    for (const row of data) { if (row.saved) favorites.push(row.message_id); if (row.is_read) readMessages.push(row.message_id); }
    if (data.length < 1000) break;
  }
  return { userId, favorites, readMessages };
}
export async function personalSourceKeys(client: SupabaseClient, userId: string) {
  const keys = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from("personal_monitors").select("platform,stable_id").eq("user_id", userId).order("platform").order("stable_id").range(from, from + 999);
    if (error) throw new Error("无法读取个人监控池。");
    for (const row of data) keys.add(`${row.platform}:${row.stable_id}`);
    if (data.length < 1000) return keys;
  }
}
export function personalSources(sources: Source[], keys: Set<string>) {
  return sources.filter(source => source.stableId && keys.has(`${source.platform}:${source.stableId}`));
}
export function personalStore(state: PersonalState): Store {
  return { sources: [], tags: {}, favorites: state.favorites, readMessages: state.readMessages };
}
