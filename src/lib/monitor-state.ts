import type { RecordItem } from "./domain.ts";
import type { MonitorStatus } from "./collector/types.ts";

export type MonitorSnapshot = { records: RecordItem[]; status: MonitorStatus };

/** Preserve references for unchanged rows, and the whole array for an unchanged poll. */
export function reconcileRecords(previous: RecordItem[], incoming: RecordItem[]): RecordItem[] {
  const byId = new Map(previous.map(record => [record.id, record]));
  let unchanged = previous.length === incoming.length;
  const next = incoming.map((record, index) => {
    const prior = byId.get(record.id);
    const keys = Object.keys(record) as (keyof RecordItem)[];
    const equal = prior && keys.length === Object.keys(prior).length && keys.every(key => Object.is(prior[key], record[key]));
    const result = equal ? prior : record;
    if (result !== previous[index]) unchanged = false;
    return result;
  });
  return unchanged ? previous : next;
}

export function reconcileMonitor(previous: MonitorSnapshot, incoming: MonitorSnapshot): MonitorSnapshot {
  const records = reconcileRecords(previous.records, incoming.records);
  const status = JSON.stringify(previous.status) === JSON.stringify(incoming.status) ? previous.status : incoming.status;
  return records === previous.records && status === previous.status ? previous : { records, status };
}
