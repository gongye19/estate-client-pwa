"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, Inbox, Users, Radio, Info, AlertCircle } from "lucide-react";
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useDemoStore } from "@/lib/store";

export function DemoShell({ children }: { children: React.ReactNode }) {
  return <TooltipProvider><SidebarProvider style={{ "--sidebar-width": "14rem" } as React.CSSProperties}><WorkspaceShell>{children}</WorkspaceShell></SidebarProvider></TooltipProvider>;
}

function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { storageError } = useDemoStore();
  const { setOpenMobile } = useSidebar();
  return (
    <>
      <a href="#main-content" className="skip-link">跳到主内容</a>
        <Sidebar collapsible="icon">
          <SidebarHeader className="workspace-header">
            <span className="workspace-mark" aria-hidden="true"><Building2 /></span>
            <span className="workspace-name group-data-[collapsible=icon]:hidden">港房线索</span>
            <Badge variant="outline" className="group-data-[collapsible=icon]:hidden">本机</Badge>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {[{ href: "/leads", title: "消息看板", icon: Inbox }, { href: "/customers", title: "客户看板", icon: Users }, { href: "/sources", title: "监控账号", icon: Radio }].map(item => (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton asChild isActive={pathname === item.href} tooltip={item.title}>
                        <Link href={item.href} aria-current={pathname === item.href ? "page" : undefined} onClick={() => setOpenMobile(false)}><item.icon /><span>{item.title}</span></Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
        </Sidebar>
        <SidebarInset id="main-content" tabIndex={-1}>
          <header className="app-toolbar">
            <div className="toolbar-location"><SidebarTrigger aria-label="切换导航" /><span>{pathname === "/customers" ? "客户" : pathname === "/sources" ? "账号" : "消息"}</span></div>
            <Dialog><DialogTrigger asChild><Button variant="ghost" size="sm" className="toolbar-state" aria-label="查看演示数据说明"><Info aria-hidden="true" />演示环境</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>演示数据说明</DialogTitle><DialogDescription>历史快照与虚构回放；真实监控尚未接入。</DialogDescription></DialogHeader><div className="demo-notes"><section><h3>已有原文</h3><p>鉴观楼市快照：8 篇帖子、21 条留言、8 条回复。已全部导入，但平台全部历史与评论尚未独立验证。</p></section><section><h3>演示记录</h3><p>其他平台的演示样本与新增回放均为虚构。账号配置、收藏及人工标签保存在本浏览器。查找使用已核验账号库；发现栏随新记录更新，真实每日采集尚未接入。</p></section><section><h3>意向与身份</h3><p>购房意向判断按 Jev confidence 分为五档：90%、75%、60%、40% 为分界；未识别购房意向为灰色，待分析为空心。置信度不表示意向强弱或成交概率；规则意向分另列在详情。只按同平台稳定用户 ID 归组，未知身份不按昵称合并。Jev 实测结果保存于本机，新增内容尚未自动调用模型。真实采集、Supabase 和 Stripe 尚未接通。</p></section></div></DialogContent></Dialog>
          </header>
          <div className="app-content">
            {storageError && <Alert variant="destructive"><AlertCircle /><AlertTitle>本机保存不可用</AlertTitle><AlertDescription>{storageError}</AlertDescription></Alert>}
            {children}
          </div>
        </SidebarInset>
    </>
  );
}
