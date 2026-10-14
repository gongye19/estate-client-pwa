import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { authConfig, authEnabled } from "../src/lib/auth-config.ts";
import { personalMutation, personalSources } from "../src/lib/personal-state.ts";
import { INITIAL_SOURCES } from "../src/lib/domain.ts";

test("personal auth is explicit and refuses missing credentials or RLS-bypassing keys", () => {
  assert.equal(authEnabled({}), false);
  assert.equal(authEnabled({ AUTH_ENABLED: "1", DEMO_PUBLIC_ACCESS: "1" }), true);
  assert.throws(() => authConfig({}), /尚未配置/);
  assert.throws(() => authConfig({ SUPABASE_URL: "https://test.supabase.co", SUPABASE_PUBLISHABLE_KEY: "sb_secret_do-not-use" }), /公开密钥/);
  const secretJwt = `e30.${Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url")}.sig`;
  assert.throws(() => authConfig({ SUPABASE_URL: "https://test.supabase.co", SUPABASE_PUBLISHABLE_KEY: secretJwt }), /公开密钥/);
  assert.throws(() => authConfig({ SUPABASE_URL: "http://test.supabase.co", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test" }), /地址/);
  assert.deepEqual(authConfig({ SUPABASE_URL: "https://test.supabase.co", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test" }), { url: "https://test.supabase.co", key: "sb_publishable_test" });
});

test("personal mutations only accept bounded message properties and monitors default to empty", () => {
  assert.equal(personalMutation({ id: "x", field: "owner", value: true }), null);
  assert.equal(personalMutation({ id: "x", field: "read", value: false }), null);
  assert.equal(personalMutation({ id: "x".repeat(501), field: "saved", value: true }), null);
  assert.equal(personalMutation({ id: "x\n", field: "saved", value: true }), null);
  assert.deepEqual(personalMutation({ id: "x", field: "saved", value: false, user_id: "attacker" }), { id: "x", field: "saved", value: false });
  assert.deepEqual(personalSources(INITIAL_SOURCES, new Set()), []);
  assert.equal(personalSources(INITIAL_SOURCES, new Set([`${INITIAL_SOURCES[0].platform}:${INITIAL_SOURCES[0].stableId}`])).length, 1);
});

test("database RLS isolates favorites, reads and monitors even for direct API clients", async () => {
  const db = new PGlite();
  const a = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", b = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth, public to authenticated, anon; grant execute on function auth.uid() to authenticated, anon;
      insert into auth.users values ('${a}'),('${b}');`);
    await db.exec(readFileSync(new URL("../supabase/migrations/20261014135101_personal_workspace.sql", import.meta.url), "utf8"));
    const asUser = async (id: string) => { await db.exec(`reset role; set role authenticated; set request.jwt.claim.sub='${id}';`); };
    await asUser(a);
    await db.query("select public.set_personal_message('m1',true,null)");
    await db.query("select public.set_personal_message('m2',true,null)");
    await db.query("select public.set_personal_message('m1',null,true)");
    await db.query("insert into public.personal_monitors(platform,stable_id) values('xhs','sale-account')");
    await asUser(b);
    assert.equal((await db.query("select * from public.personal_messages")).rows.length, 0);
    assert.equal((await db.query("select * from public.personal_monitors")).rows.length, 0);
    await assert.rejects(db.query(`insert into public.personal_messages(user_id,message_id,saved) values('${a}','stolen',true)`), /row-level security/);
    await assert.rejects(db.query(`insert into public.personal_monitors(user_id,platform,stable_id) values('${a}','xhs','stolen')`), /row-level security/);
    await db.query("select public.set_personal_message('m1',true,null)");
    await db.query("delete from public.personal_monitors where stable_id='sale-account'");
    await db.query("delete from public.personal_messages where message_id='m2'");
    await asUser(a);
    assert.equal((await db.query("select * from public.personal_monitors")).rows.length, 1);
    assert.equal((await db.query("select * from public.personal_messages where message_id='m2'")).rows.length, 1);
    await assert.rejects(db.query(`update public.personal_messages set user_id='${b}' where message_id='m2'`), /row-level security/);
    // Phone 1 removes a favorite; a later read update from phone 2 must not resurrect it.
    await db.query("select public.set_personal_message('m1',false,null)");
    await db.query("select public.set_personal_message('m1',null,true)");
    const row = (await db.query("select saved,is_read from public.personal_messages where message_id='m1'")).rows[0];
    assert.deepEqual(row, { saved: false, is_read: true });
    // Both accounts may save the same public message without sharing state.
    await asUser(b);
    assert.deepEqual((await db.query("select saved,is_read from public.personal_messages where message_id='m1'")).rows[0], { saved: true, is_read: false });
    await db.exec("reset role; set role anon; reset request.jwt.claim.sub;");
    await assert.rejects(db.query("select * from public.personal_messages"), /permission denied/);
    await assert.rejects(db.query("select public.set_personal_message('m1',true,null)"), /permission denied/);
  } finally { await db.close(); }
});
