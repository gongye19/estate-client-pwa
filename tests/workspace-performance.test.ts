import { test } from "node:test";
import assert from "node:assert/strict";
import { reconcileMonitor, reconcileRecords } from "../src/lib/monitor-state.ts";
import { canSwitchWorkspace } from "../src/lib/workspace-navigation.ts";
import type { RecordItem } from "../src/lib/domain.ts";
import type { MonitorStatus } from "../src/lib/collector/types.ts";

const row: RecordItem = {id:"a",nativeId:"a",platform:"xhs",dataset:"live",kind:"comment",sourceId:"s",sourceName:"source",postId:"p",parentId:null,authorName:"buyer",authorId:null,text:"可以看房吗？",postTitle:"楼盘",url:null,publishedAt:null,collectedOn:"2026-10-04",mediaPending:false,imageCount:0};
const status: MonitorStatus = {lastCollectedAt:null,pending:0,failed:0,running:0,dailySpentUsd:0,dailyLimitUsd:.25,monthlyLimitUsd:3,notice:null,sources:[],directory:[]};
test("unchanged polling retains snapshot and row references, status-only updates retain records",()=>{
  const initial={records:[row],status};
  assert.equal(reconcileMonitor(initial,JSON.parse(JSON.stringify(initial))),initial);
  const changed=reconcileMonitor(initial,{records:[{...row}],status:{...status,pending:1}});
  assert.notEqual(changed,initial);assert.equal(changed.records,initial.records);assert.equal(changed.status.pending,1);
});
test("real changes, new arrivals, deleted rows, reordered rows and removed metadata reach the UI",()=>{
  const other: RecordItem={...row,id:"b",nativeId:"b",authorHandle:"handle"};
  const before=[row,other];
  const changed=reconcileRecords(before,[{...row,text:"预算八百万"},{...other}]);
  assert.notEqual(changed,before);assert.equal(changed[0].text,"预算八百万");assert.equal(changed[1],other);
  const reordered=reconcileRecords(before,[{...other},{...row}]);
  assert.deepEqual(reordered,[other,row]);assert.equal(reordered[0],other);assert.notEqual(reordered,before);
  const withoutHandle={...other};delete withoutHandle.authorHandle;
  assert.equal(reconcileRecords(before,[row,withoutHandle])[1].authorHandle,undefined);
  assert.equal(reconcileRecords(before,[row]).length,1);
  assert.equal(reconcileRecords(before,[row,other,{...row,id:"new"}]).length,3);
});
test("only ordinary clicks within the loaded workspace bypass a server navigation",()=>{
  const click={button:0,metaKey:false,ctrlKey:false,shiftKey:false,altKey:false,defaultPrevented:false};
  assert.equal(canSwitchWorkspace("/favorites",click),true);
  for(const key of ["metaKey","ctrlKey","shiftKey","altKey","defaultPrevented"])assert.equal(canSwitchWorkspace("/sources",{...click,[key]:true}),false);
  assert.equal(canSwitchWorkspace("/leads",{...click,button:1}),false);
  assert.equal(canSwitchWorkspace("/login",click),false);
});
