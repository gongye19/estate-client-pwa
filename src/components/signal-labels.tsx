import { MessageCircle, Video, BookOpen, Music2, Layers } from "lucide-react";
import { PLATFORMS, type Platform } from "@/lib/domain";

export const SHORT_PLATFORMS: Record<Platform,string> = { wechat:"公众号",channels:"视频号",xhs:"小红书",douyin:"抖音" };

export function IdentityMark({ name, platform }: { name: string; platform?: Platform }) {
  const displayName = name.replace(/^演示(?:用户)?\s*·\s*/, "").trim();
  const letters = displayName.match(/^[a-z]/i) ? displayName.split(/\s+/).map(word => word[0]).slice(0,2).join("").toUpperCase() : [...displayName].slice(0,1).join("");
  return <span className="identity-avatar" data-platform={platform} aria-hidden="true">{letters || "?"}</span>;
}

export function AccountId({ id }: { id: string | null }) {
  return <span className="account-identifier" title={id ?? "平台尚未提供稳定账号 ID"}>ID：{id ?? "未提供"}</span>;
}

export function PlatformMark({ platform }: { platform: Platform }) {
  const Icon = { wechat:MessageCircle,channels:Video,xhs:BookOpen,douyin:Music2 }[platform];
  return <span className="platform-mark" data-platform={platform} title={PLATFORMS[platform]}><Icon aria-hidden="true" />{SHORT_PLATFORMS[platform]}</span>;
}
export function PlatformFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <div className="platform-filter" role="group" aria-label="筛选平台"><button className="platform-filter-all" aria-pressed={value === "all"} onClick={()=>onChange("all")}><Layers aria-hidden="true" />全部</button>{Object.keys(PLATFORMS).map(p=><button key={p} aria-pressed={value === p} onClick={()=>onChange(p)}><PlatformMark platform={p as Platform} /></button>)}</div>;
}
