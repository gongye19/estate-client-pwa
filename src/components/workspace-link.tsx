"use client";

import type { ComponentProps } from "react";
import { canSwitchWorkspace } from "@/lib/workspace-navigation";

export function WorkspaceLink({href,onClick,onNavigate,...props}: ComponentProps<"a"> & {
  href:string; onNavigate?:()=>void;
}) {
  return <a {...props} href={href} onClick={event=>{
    onClick?.(event);
    if(!canSwitchWorkspace(href,event)||(props.target&&props.target!=="_self")||props.download!==undefined)return;
    event.preventDefault();onNavigate?.();
    if(window.location.pathname!==href){
      // Next integrates native history changes with usePathname and Back/Forward.
      window.history.pushState(null,"",href);
      window.scrollTo({top:0,behavior:"instant"});
    }
  }} />;
}
