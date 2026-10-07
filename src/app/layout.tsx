import type { Metadata, Viewport } from "next";
import { PwaRegistration } from "@/components/pwa-registration";
import "./globals.css";
import "../styles/workspace.css";

export const dynamic="force-dynamic";

export const metadata: Metadata = {
  title: "港房线索 · 置业情报工作台",
  description: "香港置业发言与账号监控工作台",
  robots: { index: false, follow: false },
  applicationName: "港房线索",
  appleWebApp: { capable: true, title: "港房线索", statusBarStyle: "default" },
  other: { "apple-mobile-web-app-capable": "yes" },
  icons: { apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }] },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffffff",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="zh-CN"><body><PwaRegistration />{children}</body></html>;
}
