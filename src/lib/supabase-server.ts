import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { appOrigin } from "./workspace-access";
import { cookies } from "next/headers";

export async function supabaseForUser(url: string, publishableKey: string) {
  const jar = await cookies();
  return createServerClient(url,publishableKey,{ cookieOptions: { httpOnly: true, sameSite: "lax", secure: appOrigin()?.startsWith("https://") ?? false }, cookies: {
    getAll: () => jar.getAll(),
    setAll: updates => {
      try { for (const { name,value,options } of updates) jar.set(name,value,options); }
      catch { /* Server Components are read-only; proxy refreshes the session cookies. */ }
    },
  } });
}

export function supabaseAdmin(url: string, secretKey: string) {
  return createClient(url,secretKey,{ auth: { persistSession: false, autoRefreshToken: false } });
}
