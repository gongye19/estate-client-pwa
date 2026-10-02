import type { Metadata } from "next";
import { DemoShell } from "@/components/demo-shell";
import { RecordsProvider } from "@/components/records-provider";
import { getDemoRecords } from "@/lib/data";
import "./globals.css";

export const metadata: Metadata = {
  title: "港房线索 · 本机 Demo",
  description: "香港置业发言与账号监控演示工作台",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="zh-CN"><body><RecordsProvider initialRecords={getDemoRecords()}><DemoShell>{children}</DemoShell></RecordsProvider></body></html>;
}
