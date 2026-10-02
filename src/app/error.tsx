"use client";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="page-error" role="alert"><h1>这页暂时无法加载</h1><p>本地样本或页面加载失败。已有收藏与账号配置不会被覆盖。</p><Button onClick={reset}>重试加载</Button></div>;
}
