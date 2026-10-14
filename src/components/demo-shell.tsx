"use client";

import { useMemo, useState } from "react";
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
import { announceAuthChange } from "@/lib/auth-events";
import { MonitorActivity } from "./monitor-activity";

type Account = { id: string; email: string };
export function DemoShell({ children,protectedWorkspace=false,user }: { children: React.ReactNode;protectedWorkspace?:boolean;user?:Account }) {
  return <TooltipProvider><SidebarProvider style={{ "--sidebar-width": "14rem" } as React.CSSProperties}><WorkspaceShell protectedWorkspace={protectedWorkspace} user={user}>{children}</WorkspaceShell></SidebarProvider></TooltipProvider>;
}

function WorkspaceShell({ children,protectedWorkspace,user }: { children: React.ReactNode;protectedWorkspace:boolean;user?:Account }) {
  return <><WorkspaceNavigation protectedWorkspace={protectedWorkspace} user={user} /><WorkspaceContent>{children}</WorkspaceContent></>;
}

function WorkspaceNavigation({protectedWorkspace,user}:{protectedWorkspace:boolean;user?:Account}) {
  const pathname = usePathname();
  const [loggingOut,setLoggingOut] = useState(false);
  const [logoutError,setLogoutError] = useState<string | null>(null);
  async function logout() {
    if(loggingOut)return;
    setLoggingOut(true);setLogoutError(null);
    try {
      const response=await fetch(user?"/api/auth":"/api/access",{method:"POST",headers:{"Content-Type":"application/json",...(user?{"X-Workspace-User":user.id}:{})},body:JSON.stringify({action:"logout"})});
      if(response.status===409){window.location.reload();return;}
      if(!response.ok)throw new Error("退出未完成，请重试。");
      announceAuthChange();window.location.replace("/login");
    }catch{setLogoutError("退出未完成，请重试。");setLoggingOut(false);}
  }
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
            {!isMobile&&<SidebarGroup>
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
          <SidebarFooter className={`workspace-footer${isMobile ? " account-sidebar-footer" : ""}`}>
            {user ? <div className="account-access-state personal-account"><ShieldCheck aria-hidden="true" /><div className="group-data-[collapsible=icon]:hidden"><strong title={user.email}>{user.email}</strong><p>个人工作区</p></div></div> : isMobile ? <div className="account-access-state">
              <ShieldCheck aria-hidden="true" />
              <div><strong>{protectedWorkspace ? "工作区已解锁" : "公开访问"}</strong><p>{protectedWorkspace ? "已通过访问密码验证" : "当前无需登录"}</p></div>
            </div> : <span className="workspace-scope group-data-[collapsible=icon]:hidden">香港 · 售房业务</span>}
            {(protectedWorkspace||user)&&<Button variant="ghost" size="icon-sm" aria-label={loggingOut?"正在退出工作区":"退出工作区"} disabled={loggingOut} onClick={()=>void logout()}><LogOut aria-hidden="true" /></Button>}{logoutError&&<p className="logout-error" role="alert">{logoutError}</p>}
          </SidebarFooter>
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
            {storageError && <Alert variant="destructive"><AlertCircle /><AlertTitle>保存与同步提示</AlertTitle><AlertDescription>{storageError}</AlertDescription></Alert>}
            <WorkspaceViews />
            {children}
          </div>
        </SidebarInset>
  );
}
