"use client";

import { useEffect, useRef } from "react";
import { sidebarSwipeDirection, sidebarSwipeOffset, sidebarSwipeSettlesOpen } from "../lib/sidebar-swipe.ts";

type Gesture={id:number;x:number;y:number;startedOpen:boolean;width:number;offset:number;active:boolean;ignored:boolean;target:HTMLElement;lastX:number;lastAt:number;velocity:number};

export function useSidebarSwipe(isMobile:boolean,open:boolean,setOpen:(value:boolean)=>void) {
  const openRef=useRef(open);
  useEffect(()=>{openRef.current=open;},[open]);
  useEffect(()=>{
    if(!isMobile)return;
    let gesture:Gesture|null=null,suppressClickUntil=0,suppressClickTarget:HTMLElement|null=null,settleTimer:ReturnType<typeof setTimeout>|undefined;
    const pointers=new Set<number>(),root=document.documentElement;
    const clear=()=>{
      delete root.dataset.sidebarSwiping;
      root.style.removeProperty("--sidebar-swipe-offset");
      root.style.removeProperty("--sidebar-swipe-progress");
    };
    function finish(cancelled:boolean) {
      const g=gesture;if(!g)return;gesture=null;
      if(g.active){
        const velocity=performance.now()-g.lastAt<100?g.velocity:0;
        const next=cancelled?g.startedOpen:sidebarSwipeSettlesOpen(g.offset,g.width,g.startedOpen,velocity);
        // Keep the current translation for one paint, then animate to the settled state.
        root.dataset.sidebarSwiping="settling";
        root.style.setProperty("--sidebar-swipe-offset",next?"0px":`${-g.width}px`);
        root.style.setProperty("--sidebar-swipe-progress",next?"1":"0");
        openRef.current=next;suppressClickUntil=performance.now()+350;suppressClickTarget=g.target;
        if(g.target.hasPointerCapture(g.id))g.target.releasePointerCapture(g.id);
        // A closing Sheet must stay mounted until the finger-driven slide finishes.
        if(next){setOpen(true);settleTimer=setTimeout(clear,200);}
        else settleTimer=setTimeout(()=>{setOpen(false);settleTimer=setTimeout(clear,50);},200);
      }else{if(g.ignored){suppressClickUntil=performance.now()+350;suppressClickTarget=g.target;}clear();}
    }
    function down(event:PointerEvent) {
      if(event.pointerType==="mouse"&&event.button!==0)return;
      pointers.add(event.pointerId);
      if(pointers.size>1){finish(true);return;}
      const target=event.target instanceof Element?event.target:null;
      const surface=target?.closest<HTMLElement>(openRef.current?".sidebar-swipe-panel, .sidebar-swipe-overlay":".sidebar-swipe-edge");
      if(!surface||(!openRef.current&&document.querySelector('[role="dialog"]')))return;
      clearTimeout(settleTimer);clear();
      const width=document.querySelector<HTMLElement>('.sidebar-swipe-panel')?.getBoundingClientRect().width??Math.min(18*parseFloat(getComputedStyle(root).fontSize),window.innerWidth-48);
      gesture={id:event.pointerId,x:event.clientX,y:event.clientY,startedOpen:openRef.current,width,offset:openRef.current?0:-width,active:false,ignored:false,target:surface,lastX:event.clientX,lastAt:performance.now(),velocity:0};
    }
    function move(event:PointerEvent) {
      const g=gesture;if(!g||g.id!==event.pointerId||g.ignored)return;
      const dx=event.clientX-g.x,dy=event.clientY-g.y;
      if(!g.active){
        const direction=sidebarSwipeDirection(dx,dy,g.startedOpen);
        if(direction==="wait")return;
        if(direction==="ignore"){g.ignored=true;return;}
        g.active=true;root.dataset.sidebarSwiping="dragging";
        g.target.setPointerCapture(g.id);
      }
      if(event.cancelable)event.preventDefault();
      const now=performance.now();g.velocity=(event.clientX-g.lastX)/Math.max(1,now-g.lastAt);g.lastX=event.clientX;g.lastAt=now;
      g.offset=sidebarSwipeOffset(dx,g.width,g.startedOpen);
      root.style.setProperty("--sidebar-swipe-offset",`${g.offset}px`);
      root.style.setProperty("--sidebar-swipe-progress",String(1+g.offset/g.width));
      if(!g.startedOpen){openRef.current=true;setOpen(true);}
    }
    function up(event:PointerEvent) {pointers.delete(event.pointerId);if(gesture?.id===event.pointerId)finish(event.type==="pointercancel");}
    function click(event:MouseEvent) {if(event.detail!==0&&event.target===suppressClickTarget&&performance.now()<suppressClickUntil){event.preventDefault();event.stopPropagation();}}
    document.addEventListener("pointerdown",down,true);
    document.addEventListener("pointermove",move,{capture:true,passive:false});
    document.addEventListener("pointerup",up,true);
    document.addEventListener("pointercancel",up,true);
    document.addEventListener("click",click,true);
    return ()=>{
      clearTimeout(settleTimer);clear();
      if(gesture?.active&&gesture.target.hasPointerCapture(gesture.id))gesture.target.releasePointerCapture(gesture.id);
      document.removeEventListener("pointerdown",down,true);document.removeEventListener("pointermove",move,true);
      document.removeEventListener("pointerup",up,true);document.removeEventListener("pointercancel",up,true);document.removeEventListener("click",click,true);
    };
  },[isMobile,setOpen]);
}
