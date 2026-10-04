import { sidebarSwipeCanStart, sidebarSwipeDirection, sidebarSwipeOffset, sidebarSwipeSettlesOpen } from "./sidebar-swipe.ts";

type Gesture = {
  id:number; kind:"pointer"|"touch"; x:number; y:number; startedOpen:boolean; width:number; offset:number;
  active:boolean; ignored:boolean; target:HTMLElement; clickTarget:Element; lastX:number; lastAt:number; velocity:number;
};

export function installSidebarSwipe(openRef:{current:boolean},setOpen:(value:boolean)=>void) {
let gesture:Gesture|null=null,frame=0,suppressClickUntil=0,suppressClickTarget:Element|null=null,suppressSurface:HTMLElement|null=null;
let settleTimer:ReturnType<typeof setTimeout>|undefined;
const pointers=new Set<number>(),root=document.documentElement;
const clear=()=>{
  delete root.dataset.sidebarSwiping;
  root.style.removeProperty("--sidebar-swipe-offset");
  root.style.removeProperty("--sidebar-swipe-progress");
};
const paint=(g:Gesture)=>{
  root.style.setProperty("--sidebar-swipe-offset",`${g.offset}px`);
  root.style.setProperty("--sidebar-swipe-progress",String(1+g.offset/g.width));
};
function finish(cancelled:boolean) {
  const g=gesture;if(!g)return;
  cancelAnimationFrame(frame);frame=0;gesture=null;
  if(!g.active){clear();return;}
  paint(g);
  const velocity=performance.now()-g.lastAt<100?g.velocity:0;
  const next=cancelled?g.startedOpen:sidebarSwipeSettlesOpen(g.offset,g.width,g.startedOpen,velocity);
  root.dataset.sidebarSwiping="settling";
  document.querySelector<HTMLElement>(".sidebar-swipe-panel")?.getBoundingClientRect();
  root.style.setProperty("--sidebar-swipe-offset",next?"0px":`${-g.width}px`);
  root.style.setProperty("--sidebar-swipe-progress",next?"1":"0");
  suppressClickUntil=performance.now()+350;suppressClickTarget=g.clickTarget;suppressSurface=g.target;
  if(g.kind==="pointer"&&g.target.hasPointerCapture(g.id))g.target.releasePointerCapture(g.id);
  const duration=window.matchMedia("(prefers-reduced-motion: reduce)").matches?0:180;
  settleTimer=setTimeout(()=>{
    openRef.current=next;setOpen(next);
    // The same DOM panel and overlay stay at their settled positions throughout.
    settleTimer=setTimeout(clear,50);
  },duration);
}
function begin(id:number,x:number,y:number,target:EventTarget|null,kind:Gesture["kind"]) {
  if(!(target instanceof Element))return;
  let surface:HTMLElement|null;
  if(openRef.current)surface=target.closest<HTMLElement>(".sidebar-swipe-panel, .sidebar-swipe-overlay");
  else {
    const edge=target.closest<HTMLElement>(".sidebar-swipe-edge");
    const interactive=!!target.closest('input,textarea,select,[contenteditable="true"],[role="slider"],[data-sidebar-swipe="ignore"]');
    // The persistent navigation is an inert dialog when closed, not another modal.
    const modal=!!document.querySelector('[role="dialog"]:not(.sidebar-swipe-panel)');
    if(modal||(!edge&&!sidebarSwipeCanStart(x,interactive,modal)))return;
    surface=edge??target.closest<HTMLElement>('[data-slot="sidebar-wrapper"]');
  }
  if(!surface)return;
  clearTimeout(settleTimer);clear();
  const width=document.querySelector<HTMLElement>('.sidebar-swipe-panel')?.getBoundingClientRect().width??288;
  gesture={id,kind,x,y,startedOpen:openRef.current,width,offset:openRef.current?0:-width,active:false,ignored:false,target:surface,clickTarget:target,lastX:x,lastAt:performance.now(),velocity:0};
}
function move(x:number,y:number,event:Event) {
  const g=gesture;if(!g||g.ignored)return;
  const dx=x-g.x,dy=y-g.y;
  if(!g.active){
    const direction=sidebarSwipeDirection(dx,dy,g.startedOpen);
    if(direction==="ignore"){g.ignored=true;return;}
    // Touch events arbitrate scrolling before the browser claims this sequence.
    // Once horizontal, never reconsider the axis when the finger moves vertically.
    if(event.cancelable)event.preventDefault();
    if(direction==="wait")return;
    g.active=true;paint(g);root.dataset.sidebarSwiping="dragging";
    if(g.kind==="pointer")g.target.setPointerCapture(g.id);
  }
  if(event.cancelable)event.preventDefault();
  const now=performance.now(),speed=(x-g.lastX)/Math.max(1,now-g.lastAt);
  g.velocity=g.velocity*.35+speed*.65;g.lastX=x;g.lastAt=now;
  g.offset=sidebarSwipeOffset(dx,g.width,g.startedOpen);
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(gesture===g)paint(g);});
}
function down(event:PointerEvent) {
  // iPhone/Android use the non-passive touch path; do not run both event streams.
  if(event.pointerType==="touch"||(event.pointerType==="mouse"&&event.button!==0))return;
  pointers.add(event.pointerId);if(pointers.size>1){finish(true);return;}
  begin(event.pointerId,event.clientX,event.clientY,event.target,"pointer");
}
function pointerMove(event:PointerEvent){if(gesture?.kind==="pointer"&&gesture.id===event.pointerId)move(event.clientX,event.clientY,event);}
function up(event:PointerEvent) {
  if(event.pointerType==="touch")return;
  pointers.delete(event.pointerId);
  if(gesture?.kind==="pointer"&&gesture.id===event.pointerId)finish(event.type==="pointercancel");
}
function touchStart(event:TouchEvent){
  if(event.touches.length!==1){finish(true);return;}
  const touch=event.touches[0];begin(touch.identifier,touch.clientX,touch.clientY,event.target,"touch");
}
function touchMove(event:TouchEvent){
  if(event.touches.length!==1){finish(true);return;}
  const g=gesture;if(g?.kind!=="touch")return;
  const touch=Array.from(event.touches).find(value=>value.identifier===g.id);
  if(touch)move(touch.clientX,touch.clientY,event);
}
function touchEnd(event:TouchEvent){
  if(gesture?.kind==="touch"&&Array.from(event.changedTouches).some(touch=>touch.identifier===gesture!.id))finish(event.type==="touchcancel");
}
function blur(){pointers.clear();finish(true);}
function click(event:MouseEvent) {
  const target=event.target;
  if(event.detail!==0&&target instanceof Node&&performance.now()<suppressClickUntil&&(target===suppressSurface||suppressClickTarget?.contains(target))){event.preventDefault();event.stopPropagation();}
}
document.addEventListener("pointerdown",down,true);
document.addEventListener("pointermove",pointerMove,{capture:true,passive:false});
document.addEventListener("pointerup",up,true);document.addEventListener("pointercancel",up,true);
document.addEventListener("touchstart",touchStart,{capture:true,passive:true});
document.addEventListener("touchmove",touchMove,{capture:true,passive:false});
document.addEventListener("touchend",touchEnd,true);document.addEventListener("touchcancel",touchEnd,true);
document.addEventListener("click",click,true);window.addEventListener("blur",blur);
return ()=>{
  clearTimeout(settleTimer);cancelAnimationFrame(frame);clear();
  if(gesture?.kind==="pointer"&&gesture.active&&gesture.target.hasPointerCapture(gesture.id))gesture.target.releasePointerCapture(gesture.id);
  document.removeEventListener("pointerdown",down,true);document.removeEventListener("pointermove",pointerMove,true);
  document.removeEventListener("pointerup",up,true);document.removeEventListener("pointercancel",up,true);
  document.removeEventListener("touchstart",touchStart,true);document.removeEventListener("touchmove",touchMove,true);
  document.removeEventListener("touchend",touchEnd,true);document.removeEventListener("touchcancel",touchEnd,true);
  document.removeEventListener("click",click,true);window.removeEventListener("blur",blur);
};
}
