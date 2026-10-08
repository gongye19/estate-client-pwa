"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "cn";

/** One persistent surface owns preview, dragging and the open navigation. */
export function MobileSidebar({open,onOpenChange,children,className,side="left",...props}:React.ComponentProps<"div">&{
  open:boolean; onOpenChange:(open:boolean)=>void; side?:"left"|"right";
}) {
  const panel=React.useRef<HTMLDivElement>(null);
  const title=React.useId(),description=React.useId();
  React.useLayoutEffect(()=>{
    if(!open)return;
    const node=panel.current;if(!node)return;
    const previousFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
    const background=Array.from(document.querySelectorAll<HTMLElement>('[data-slot="sidebar-inset"],.skip-link,.sidebar-swipe-edge,.mobile-workspace-nav'));
    const priorInert=background.map(element=>element.inert);
    background.forEach(element=>{element.inert=true;});
    // Keep document layout/scroll layers stable throughout a drag. Lock input
    // instead of toggling body overflow and restoring scroll at either endpoint.
    node.focus({preventScroll:true});
    const focusables=()=>Array.from(node.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(element=>!element.inert&&element.getClientRects().length);
    function keydown(event:KeyboardEvent){
      if(event.key==="Escape"){event.preventDefault();onOpenChange(false);return;}
      if(event.key!=="Tab"){
        if([" ","PageUp","PageDown","Home","End","ArrowUp","ArrowDown"].includes(event.key)&&event.target===node)event.preventDefault();
        return;
      }
      const elements=focusables(),first=elements[0],last=elements.at(-1);
      if(!first){event.preventDefault();node!.focus({preventScroll:true});return;}
      if(event.shiftKey&&(document.activeElement===first||document.activeElement===node)){event.preventDefault();last?.focus({preventScroll:true});}
      else if(!event.shiftKey&&(document.activeElement===last||document.activeElement===node)){event.preventDefault();first.focus({preventScroll:true});}
    }
    function focusin(event:FocusEvent){if(event.target instanceof Node&&!node!.contains(event.target))node!.focus({preventScroll:true});}
    function touchmove(event:TouchEvent){
      if(event.defaultPrevented||event.touches.length!==1)return;
      const scroll=event.target instanceof Element?event.target.closest<HTMLElement>('[data-slot="sidebar-content"]'):null;
      if(!scroll||scroll.scrollHeight<=scroll.clientHeight){if(event.cancelable)event.preventDefault();}
    }
    function wheel(event:WheelEvent){
      const scroll=event.target instanceof Element?event.target.closest<HTMLElement>('[data-slot="sidebar-content"]'):null;
      if(!scroll||scroll.scrollHeight<=scroll.clientHeight)event.preventDefault();
    }
    document.addEventListener("wheel",wheel,{capture:true,passive:false});
    document.addEventListener("keydown",keydown,true);document.addEventListener("focusin",focusin);
    document.addEventListener("touchmove",touchmove,{capture:true,passive:false});
    return ()=>{
      document.removeEventListener("keydown",keydown,true);document.removeEventListener("focusin",focusin);
      document.removeEventListener("touchmove",touchmove,true);
      document.removeEventListener("wheel",wheel,true);
      background.forEach((element,index)=>{element.inert=priorInert[index];});
      if(previousFocus?.isConnected&&!previousFocus.closest("[inert]"))previousFocus.focus({preventScroll:true});
    };
  },[open,onOpenChange]);

  return createPortal(<>
    <div className="sidebar-swipe-overlay" data-open={open} aria-hidden="true" onClick={()=>onOpenChange(false)} />
    <div {...props} ref={panel} className={cn("sidebar-swipe-panel sidebar-swipe-dialog bg-sidebar text-sidebar-foreground",className)} data-mobile="true" data-sidebar="sidebar" data-slot="sidebar" data-side={side} data-open={open}
      role="dialog" aria-modal={open||undefined} aria-labelledby={title} aria-describedby={description} aria-hidden={!open} inert={!open} tabIndex={-1}>
      <div className="sr-only"><h2 id={title}>工作区导航</h2><p id={description}>选择消息看板、收藏夹或监控账号。</p></div>
      <div className="flex h-full w-full flex-col">{children}</div>
    </div>
  </>,document.body);
}
