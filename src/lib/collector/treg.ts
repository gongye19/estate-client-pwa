import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { Params } from "./types.ts";
import { parseLossless } from "./types.ts";
const execute = promisify(execFile);
export type Endpoint = { id: string; method: "GET" | "POST"; micro: number };
export async function tregCall(endpoint: Endpoint, params: Params, requestKey: string): Promise<{ raw: string; charged: number | null; body: unknown }> {
  let raw: string;
  if (process.env.TREG_TOKEN) {
    const url = new URL(`/call/${endpoint.id}`, "https://treg.to");
    if (endpoint.method === "GET") for (const [key,value] of Object.entries(params)) url.searchParams.set(key,String(value));
    const response = await fetch(url, { method: endpoint.method, headers: { "X-Treg-Token": process.env.TREG_TOKEN, "Idempotency-Key": requestKey, "Cache-Control": "no-cache", "Content-Type": "application/json" }, body: endpoint.method === "POST" ? JSON.stringify(params) : undefined, signal: AbortSignal.timeout(90000) });
    const text = await response.text();
    const charge = response.headers.get("X-Treg-Cost-Micro");
    raw = JSON.stringify({ result: parseLossless(text), _treg: { http_status: response.status, charged_micro: charge === null ? null : Number(charge), call_id: response.headers.get("X-Treg-Call-Id") } });
  } else {
    const args = ["--json","call",endpoint.id,"--method",endpoint.method,"--header",`Idempotency-Key: ${requestKey}`,"--header","Cache-Control: no-cache"];
    if (endpoint.method === "POST") args.push("--data",JSON.stringify(params));
    else for (const [key,value] of Object.entries(params)) args.push("--query",`${key}=${value}`);
    try { raw = (await execute(process.env.TREG_BIN ?? "treg", args, { timeout: 95000, maxBuffer: 24*1024*1024 })).stdout; }
    catch(e) {
      const output = (e as {stdout?: string}).stdout;
      if (!output?.trim().startsWith("{")) throw new Error("TREG 请求未完成；费用预留保留，稍后以相同请求标识重试。");
      raw = output;
    }
  }
  const parsed = parseLossless(raw) as { result: unknown; _treg: { http_status: number; charged_micro?: number | null } };
  if (!parsed._treg || !Number.isInteger(parsed._treg.http_status)) throw new Error("TREG 返回结构无效。");
  return { raw, charged: typeof parsed._treg.charged_micro === "number" ? parsed._treg.charged_micro : null, body: parsed.result };
}
