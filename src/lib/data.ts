import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeSnapshot, type Snapshot } from "./domain";
import { DEMO_RECORDS } from "./demo-fixtures";

export function getDemoRecords() {
  const snapshot = JSON.parse(readFileSync(join(process.cwd(), "evidence/2026-10-02-jianguan-api-snapshot.json"), "utf8")) as Snapshot;
  return [...normalizeSnapshot(snapshot), ...DEMO_RECORDS];
}
