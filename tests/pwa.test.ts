import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

test("PWA offline fallback never stores workspace HTML or intercepts API writes",async()=>{
  const handlers: Record<string,(event:unknown)=>void>={};
  const cached:string[]=[];
  const offline=new Response("离线提示");
  let connected=true,responded:Promise<Response>|null=null;
  const context={
    self:{location:{origin:"https://estate.example"},clients:{claim:async()=>{}},addEventListener:(name:string,callback:(event:unknown)=>void)=>{handlers[name]=callback;}},
    caches:{open:async()=>({addAll:async(paths:string[])=>cached.push(...paths)}),match:async(path:string)=>path==="/offline.html"?offline.clone():undefined,keys:async()=>[],delete:async()=>true},
    fetch:async()=>{if(!connected)throw new Error("network unavailable");return new Response("private workspace");},URL,Response,
  };
  runInNewContext(readFileSync(new URL("../public/sw.js",import.meta.url),"utf8"),context);
  let installing:Promise<unknown>|undefined;
  handlers.install({waitUntil:(promise:Promise<unknown>)=>{installing=promise;}});await installing;
  assert.ok(cached.includes("/offline.html"));
  assert.ok(cached.every(path=>path==="/offline.html"||path.startsWith("/icons/")));
  const dispatch=async(path:string,method="GET",mode="navigate"):Promise<Response|null>=>{
    responded=null;
    handlers.fetch({request:{url:`https://estate.example${path}`,method,mode},respondWith:(promise:Promise<Response>)=>{responded=promise;}});
    return responded;
  };
  assert.equal(await (await dispatch("/leads"))!.text(),"private workspace");
  assert.ok(!cached.includes("/leads"));
  connected=false;
  assert.equal(await (await dispatch("/favorites"))!.text(),"离线提示");
  assert.equal(await dispatch("/api/monitor","GET","cors"),null);
  assert.equal(await dispatch("/api/monitor","POST","cors"),null);
});
