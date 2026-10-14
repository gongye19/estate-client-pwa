"use client";
import { useState, type FormEvent } from "react";
import { ArrowRight, Building2 } from "lucide-react";
import { announceAuthChange } from "@/lib/auth-events";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
export function LoginForm({ reset = false, emailVerification = true }: { reset?: boolean; emailVerification?: boolean }) {
  const [mode, setMode] = useState<"login" | "signup" | "recover" | "password">(reset ? "password" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const title = mode === "signup" ? "创建账号" : mode === "recover" ? "找回密码" : mode === "password" ? "设置新密码" : "登录工作区";
  function switchMode(next: typeof mode) { setMode(next); setError(""); setMessage(""); setPassword(""); }
  async function submit(event: FormEvent) {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: mode, email, password }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "操作未完成，请重试。");
      if (result.ok) { announceAuthChange(); window.location.replace("/leads"); return; }
      setMessage(result.message); setPassword("");
    } catch (e) { setError(e instanceof Error ? e.message : "暂时无法连接，请重试。"); }
    finally { setBusy(false); }
  }
  return <main className="access-page"><section className="access-card"><span className="access-mark" aria-hidden="true"><Building2 /></span><h1>{title}</h1><p>{mode === "login" ? "登录港房线索，同步你的收藏与监控账号。" : mode === "signup" ? "使用邮箱注册，收藏可在不同设备同步。" : "通过验证后设置新的登录密码。"}</p>
    <form onSubmit={submit}>
      {mode !== "password" && <><label htmlFor="login-email">邮箱</label><Input id="login-email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} required value={email} onChange={e => setEmail(e.target.value)} disabled={busy} /></>}
      {mode !== "recover" && <><label htmlFor="login-password">{mode === "password" ? "新密码" : "密码"}</label><Input id="login-password" name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "login" ? 1 : 10} maxLength={256} placeholder={mode === "login" ? undefined : "至少 10 个字符"} required value={password} onChange={e => setPassword(e.target.value)} disabled={busy} /></>}
      {error && <p className="access-error" role="alert">{error}</p>}{message && <p className="access-message" role="status">{message}</p>}
      <Button disabled={busy} type="submit">{busy ? "正在处理…" : mode === "recover" ? "发送重置邮件" : title}<ArrowRight aria-hidden="true" /></Button>
    </form>
    <div className="access-links">{mode === "login" ? <><button disabled={busy} onClick={() => switchMode("signup")}>创建账号</button>{emailVerification && <button disabled={busy} onClick={() => switchMode("recover")}>忘记密码</button>}</> : <button disabled={busy} onClick={() => switchMode("login")}>返回登录</button>}</div>
  </section></main>;
}
