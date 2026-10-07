"use client";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="page-error" role="alert"><h1>这页暂时无法加载</h1><p>请重试加载，已有收藏和账号配置仍会保留。</p><Button onClick={reset}>重试加载</Button></div>;
}
