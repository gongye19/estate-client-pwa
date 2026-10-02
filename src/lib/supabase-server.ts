import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export async function supabaseForUser(url: string, publishableKey: string) {
  const jar = await cookies();
  return createServerClient(url,publishableKey,{ cookies: {
    getAll: () => jar.getAll(),
    setAll: updates => { for (const { name,value,options } of updates) jar.set(name,value,options); },
  } });
}

export function supabaseAdmin(url: string, secretKey: string) {
  return createClient(url,secretKey,{ auth: { persistSession: false, autoRefreshToken: false } });
}
