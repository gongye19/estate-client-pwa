import type { Platform, RecordItem, Source } from "../domain.ts";
import type { AccountMatch } from "../account-directory.ts";

export type Params = Record<string, string | number | boolean>;
export type Task = {
  id: string; key: string; platform: Platform; sourceId: string;
  kind: "posts" | "comments" | "replies" | "search" | "detail" | "share";
  params: Params; post?: RecordItem; parentId?: string;
  status: string; attempts: number; requestKey: string;
  cycle?: string;
  priority?: number;
  observedReplies?: number;
  scan?: {
    resource: string; id: string; mode: "full" | "incremental";
    page: number; knownPages: number; changes: number; started: number;
  };
};
export type Page = { records: RecordItem[]; accounts: AccountMatch[]; children: Omit<Task,"id"|"status"|"attempts"|"requestKey">[]; next: Params | null };
export type MonitorStatus = {
  lastCollectedAt: string | null; pending: number; failed: number; running: number;
  dailySpentUsd: number; dailyLimitUsd: number; monthlyLimitUsd: number;
  notice: string | null; sources: Source[]; directory: AccountMatch[];
};
export function parseLossless(text: string): unknown {
  return JSON.parse(text, ((_key: string, value: unknown, context?: { source: string }) => {
    if (typeof value === "number" && Number.isInteger(value) && !Number.isSafeInteger(value)) {
      if (!context?.source) throw new Error("运行环境不支持完整保存长数字 ID，请使用 Node 25。");
      return context.source;
    }
    return value;
  }) as Parameters<typeof JSON.parse>[1]);
}
