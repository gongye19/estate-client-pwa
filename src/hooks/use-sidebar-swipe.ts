"use client";

import { useEffect, useRef } from "react";
import { installSidebarSwipe } from "../lib/sidebar-swipe-events.ts";

export function useSidebarSwipe(isMobile:boolean,open:boolean,setOpen:(value:boolean)=>void) {
  const openRef=useRef(open);
  useEffect(()=>{openRef.current=open;},[open]);
  useEffect(()=>isMobile?installSidebarSwipe(openRef,setOpen):undefined,[isMobile,setOpen]);
}
