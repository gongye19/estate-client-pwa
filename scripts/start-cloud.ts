import { spawn, spawnSync } from "node:child_process";
import { existsSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { importBootstrap } from "../src/lib/collector/bootstrap.ts";
import { authConfig, authEnabled } from "../src/lib/auth-config.ts";
import { accessReady, accessRequired } from "../src/lib/workspace-access.ts";

const database=process.env.COLLECTOR_DB_PATH??"/data/collector.sqlite";
if(importBootstrap(database,join(dirname(database),"initial-collector.sqlite")))console.log("真实采集数据及预算账本已导入。");
const initialIntent=join(dirname(database),"initial-intent.json");
if(existsSync(initialIntent)){
  const imported=spawnSync(process.execPath,["--experimental-strip-types","scripts/transfer-intent.ts","import",initialIntent],{env:{...process.env,COLLECTOR_DB_PATH:database},stdio:"inherit"});
  if(imported.status!==0)throw new Error("已验证分类结果导入失败，停止启动。");
  renameSync(initialIntent,`${initialIntent}.imported`);
}
if(authEnabled())authConfig();
else if(accessRequired()&&!accessReady())throw new Error("请先配置工作区访问保护，或明确启用公开展示。");
const env={...process.env,HOSTNAME:"0.0.0.0",PORT:process.env.PORT??"3000"};
const children=[spawn(process.execPath,["server.js"],{env,stdio:"inherit"})];
if((process.env.MONITOR_ENABLED==="1"&&process.env.TREG_TOKEN)||process.env.INTENT_ENABLED==="1")children.push(spawn(process.execPath,["--experimental-strip-types","scripts/monitor.ts"],{env,stdio:"inherit"}));
let stopping=false,exitCode=0;
function stop(code:number){
  if(stopping)return;stopping=true;exitCode=code;
  for(const child of children)child.kill("SIGTERM");
  const timer=setTimeout(()=>{for(const child of children)child.kill("SIGKILL");},100000);timer.unref();
}
for(const child of children){
  child.on("error",()=>stop(1));
  child.on("exit",code=>{if(!stopping)stop(code??1);if(children.every(p=>p.exitCode!==null||p.signalCode!==null))process.exit(exitCode);});
}
process.on("SIGTERM",()=>stop(0));process.on("SIGINT",()=>stop(0));
