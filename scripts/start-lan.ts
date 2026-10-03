import { networkInterfaces } from "node:os";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { isPrivateIPv4 } from "../src/lib/collector/request.ts";

if(!existsSync(".next/BUILD_ID"))throw new Error("请先运行 npm run build。");
const addresses=Object.entries(networkInterfaces()).flatMap(([name,entries])=>
  (entries??[]).filter(entry=>entry.family==="IPv4"&&!entry.internal&&isPrivateIPv4(entry.address)).map(entry=>({name,address:entry.address}))
);
const explicit=process.env.LAN_HOST;
const chosen=explicit?addresses.find(entry=>entry.address===explicit):addresses.find(entry=>entry.name==="en0")??addresses.find(entry=>/^(en|eth|wlan|Wi-Fi)/i.test(entry.name));
if(!chosen)throw new Error("未找到局域网 IPv4 地址，请先连接 Wi-Fi；多网卡时可设置 LAN_HOST。");
const port=Number(process.env.LAN_PORT??3002);
if(!Number.isInteger(port)||port<1024||port>65535)throw new Error("LAN_PORT 必须在 1024–65535 范围内。");
const origin=`http://${chosen.address}:${port}`;
console.log(`iPhone 与电脑连接同一个 Wi-Fi，Safari 打开：${origin}/leads`);
console.log("仅监听此局域网地址；电脑关闭或休眠时预览停止。HTTP 预览不启用离线功能。");
const child=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname",chosen.address,"--port",String(port)],{
  stdio:"inherit",env:{...process.env,COLLECTOR_LAN_ORIGIN:origin},
});
for(const signal of ["SIGINT","SIGTERM"] as const)process.on(signal,()=>child.kill(signal));
child.on("error",error=>{console.error(error.message);process.exitCode=1;});
child.on("exit",code=>{process.exitCode=code??0;});
