import { MessageCircle, Video, BookOpen, Music2, Layers, Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PLATFORMS, type Platform, type Dataset, type RecordItem } from "@/lib/domain";
import { CONFIDENCE_BANDS, jevAssessment, confidenceBand, confidenceLabel } from "@/lib/jev-confidence";

export const SHORT_PLATFORMS: Record<Platform,string> = { wechat:"公众号",channels:"视频号",xhs:"小红书",douyin:"抖音" };

export function SignalAvatar({ name }: { name: string }) {
  return <span className="signal-avatar" aria-hidden="true">{Array.from(name.replace("演示用户 · ","").trim())[0]?.toUpperCase() ?? "?"}</span>;
}

export function PlatformMark({ platform }: { platform: Platform }) {
  const Icon = { wechat:MessageCircle,channels:Video,xhs:BookOpen,douyin:Music2 }[platform];
  return <span className="platform-mark" data-platform={platform} title={PLATFORMS[platform]}><Icon aria-hidden="true" />{SHORT_PLATFORMS[platform]}</span>;
}
export function IntentMark({ records }: { records: RecordItem[] }) {
  const assessment = jevAssessment(records);
  const label = confidenceLabel(assessment);
  return <Tooltip><TooltipTrigger asChild><span className="intent-mark" data-confidence={confidenceBand(assessment)} role="img" aria-label={label} tabIndex={0} /></TooltipTrigger><TooltipContent>{label}</TooltipContent></Tooltip>;
}
export function DatasetMark({ dataset }: { dataset: Dataset }) {
  return <span className="dataset-mark" data-dataset={dataset} title={dataset === "demo" ? "虚构演示数据" : "真实历史快照"}>{dataset === "demo" ? "演示" : "样本"}</span>;
}

export function PlatformFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <div className="platform-filter" role="group" aria-label="筛选平台"><button className="platform-filter-all" aria-pressed={value === "all"} onClick={()=>onChange("all")}><Layers aria-hidden="true" />全部</button>{Object.keys(PLATFORMS).map(p=><button key={p} aria-pressed={value === p} onClick={()=>onChange(p)}><PlatformMark platform={p as Platform} /></button>)}</div>;
}

export function ConfidenceLegend() {
  return <div className="confidence-legend"><Tooltip><TooltipTrigger asChild><button className="confidence-help" aria-label="查看 Jev 置信颜色说明">Jev 置信度<Info aria-hidden="true" /></button></TooltipTrigger><TooltipContent className="confidence-tooltip">仅对识别为购房意向的判断按 confidence 上色。灰色空心表示待分析；灰色实心也用于未识别购房意向。置信度表示模型确定性，非意向强度或成交概率。</TooltipContent></Tooltip>{CONFIDENCE_BANDS.map(b=><span key={b.id} className="legend-level" title={`${b.label} 购房意向判断置信度`}><span className="intent-mark" data-confidence={b.id} aria-hidden="true" /><span>{b.label}</span></span>)}</div>;
}

export function AnalysisDetail({ records }: { records: RecordItem[] }) {
  const assessment = jevAssessment(records);
  return <div className="analysis-detail"><IntentMark records={records} /><div><strong>{assessment ? `Jev confidence · ${Math.round(assessment.confidence*100)}%` : "Jev 分析待更新"}</strong><p className="detail-hint">{assessment ? `${assessment.choice === "purchase" ? "识别到购房意向" : "未识别购房意向"} · ${assessment.model} · 2026-10-02 保存的实测结果。置信度不表示意向强弱或成交概率。` : "当前发言组合未有匹配结果，不沿用旧分析或规则分。"}</p></div></div>;
}
