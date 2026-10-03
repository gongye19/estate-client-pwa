import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeSnapshot, type Snapshot } from "./domain.ts";

export function getRecords() {
  const snapshot = JSON.parse(readFileSync(join(process.cwd(), "evidence/2026-10-02-jianguan-api-snapshot.json"), "utf8")) as Snapshot;
  const { identities } = JSON.parse(readFileSync(join(process.cwd(), "evidence/2026-10-03-comment-identities.json"), "utf8")) as {
    identities: { platform: string; sourceId: string; postId: string; nativeId: string; authorId: string; scope: string; authorName: string; text: string }[];
  };
  const key = (record: { platform: string; sourceId: string; postId: string; nativeId: string }) => JSON.stringify([record.platform,record.sourceId,record.postId,record.nativeId]);
  const byRecord = new Map(identities.map(identity => [key(identity),identity]));
  return normalizeSnapshot(snapshot).map(record => {
    const identity = record.kind === "comment" ? byRecord.get(key(record)) : undefined;
    if (!identity?.authorId || identity.authorName !== record.authorName || identity.text !== record.text) return record;
    return { ...record, authorId: identity.authorId, authorIdScope: record.url && new URL(record.url).searchParams.get("__biz") ? `wechat-biz:${new URL(record.url).searchParams.get("__biz")}` : identity.scope };
  });
}
