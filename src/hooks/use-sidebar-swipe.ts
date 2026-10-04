"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { installSidebarSwipe } from "../lib/sidebar-swipe-events.ts";

export function useSidebarSwipe(isMobile:boolean,open:boolean,setOpen:(value:boolean)=>void) {
  const openRef=useRef(open);
  const controller=useRef<ReturnType<typeof installSidebarSwipe>|null>(null);
  useLayoutEffect(()=>{openRef.current=open;controller.current?.sync(open);},[open]);
  useEffect(()=>{
    if(!isMobile)return;
    const swipe=installSidebarSwipe(openRef,setOpen);controller.current=swipe;
    return ()=>{swipe();controller.current=null;};
  },[isMobile,setOpen]);
}
