import "server-only";
import { authConfig, authEnabled } from "./auth-config";
import { supabaseForUser } from "./supabase-server";

export async function workspaceSession() {
  if (!authEnabled()) return null;
  const { url, key } = authConfig();
  const client = await supabaseForUser(url, key);
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  return { client, user: { id: data.user.id, email: data.user.email ?? "已登录" } };
}
