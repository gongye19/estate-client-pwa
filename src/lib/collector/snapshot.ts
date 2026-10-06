import { CollectorDatabase } from "./database.ts";
import { monitorRecords } from "./records.ts";
import { snapshotIntent } from "../intent/engine.ts";

export function monitorSnapshot(db: CollectorDatabase) {
  return {records:snapshotIntent(db,monitorRecords(db)),status:db.status()};
}
