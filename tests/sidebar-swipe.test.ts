import { test } from "node:test";
import assert from "node:assert/strict";
import { sidebarSwipeCanStart, sidebarSwipeDirection, sidebarSwipeDuration, sidebarSwipeOffset, sidebarSwipeSettlesOpen } from "../src/lib/sidebar-swipe.ts";

test("mobile drawer leaves vertical scroll, taps and wrong-direction gestures alone",()=>{
  assert.equal(sidebarSwipeDirection(2,2,false),"wait");
  assert.equal(sidebarSwipeDirection(20,60,false),"ignore");
  assert.equal(sidebarSwipeDirection(45,40,false),"drag");
  assert.equal(sidebarSwipeDirection(12,12,false),"drag");
  assert.equal(sidebarSwipeDirection(30,12,false),"drag");
  assert.equal(sidebarSwipeDirection(-60,0,false),"ignore");
  assert.equal(sidebarSwipeDirection(60,0,true),"ignore");
  assert.equal(sidebarSwipeDirection(60,10,false),"drag");
  assert.equal(sidebarSwipeDirection(-60,10,true),"drag");
});
test("settling adapts to the remaining distance and a partially open drawer can reverse direction",()=>{
  const width=288;
  assert.equal(sidebarSwipeDuration(0,width,true,0),0,"A fully dragged drawer has no remaining animation");
  assert.equal(sidebarSwipeDuration(-width,width,false,0),0);
  assert.ok(sidebarSwipeDuration(-200,width,true,8)<sidebarSwipeDuration(-200,width,true,0));
  assert.equal(sidebarSwipeDirection(-40,10,false,true),"drag");
  assert.equal(sidebarSwipeDirection(40,10,true,true),"drag");
  assert.equal(sidebarSwipeOffset(-60,width,true,-96),-156,"Re-grab continues at the actual visual position");
  assert.equal(sidebarSwipeSettlesOpen(-210,width,true,-.8,-96),false);
  assert.equal(sidebarSwipeSettlesOpen(-40,width,false,.8,-180),true);
});
test("diagonal pulls win before native scrolling, while clearly vertical movement remains scrollable",()=>{
  assert.equal(sidebarSwipeDirection(6,8,false),"drag");
  assert.equal(sidebarSwipeDirection(-6,8,true),"drag");
  assert.equal(sidebarSwipeDirection(20,28,false),"drag");
  assert.equal(sidebarSwipeDirection(1,5,false),"ignore");
  assert.equal(sidebarSwipeDirection(4,20,false),"ignore");
});
test("opening accepts the reachable left region but preserves controls and other dialogs",()=>{
  assert.equal(sidebarSwipeCanStart(0,false,false),true);
  assert.equal(sidebarSwipeCanStart(56,false,false),true);
  assert.equal(sidebarSwipeCanStart(72,false,false),true);
  assert.equal(sidebarSwipeCanStart(73,false,false),false);
  assert.equal(sidebarSwipeCanStart(40,true,false),false);
  assert.equal(sidebarSwipeCanStart(40,false,true),false);
});
test("mobile drawer clamps movement, restores incomplete drags and accepts a deliberate flick",()=>{
  const width=288;
  assert.equal(sidebarSwipeOffset(400,width,false),0);
  assert.equal(sidebarSwipeOffset(-400,width,true),-width);
  assert.equal(sidebarSwipeSettlesOpen(sidebarSwipeOffset(40,width,false),width,false,0),false);
  assert.equal(sidebarSwipeSettlesOpen(sidebarSwipeOffset(100,width,false),width,false,0),true);
  assert.equal(sidebarSwipeSettlesOpen(sidebarSwipeOffset(-40,width,true),width,true,0),true);
  assert.equal(sidebarSwipeSettlesOpen(sidebarSwipeOffset(-100,width,true),width,true,0),false);
  assert.equal(sidebarSwipeSettlesOpen(-250,width,false,.8),true);
  assert.equal(sidebarSwipeSettlesOpen(-38,width,true,-.8),false);
  assert.equal(sidebarSwipeSettlesOpen(-278,width,false,2),false,"Tiny jitter is never a flick");
});
