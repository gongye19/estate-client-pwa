import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { ACCESS_AGE, accessRequired, allowCloudRequest, createAccessSession, passwordMatches, validAccessSession } from "../src/lib/workspace-access.ts";
import { importBootstrap } from "../src/lib/collector/bootstrap.ts";

test("public access requires an explicit opt-in and missing cloud credentials still fail closed",()=>{
  assert.equal(accessRequired({RAILWAY_PROJECT_ID:"cloud"}),true);
  assert.equal(accessRequired({RAILWAY_PROJECT_ID:"cloud",DEMO_PUBLIC_ACCESS:"0"}),true);
  assert.equal(accessRequired({RAILWAY_PROJECT_ID:"cloud",DEMO_PUBLIC_ACCESS:"true"}),true);
  assert.equal(accessRequired({RAILWAY_PROJECT_ID:"cloud",DEMO_ACCESS_PASSWORD:"secret",DEMO_PUBLIC_ACCESS:"1"}),false);
  assert.equal(accessRequired({DEMO_ACCESS_PASSWORD:"secret"}),true);
  assert.equal(accessRequired({}),false);
});

test("workspace access rejects wrong passwords, tampered/expired sessions and cross-origin writes",()=>{
  const now=Date.now(),token=createAccessSession("session-secret",now);
  assert.ok(passwordMatches("correct","correct"));assert.ok(!passwordMatches("wrong","correct"));assert.ok(!passwordMatches("",""));
  assert.ok(validAccessSession(token,"session-secret",now));
  assert.ok(!validAccessSession(token,"other-secret",now));
  assert.ok(!validAccessSession(token+"x","session-secret",now));
  assert.ok(!validAccessSession(token,"session-secret",now+ACCESS_AGE*1000+1));
  assert.ok(allowCloudRequest("estate.example",null,false,"https://estate.example"));
  assert.ok(allowCloudRequest("estate.example","https://estate.example",true,"https://estate.example"));
  assert.ok(!allowCloudRequest("estate.example","https://attacker.example",true,"https://estate.example"));
  assert.ok(!allowCloudRequest("attacker.example",null,false,"https://estate.example"));
  assert.ok(!allowCloudRequest("estate.example",null,false,"http://estate.example"));
});
test("cloud import preserves the paid-call ledger and never overwrites an active collector",()=>{
  const dir=mkdtempSync(join(tmpdir(),"estate-import-")),initial=join(dir,"initial.sqlite"),target=join(dir,"collector.sqlite");
  try{
    const source=new DatabaseSync(initial);
    source.exec("CREATE TABLE records(id); CREATE TABLE calls(charged); CREATE TABLE jobs(id); CREATE TABLE settings(key,value); INSERT INTO records VALUES ('real-message'); INSERT INTO calls VALUES (250000);");source.close();
    assert.ok(importBootstrap(target,initial));assert.equal(importBootstrap(target,initial),false);
    const imported=new DatabaseSync(target);assert.equal(imported.prepare("SELECT SUM(charged) AS n FROM calls").get()?.n,250000);imported.close();
    const another=new DatabaseSync(initial);another.exec("CREATE TABLE records(id);CREATE TABLE calls(charged);CREATE TABLE jobs(id);CREATE TABLE settings(key,value)");another.close();
    assert.throws(()=>importBootstrap(target,initial),/拒绝覆盖/);
    const preserved=new DatabaseSync(target);assert.equal(preserved.prepare("SELECT COUNT(*) AS n FROM records").get()?.n,1);preserved.close();
  }finally{rmSync(dir,{recursive:true,force:true});}
});
