"use client";

import { useMemo } from "react";
import { usePathname } from "next/navigation";
import { Building2, Inbox, Star, Radio, Info, AlertCircle, ChevronRight, HardDrive, RefreshCw, LogOut } from "lucide-react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarGroupContent, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useRecords } from "./records-provider";
import { filterMessageFeed, savedMessages } from "@/lib/domain";
import { useDemoStore } from "@/lib/store";
import { WorkspaceViews } from "./workspace-views";
import { WorkspaceLink } from "./workspace-link";
import { useSidebarSwipe } from "@/hooks/use-sidebar-swipe";

export function DemoShell({ children,protectedWorkspace=false }: { children: React.ReactNode;protectedWorkspace?:boolean }) {
  return <TooltipProvider><SidebarProvider style={{ "--sidebar-width": "15rem" } as React.CSSProperties}><WorkspaceShell protectedWorkspace={protectedWorkspace}>{children}</WorkspaceShell></SidebarProvider></TooltipProvider>;
}

function WorkspaceShell({ children,protectedWorkspace }: { children: React.ReactNode;protectedWorkspace:boolean }) {
  return <><WorkspaceNavigation protectedWorkspace={protectedWorkspace} /><WorkspaceContent>{children}</WorkspaceContent></>;
}

function WorkspaceNavigation({protectedWorkspace}:{protectedWorkspace:boolean}) {
  const pathname = usePathname();
  const { store } = useDemoStore();
  const { records,status } = useRecords();
  const counts = useMemo(() => ({ "/leads": filterMessageFeed(records,store,{platform:"all",from:"",to:"",order:"desc",saved:false}).length, "/favorites": savedMessages(records,store).length, "/sources": status.sources.length }),[records,store,status.sources]);
  const { isMobile,openMobile,setOpenMobile } = useSidebar();
  useSidebarSwipe(isMobile,openMobile,setOpenMobile);
  return (
    <>
      <a href="#main-content" className="skip-link">跳到主内容</a>
      {isMobile&&<button type="button" className="sidebar-swipe-edge" data-open={openMobile} aria-label="打开导航，向右滑动" aria-expanded={openMobile} tabIndex={openMobile?-1:0} onClick={()=>setOpenMobile(true)}><span aria-hidden="true" /></button>}
        <Sidebar collapsible="icon">
          <SidebarHeader className="workspace-header">
            <span className="workspace-mark" aria-hidden="true"><Building2 /></span>
            <div className="workspace-identity group-data-[collapsible=icon]:hidden"><span className="workspace-name">港房线索</span><span className="workspace-caption">ESTATE INTELLIGENCE</span></div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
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
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter className="workspace-footer"><HardDrive aria-hidden="true" /><div className="group-data-[collapsible=icon]:hidden"><strong>工作区</strong><span>采集数据持续保存</span></div>{protectedWorkspace&&<Button variant="ghost" size="icon-sm" aria-label="退出工作区" onClick={async()=>{const response=await fetch("/api/access",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"logout"})});if(response.ok)window.location.replace("/login");}}><LogOut aria-hidden="true" /></Button>}</SidebarFooter>
        </Sidebar>
    </>
  );
}

function WorkspaceContent({children}:{children:React.ReactNode}) {
  const pathname = usePathname();
  const { storageError } = useDemoStore();
  const { records,status,error,refreshing,mutate } = useRecords();
  return (
        <SidebarInset id="main-content" tabIndex={-1}>
          <header className="app-toolbar">
            <div className="toolbar-location"><SidebarTrigger className="desktop-sidebar-trigger" aria-label="切换导航" /><span className="breadcrumb-workspace">工作空间</span><ChevronRight className="breadcrumb-divider" aria-hidden="true" /><span className="breadcrumb-current">{pathname === "/favorites" ? "收藏夹" : pathname === "/sources" ? "监控账号" : "消息看板"}</span></div>
            <div className="monitor-toolbar"><span className="monitor-updated">{status?.running ? "正在更新" : status?.lastCollectedAt ? `更新于 ${new Date(status.lastCollectedAt).toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Hong_Kong"})}` : "读取中"}</span><Button variant="ghost" size="sm" disabled={refreshing||!!status?.running} onClick={()=>void mutate({action:"refresh"})}><RefreshCw className={refreshing||status?.running?"animate-spin":""} aria-hidden="true" />更新</Button><Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="查看数据来源"><Info aria-hidden="true" /></Button></TooltipTrigger><TooltipContent>{status ? `已取得 ${records.length} 条原始内容 · ${status.pending} 项待更新 · 采集 ${status.dailySpentUsd.toFixed(3)} / ${status.dailyLimitUsd} 美元／日` : "正在读取采集状态"}</TooltipContent></Tooltip></div>
          </header>
          <div className="app-content">
            {storageError && <Alert variant="destructive"><AlertCircle /><AlertTitle>本机保存不可用</AlertTitle><AlertDescription>{storageError}</AlertDescription></Alert>}
            {(error||status?.notice) && <p className="monitor-notice" role="status">{error??status?.notice}</p>}
            <WorkspaceViews />
            {children}
          </div>
        </SidebarInset>
  );
}
