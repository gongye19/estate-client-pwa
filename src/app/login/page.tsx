"use client";
import { useState, type FormEvent } from "react";
import { Building2, ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const router=useRouter();const [password,setPassword]=useState("");const [error,setError]=useState("");const [busy,setBusy]=useState(false);
  async function login(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();if(busy)return;setBusy(true);setError("");
    try{const response=await fetch("/api/access",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});const result=await response.json();if(!response.ok)throw new Error(result.error);router.replace("/leads");router.refresh();}
    catch(e){setError(e instanceof Error?e.message:"暂时无法连接，请重试。");setBusy(false);}
  }
  return <main className="access-page"><section className="access-card"><span className="access-mark" aria-hidden="true"><Building2 /></span><h1>港房线索</h1><p>输入访问密码，进入工作区。</p><form onSubmit={login}><label htmlFor="access-password">访问密码</label><Input id="access-password" name="password" type="password" autoComplete="current-password" required value={password} onChange={event=>setPassword(event.target.value)} disabled={busy} />{error&&<p className="access-error" role="alert">{error}</p>}<Button type="submit" disabled={busy||!password}>{busy?"正在进入…":"进入工作区"}<ArrowRight aria-hidden="true" /></Button></form></section></main>;
}
