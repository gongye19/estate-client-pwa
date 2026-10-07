import { CollectorDatabase } from "./database.ts";
import { monitorRecords } from "./records.ts";
import { snapshotIntent } from "../intent/engine.ts";
import { salesAccountDirectory } from "./sales-scope.ts";

export function monitorSnapshot(db: CollectorDatabase) {
  const records=monitorRecords(db),status=db.status(),directory=salesAccountDirectory(db,records);
  const sources=status.sources.filter(s=>directory.some(a=>a.platform===s.platform&&a.stableId===s.stableId));
  return {records:snapshotIntent(db,records),status:{...status,sources,directory}};
}
