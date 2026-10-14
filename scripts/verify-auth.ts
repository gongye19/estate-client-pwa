/** Controlled integration check: real Next routes + Supabase SDK cookies, no cloud/API charges. */
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { createServer } from "node:net";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
const root = process.cwd(), temporary = mkdtempSync(join(tmpdir(), "estate-auth-"));
const processes: ChildProcess[] = [];
let logs = "";
async function port() {
  const server = createServer(); server.listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address !== "string");
  await new Promise<void>(resolve => server.close(() => resolve())); return address.port;
}
function start(args: string[], env: NodeJS.ProcessEnv) {
  const child = spawn(process.execPath, args, { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });
  processes.push(child);
  child.stdout?.on("data", data => { logs = (logs + data).slice(-8000); });
  child.stderr?.on("data", data => { logs = (logs + data).slice(-8000); });
  return child;
}
try {
  const [appPort, fixturePort] = await Promise.all([port(), port()]);
  const origin = `http://127.0.0.1:${appPort}`, database = join(temporary, "collector.sqlite");
  const env = { ...process.env, AUTH_ENABLED: "1", AUTH_EMAIL_VERIFICATION: "0", RAILWAY_PROJECT_ID: "", APP_URL: origin, DEMO_PUBLIC_ACCESS: "0", REQUIRE_ACCESS_PASSWORD: "1", DEMO_ACCESS_PASSWORD: "", DEMO_SESSION_SECRET: "",
    SUPABASE_URL: "https://supabase.fixture.invalid", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
    MONITOR_ENABLED: "0", INTENT_ENABLED: "0", INTENT_API_KEY: "", TREG_TOKEN: "", TREG_BIN: join(temporary, "disabled-treg"),
    COLLECTOR_TOTAL_USD: "0.000001", COLLECTOR_DB_PATH: database, TEST_SUPABASE_PORT: String(fixturePort),
  };
  start(["tests/fixtures/auth-service.mjs"], env);
  const server = start(["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(appPort)], { ...env, NODE_OPTIONS: `--import ${resolve("tests/fixtures/auth-fetch.mjs")}` });
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error("Verification server exited");
    try { if ((await fetch(`${origin}/api/health`)).ok) { ready = true; break; } } catch { /* Starting. */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, "Next server did not become ready");
  class Browser {
    cookies = new Map<string, string>();
    async call(path: string, data?: unknown, options: { origin?: string; user?: string } = {}) {
      const response = await fetch(origin + path, { redirect: "manual", headers: {
        Origin: options.origin ?? origin, Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
        "Content-Type": "application/json", ...(options.user ? { "X-Workspace-User": options.user } : {}),
      }, ...(data === undefined ? {} : { method: "POST", body: JSON.stringify(data) }) });
      for (const header of response.headers.getSetCookie()) {
        const cookie = header.split(";", 1)[0], split = cookie.indexOf("=");
        if (split > 0) this.cookies.set(cookie.slice(0, split), cookie.slice(split + 1));
      }
      const raw = await response.text();
      return { status: response.status, body: raw.startsWith("{") ? JSON.parse(raw) : raw, headers: response.headers };
    }
    login(email: string) { return this.call("/api/auth", { action: "login", email, password: "Controlled-test-only-2026!" }); }
  }
  const anon = new Browser(), a = new Browser(), a2 = new Browser(), b = new Browser();
  for (const path of ["/api/personal", "/api/monitor"]) assert.equal((await anon.call(path)).status, 401);
  assert.equal((await anon.call("/leads")).status, 307);
  const login = await anon.call("/login"); assert.equal(login.status, 200); assert.ok(!login.body.includes(">忘记密码<"));
  assert.equal((await anon.call("/api/auth", { action: "recover", email: "a@example.invalid" })).status, 503);
  assert.equal((await anon.call("/api/auth", { action: "login", email: "a@example.invalid", password: "x" }, { origin: "https://attacker.invalid" })).status, 403);
  assert.equal((await anon.call("/api/auth", { action: "login", email: "invalid", password: "x" })).status, 400);
  for (const [client, email] of [[a, "a@example.invalid"], [a2, "a@example.invalid"], [b, "b@example.invalid"]] as const) assert.equal((await client.login(email)).body.ok, true);
  const uid = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  assert.deepEqual((await a.call("/api/personal")).body.favorites, []);
  assert.equal((await a.call("/api/personal", { id: "comment", field: "saved", value: true })).status, 200);
  assert.deepEqual((await a2.call("/api/personal")).body.favorites, ["comment"]);
  assert.deepEqual((await b.call("/api/personal")).body.favorites, []);
  await a.call("/api/personal", { id: "comment", field: "saved", value: false });
  await a2.call("/api/personal", { id: "comment", field: "read", value: true });
  const state = (await a.call("/api/personal")).body;
  assert.deepEqual(state.favorites, []); assert.deepEqual(state.readMessages, ["comment"]);
  assert.equal((await a.call("/api/personal", { id: "comment", field: "saved", value: true }, { user: "other-account" })).status, 409);
  assert.equal((await a.call("/api/monitor", { action: "refresh" }, { user: "other-account" })).status, 409);
  assert.equal((await a.call("/api/personal", { id: "comment", field: "saved", value: true }, { origin: "https://attacker.invalid" })).status, 403);
  const snapshot = (await a.call("/api/monitor")).body;
  assert.deepEqual(snapshot.status.sources, []);
  const account = snapshot.status.directory[0]; assert.ok(account);
  const added = await a.call("/api/monitor", { action: "add", platform: account.platform, stableId: account.stableId });
  assert.equal(added.status, 200); assert.equal(added.body.status.sources.length, 1);
  const source = added.body.status.sources[0];
  assert.deepEqual((await b.call("/api/monitor")).body.status.sources, []);
  await b.call("/api/monitor", { action: "remove", id: source.id });
  assert.equal((await a.call("/api/monitor")).body.status.sources.length, 1);
  assert.deepEqual((await a.call("/api/monitor", { action: "remove", id: source.id })).body.status.sources, []);
  const html = await a.call("/leads"); assert.equal(html.status, 200); assert.ok(html.body.includes("a@example.invalid"));
  assert.match(html.headers.get("cache-control") ?? "", /no-store/);
  assert.equal((await a.call("/api/auth", { action: "logout" }, { user: uid })).status, 200);
  assert.equal((await a.call("/api/personal")).status, 401);
  const db = new DatabaseSync(database, { readOnly: true });
  try { assert.equal(db.prepare("select count(*) as n from calls").get()?.n, 0); } finally { db.close(); }
  console.log("Auth integration passed: cookies, SSR, CSRF, cross-device state, user isolation, personal pools, stale tabs and logout; 0 collection calls. Controlled transport; cloud verification is still separate.");
} catch (error) {
  console.error(error); console.error(logs); process.exitCode = 1;
} finally {
  await Promise.all(processes.map(async child => {
    if (child.exitCode !== null) return;
    const exited = once(child, "exit"); child.kill("SIGTERM");
    const timer = setTimeout(() => child.kill("SIGKILL"), 3000);
    await exited; clearTimeout(timer);
  }));
  rmSync(temporary, { recursive: true, force: true });
}
