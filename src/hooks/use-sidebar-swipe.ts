"use client";

import { useEffect, useRef } from "react";
import { sidebarSwipeCanStart, sidebarSwipeDirection, sidebarSwipeOffset, sidebarSwipeSettlesOpen } from "../lib/sidebar-swipe.ts";

type Gesture = {
  id:number; x:number; y:number; startedOpen:boolean; width:number; offset:number;
  active:boolean; ignored:boolean; target:HTMLElement; lastX:number; lastAt:number; velocity:number;
};

export function useSidebarSwipe(isMobile:boolean,open:boolean,setOpen:(value:boolean)=>void) {
  const openRef=useRef(open);
  useEffect(()=>{openRef.current=open;},[open]);
  useEffect(()=>{
    if(!isMobile)return;
    let gesture:Gesture|null=null,frame=0,suppressClickUntil=0,suppressClickTarget:HTMLElement|null=null;
    let settleTimer:ReturnType<typeof setTimeout>|undefined;
    const pointers=new Set<number>(),root=document.documentElement;
    const clear=()=>{
      delete root.dataset.sidebarSwiping;
      delete root.dataset.sidebarSwipeOpening;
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
      if(!g.active){
        if(g.ignored){suppressClickUntil=performance.now()+350;suppressClickTarget=g.target;}
        clear();return;
      }
      paint(g);
      const velocity=performance.now()-g.lastAt<100?g.velocity:0;
      const next=cancelled?g.startedOpen:sidebarSwipeSettlesOpen(g.offset,g.width,g.startedOpen,velocity);
      root.dataset.sidebarSwiping="settling";
      // Commit the last finger position before beginning the short settle animation.
      document.querySelector<HTMLElement>(g.startedOpen?".sidebar-swipe-dialog":".sidebar-swipe-preview")?.getBoundingClientRect();
      root.style.setProperty("--sidebar-swipe-offset",next?"0px":`${-g.width}px`);
      root.style.setProperty("--sidebar-swipe-progress",next?"1":"0");
      suppressClickUntil=performance.now()+350;suppressClickTarget=g.target;
      if(g.target.hasPointerCapture(g.id))g.target.releasePointerCapture(g.id);
      const duration=window.matchMedia("(prefers-reduced-motion: reduce)").matches?0:180;
      // The preview owns the entire opening gesture; focus and scroll locking start
      // only after release and settling. The captured surface never disappears mid-drag.
      settleTimer=setTimeout(()=>{
        openRef.current=next;setOpen(next);
        settleTimer=setTimeout(clear,50);
      },duration);
    }
    function down(event:PointerEvent) {
      if(event.pointerType==="mouse"&&event.button!==0)return;
      pointers.add(event.pointerId);
      if(pointers.size>1){finish(true);return;}
      const target=event.target instanceof Element?event.target:null;
      if(!target)return;
      let surface:HTMLElement|null;
      if(openRef.current)surface=target.closest<HTMLElement>(".sidebar-swipe-dialog, .sidebar-swipe-overlay");
      else {
        const edge=target.closest<HTMLElement>(".sidebar-swipe-edge");
        const interactive=!!target.closest('input,textarea,select,[contenteditable="true"],[role="slider"],[data-sidebar-swipe="ignore"]');
        if(!edge&&!sidebarSwipeCanStart(event.clientX,interactive,!!document.querySelector('[role="dialog"]')))return;
        if(document.querySelector('[role="dialog"]'))return;
        surface=edge??target.closest<HTMLElement>('[data-slot="sidebar-wrapper"]');
      }
      if(!surface)return;
      clearTimeout(settleTimer);clear();
      const width=document.querySelector<HTMLElement>('.sidebar-swipe-preview')?.getBoundingClientRect().width??288;
      gesture={id:event.pointerId,x:event.clientX,y:event.clientY,startedOpen:openRef.current,width,offset:openRef.current?0:-width,active:false,ignored:false,target:surface,lastX:event.clientX,lastAt:performance.now(),velocity:0};
    }
    function move(event:PointerEvent) {
      const g=gesture;if(!g||g.id!==event.pointerId||g.ignored)return;
      const dx=event.clientX-g.x,dy=event.clientY-g.y;
      if(!g.active){
        const direction=sidebarSwipeDirection(dx,dy,g.startedOpen);
        if(direction==="wait")return;
        if(direction==="ignore"){g.ignored=true;return;}
        g.active=true;
        root.dataset.sidebarSwiping="dragging";
        if(!g.startedOpen)root.dataset.sidebarSwipeOpening="true";
        g.target.setPointerCapture(g.id);
      }
      if(event.cancelable)event.preventDefault();
      const now=performance.now();
      const speed=(event.clientX-g.lastX)/Math.max(1,now-g.lastAt);
      g.velocity=g.velocity*.35+speed*.65;g.lastX=event.clientX;g.lastAt=now;
      g.offset=sidebarSwipeOffset(dx,g.width,g.startedOpen);
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(gesture===g)paint(g);});
    }
    function up(event:PointerEvent) {
      pointers.delete(event.pointerId);
      if(gesture?.id===event.pointerId)finish(event.type==="pointercancel");
    }
    function blur(){pointers.clear();finish(true);}
    function click(event:MouseEvent) {
      if(event.detail!==0&&event.target===suppressClickTarget&&performance.now()<suppressClickUntil){event.preventDefault();event.stopPropagation();}
    }
    document.addEventListener("pointerdown",down,true);
    document.addEventListener("pointermove",move,{capture:true,passive:false});
    document.addEventListener("pointerup",up,true);
    document.addEventListener("pointercancel",up,true);
    document.addEventListener("click",click,true);
    window.addEventListener("blur",blur);
    return ()=>{
      clearTimeout(settleTimer);cancelAnimationFrame(frame);clear();
      if(gesture?.active&&gesture.target.hasPointerCapture(gesture.id))gesture.target.releasePointerCapture(gesture.id);
      document.removeEventListener("pointerdown",down,true);document.removeEventListener("pointermove",move,true);
      document.removeEventListener("pointerup",up,true);document.removeEventListener("pointercancel",up,true);document.removeEventListener("click",click,true);
      window.removeEventListener("blur",blur);
    };
  },[isMobile,setOpen]);
}
