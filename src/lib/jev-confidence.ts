import samples from "./jev-sample.json" with { type: "json" };
import type { RecordItem } from "./domain.ts";

export type JevAssessment = { model: string; choice: "purchase" | "no_purchase"; confidence: number };
export const CONFIDENCE_BANDS = [
  { id: "certain", label: "90–100%", min: .9 },
  { id: "strong", label: "75–90%", min: .75 },
  { id: "likely", label: "60–75%", min: .6 },
  { id: "uncertain", label: "40–60%", min: .4 },
  { id: "weak", label: "0–40%", min: 0 },
] as const;

export function analysisSignature(records: RecordItem[]) {
  return JSON.stringify(records.map(r => [r.id,r.kind,r.text]).sort((a,b) => a[0].localeCompare(b[0])));
}
export function validAssessment(value: unknown): JevAssessment | null {
  if (!value || typeof value !== "object") return null;
  const v = value as JevAssessment;
  return typeof v.model === "string" && v.model.startsWith("typesafe/jev-1.13") && ["purchase","no_purchase"].includes(v.choice) && typeof v.confidence === "number" && Number.isFinite(v.confidence) && v.confidence >= 0 && v.confidence <= 1 ? v : null;
}
export function jevAssessment(records: RecordItem[]): JevAssessment | null {
  // ponytail: dated sample results only; replace with persisted live analysis when the application has model credentials.
  return validAssessment(samples.find(s => s.signature === analysisSignature(records))?.assessment);
}
export function confidenceBand(assessment: JevAssessment | null) {
  if (!assessment) return "pending";
  if (assessment.choice === "no_purchase") return "excluded";
  return CONFIDENCE_BANDS.find(b => assessment.confidence >= b.min)!.id;
}
export function confidenceLabel(assessment: JevAssessment | null) {
  return assessment ? `${assessment.choice === "purchase" ? "存在购房意向" : "未识别购房意向"}；Jev 判断置信度 ${Math.round(assessment.confidence*100)}%；非成交概率` : "尚无匹配的 Jev 分析；不会用规则分替代 confidence";
}
