"use client";

import { useMemo } from "react";
import { usePathname } from "next/navigation";
import { Building2, Inbox, Star, Radio, AlertCircle, ChevronRight, LogOut, ShieldCheck, X } from "lucide-react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarGroupContent, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useRecords } from "./records-provider";
import { filterMessageFeed, savedMessages } from "@/lib/domain";
import { useDemoStore } from "@/lib/store";
import { WorkspaceViews } from "./workspace-views";
import { WorkspaceLink } from "./workspace-link";
import { useSidebarSwipe } from "@/hooks/use-sidebar-swipe";
import { MonitorActivity } from "./monitor-activity";

export function DemoShell({ children,protectedWorkspace=false }: { children: React.ReactNode;protectedWorkspace?:boolean }) {
  return <TooltipProvider><SidebarProvider style={{ "--sidebar-width": "14rem" } as React.CSSProperties}><WorkspaceShell protectedWorkspace={protectedWorkspace}>{children}</WorkspaceShell></SidebarProvider></TooltipProvider>;
}

function WorkspaceShell({ children,protectedWorkspace }: { children: React.ReactNode;protectedWorkspace:boolean }) {
  return <><WorkspaceNavigation protectedWorkspace={protectedWorkspace} /><WorkspaceContent>{children}</WorkspaceContent></>;
}

function WorkspaceNavigation({protectedWorkspace}:{protectedWorkspace:boolean}) {
  const pathname = usePathname();
  const { store } = useDemoStore();
  const { records,status } = useRecords();
  const counts = useMemo(() => ({ "/leads": filterMessageFeed(records,store,{platform:"all",from:"",to:"",order:"desc",saved:false}).length, "/favorites": savedMessages(records,store).length, "/sources": status.sources.length }),[records,store,status.sources]);
  const unread = useMemo(() => {
    const read = new Set(store.readMessages);
    return filterMessageFeed(records,store,{platform:"all",from:"",to:"",order:"desc",saved:false}).filter(record=>!read.has(record.id)).length;
  },[records,store]);
  const { isMobile,openMobile,setOpenMobile } = useSidebar();
  useSidebarSwipe(isMobile,openMobile,setOpenMobile);
  return (
    <>
      <a href="#main-content" className="skip-link">跳到主内容</a>
      {isMobile&&<button type="button" className="sidebar-swipe-edge" data-open={openMobile} aria-label="打开账户栏，向右滑动" aria-expanded={openMobile} tabIndex={openMobile?-1:0} onClick={()=>setOpenMobile(true)}><span aria-hidden="true" /></button>}
      {isMobile&&<nav className="mobile-workspace-nav" aria-label="手机工作区">
        {[{href:"/leads",title:"消息",icon:Inbox},{href:"/favorites",title:"收藏",icon:Star},{href:"/sources",title:"监控",icon:Radio}].map(item=><WorkspaceLink key={item.href} href={item.href} aria-current={pathname===item.href?"page":undefined} onNavigate={()=>setOpenMobile(false)}><span className="mobile-nav-icon"><item.icon aria-hidden="true"/>{item.href==="/leads"&&unread>0&&<span className="mobile-nav-unread" aria-label={`${unread} 条未读消息`}>{unread>99?"99+":unread}</span>}</span><span>{item.title}</span></WorkspaceLink>)}
      </nav>}
        <Sidebar collapsible="icon">
          <SidebarHeader className="workspace-header">
            <span className="workspace-mark" aria-hidden="true"><Building2 /></span>
            <div className="workspace-identity group-data-[collapsible=icon]:hidden"><span className="workspace-name">港房线索</span><span className="workspace-caption">{isMobile ? "账户与工作区" : "香港置业工作台"}</span></div>
            {isMobile&&<Button variant="ghost" size="icon-sm" className="account-sidebar-close" aria-label="关闭账户栏" onClick={()=>setOpenMobile(false)}><X aria-hidden="true" /></Button>}
          </SidebarHeader>
          <SidebarContent>
            {isMobile ? <SidebarGroup>
              <SidebarGroupLabel>访问状态</SidebarGroupLabel>
              <SidebarGroupContent>
                <div className="account-access-state">
                  <ShieldCheck aria-hidden="true" />
                  <div><strong>{protectedWorkspace ? "工作区已解锁" : "公开访问"}</strong><p>{protectedWorkspace ? "已通过访问密码验证" : "当前工作区无需登录"}</p></div>
                </div>
              </SidebarGroupContent>
            </SidebarGroup> : <SidebarGroup>
              <SidebarGroupLabel>工作空间</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {[{ href: "/leads", title: "消息看板", icon: Inbox }, { href: "/favorites", title: "收藏夹", icon: Star }, { href: "/sources", title: "监控账号", icon: Radio }].map(item => (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton asChild isActive={pathname === item.href} tooltip={item.title}>
                        <WorkspaceLink href={item.href} aria-current={pathname === item.href ? "page" : undefined} onNavigate={()=>setOpenMobile(false)}><item.icon /><span>{item.title}</span><span className="nav-count group-data-[collapsible=icon]:hidden">{counts[item.href as keyof typeof counts]}</span></WorkspaceLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>}
          </SidebarContent>
          <SidebarFooter className="workspace-footer"><span className="workspace-scope group-data-[collapsible=icon]:hidden">香港 · 售房业务</span>{protectedWorkspace&&<Button variant="ghost" size="icon-sm" aria-label="退出工作区" onClick={async()=>{const response=await fetch("/api/access",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"logout"})});if(response.ok)window.location.replace("/login");}}><LogOut aria-hidden="true" /></Button>}</SidebarFooter>
        </Sidebar>
    </>
  );
}

function WorkspaceContent({children}:{children:React.ReactNode}) {
  const pathname = usePathname();
  const { storageError } = useDemoStore();
  return (
        <SidebarInset id="main-content" tabIndex={-1}>
          <header className="app-toolbar">
            <div className="toolbar-location"><SidebarTrigger className="desktop-sidebar-trigger" aria-label="切换导航" /><span className="breadcrumb-workspace">工作空间</span><ChevronRight className="breadcrumb-divider" aria-hidden="true" /><span className="breadcrumb-current">{pathname === "/favorites" ? "收藏夹" : pathname === "/sources" ? "监控账号" : "消息看板"}</span></div>
            <h1 className="mobile-workspace-title">{pathname === "/favorites" ? "收藏夹" : pathname === "/sources" ? "监控账号" : "消息看板"}</h1>
            <MonitorActivity />
          </header>
          <div className="app-content">
            {storageError && <Alert variant="destructive"><AlertCircle /><AlertTitle>本机保存不可用</AlertTitle><AlertDescription>{storageError}</AlertDescription></Alert>}
            <WorkspaceViews />
            {children}
          </div>
        </SidebarInset>
  );
}
