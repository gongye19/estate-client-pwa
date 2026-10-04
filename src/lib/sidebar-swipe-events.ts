import { sidebarSwipeCanStart, sidebarSwipeDirection, sidebarSwipeDuration, sidebarSwipeOffset, sidebarSwipeSettlesOpen } from "./sidebar-swipe.ts";

type Gesture = {
  id:number; kind:"pointer"|"touch"; x:number; y:number; startedOpen:boolean; width:number; startOffset:number; offset:number;
  active:boolean; ignored:boolean; target:HTMLElement; clickTarget:Element; lastX:number; lastAt:number; velocity:number;
};

type SidebarSwipeController=(()=>void)&{sync:(open:boolean)=>void};

export function installSidebarSwipe(openRef:{current:boolean},setOpen:(value:boolean)=>void):SidebarSwipeController {
  const panel=document.querySelector<HTMLElement>(".sidebar-swipe-panel"),overlay=document.querySelector<HTMLElement>(".sidebar-swipe-overlay");
  if(!panel||!overlay)return Object.assign(()=>{},{sync:()=>{}});
  let gesture:Gesture|null=null,frame=0,suppressClickUntil=0,suppressClickTarget:Element|null=null,suppressSurface:HTMLElement|null=null;
  let settleTimer:ReturnType<typeof setTimeout>|undefined,settling=false,destination:boolean|null=null;
  const pointers=new Set<number>(),root=document.documentElement;
  const clear=()=>{
    settling=false;destination=null;delete root.dataset.sidebarSwiping;
    for(const name of ["transform","transition","visibility"])panel.style.removeProperty(name);
    for(const name of ["opacity","transition","visibility"])overlay.style.removeProperty(name);
  };
  const paint=(offset:number,width:number)=>{
    // Only these two composited layers change; no inherited root CSS variables.
    panel.style.transform=`translate3d(${offset}px,0,0)`;
    overlay.style.opacity=String(1+offset/width);
  };
  function finish(cancelled:boolean) {
    const g=gesture;if(!g)return;
    cancelAnimationFrame(frame);frame=0;gesture=null;
    if(!g.active){clear();return;}
    paint(g.offset,g.width);
    const velocity=performance.now()-g.lastAt<100?g.velocity:0;
    const next=cancelled?g.startedOpen:sidebarSwipeSettlesOpen(g.offset,g.width,g.startedOpen,velocity,g.startOffset);
    const duration=window.matchMedia("(prefers-reduced-motion: reduce)").matches?0:sidebarSwipeDuration(g.offset,g.width,next,velocity);
    const commitDeadline=performance.now()+duration+80;
    root.dataset.sidebarSwiping="settling";settling=true;destination=next;
    suppressClickUntil=performance.now()+350;suppressClickTarget=g.clickTarget;suppressSurface=g.target;
    if(g.kind==="pointer"&&g.target.hasPointerCapture(g.id))g.target.releasePointerCapture(g.id);
    // Commit immediately: subsequent drags, links and close actions never wait for a timer.
    openRef.current=next;setOpen(next);
    // Flush only the transformed panel's starting position, then settle in this
    // input turn. Waiting for another RAF here inserts a visible pause on Safari.
    panel!.getBoundingClientRect();
    panel!.style.transition=`transform ${duration}ms cubic-bezier(.2,.8,.2,1)`;
    overlay!.style.transition=`opacity ${duration}ms linear`;
    paint(next?0:-g.width,g.width);
    function complete(){
      if(openRef.current!==next){clear();return;}
      if(performance.now()>commitDeadline){openRef.current=panel!.dataset.open==="true";clear();return;}
      if(panel!.dataset.open!==String(next)){frame=requestAnimationFrame(complete);return;}
      clear();
    }
    settleTimer=setTimeout(complete,duration+24);
  }
  function begin(id:number,x:number,y:number,target:EventTarget|null,kind:Gesture["kind"]) {
    if(!(target instanceof Element))return;
    let surface:HTMLElement|null;
    if(openRef.current)surface=target.closest<HTMLElement>(".sidebar-swipe-panel, .sidebar-swipe-overlay");
    else {
      const edge=target.closest<HTMLElement>(".sidebar-swipe-edge");
      const interactive=!!target.closest('input,textarea,select,[contenteditable="true"],[role="slider"],[data-sidebar-swipe="ignore"]');
      const modal=!!document.querySelector('[role="dialog"]:not(.sidebar-swipe-panel)');
      // A closing panel can be grabbed again at its current visible position.
      const regrab=settling&&!!target.closest(".sidebar-swipe-panel");
      if(modal||(!edge&&!regrab&&!sidebarSwipeCanStart(x,interactive,modal)))return;
      surface=edge??target.closest<HTMLElement>('.sidebar-swipe-panel, [data-slot="sidebar-wrapper"]');
    }
    if(!surface)return;
    const rect=panel!.getBoundingClientRect(),width=rect.width;
    const offset=Math.max(-width,Math.min(0,rect.left));
    clearTimeout(settleTimer);cancelAnimationFrame(frame);frame=0;settling=false;
    panel!.style.transition="none";overlay!.style.transition="none";
    paint(offset,width);
    gesture={id,kind,x,y,startedOpen:openRef.current,width,startOffset:offset,offset,active:false,ignored:false,target:surface,clickTarget:target,lastX:x,lastAt:performance.now(),velocity:0};
  }
  function move(x:number,y:number,event:Event) {
    const g=gesture;if(!g||g.ignored)return;
    const dx=x-g.x,dy=y-g.y;
    if(!g.active){
      const partial=g.startOffset>-g.width+1&&g.startOffset<-1;
      const direction=sidebarSwipeDirection(dx,dy,g.startedOpen,partial);
      if(direction==="ignore"){g.ignored=true;return;}
      if(event.cancelable)event.preventDefault();
      if(direction==="wait")return;
      g.active=true;root.dataset.sidebarSwiping="dragging";
      panel!.style.visibility="visible";overlay!.style.visibility="visible";
      if(g.kind==="pointer")g.target.setPointerCapture(g.id);
    }
    if(event.cancelable)event.preventDefault();
    const now=performance.now(),speed=(x-g.lastX)/Math.max(1,now-g.lastAt);
    g.velocity=g.velocity*.35+speed*.65;g.lastX=x;g.lastAt=now;
    g.offset=sidebarSwipeOffset(dx,g.width,g.startedOpen,g.startOffset);
    // Native touch events on iOS are not always aligned with RAF. These two
    // compositor-only writes can run immediately, without a layout read or React.
    paint(g.offset,g.width);
  }
  function down(event:PointerEvent) {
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
  const cleanup=()=>{
    clearTimeout(settleTimer);cancelAnimationFrame(frame);clear();
    if(gesture?.kind==="pointer"&&gesture.active&&gesture.target.hasPointerCapture(gesture.id))gesture.target.releasePointerCapture(gesture.id);
    document.removeEventListener("pointerdown",down,true);document.removeEventListener("pointermove",pointerMove,true);
    document.removeEventListener("pointerup",up,true);document.removeEventListener("pointercancel",up,true);
    document.removeEventListener("touchstart",touchStart,true);document.removeEventListener("touchmove",touchMove,true);
    document.removeEventListener("touchend",touchEnd,true);document.removeEventListener("touchcancel",touchEnd,true);
    document.removeEventListener("click",click,true);window.removeEventListener("blur",blur);
  };
  return Object.assign(cleanup,{sync:(open:boolean)=>{
    // Escape or a navigation click takes effect during a running animation too.
    if(settling&&destination!==open){clearTimeout(settleTimer);cancelAnimationFrame(frame);frame=0;clear();}
  }});
}
