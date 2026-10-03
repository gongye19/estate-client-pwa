"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const desktopQuery = "(min-width: 1200px)";
function subscribe(callback: () => void) {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

export function DetailPanel({ open, title, description, onClose, children }: {
  open: boolean; title: string; description: string; onClose: () => void; children: ReactNode;
}) {
  const desktop = useSyncExternalStore(subscribe, () => window.matchMedia(desktopQuery).matches, () => false);
  const opener = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => {
    if (!open || !desktop) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    function dismiss(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onClose();
      trigger?.focus();
    }
    document.addEventListener("keydown",dismiss);
    return () => document.removeEventListener("keydown",dismiss);
  },[open,desktop,onClose]);
  if (!open) return null;
  if (desktop) return <aside className="record-panel" aria-label={title}>
    <header className="record-panel-header"><div><h2>{title}</h2><p>{description}</p></div><Button variant="ghost" size="icon-sm" onClick={onClose} aria-label={`关闭${title}`}><X /></Button></header>
    <div className="record-panel-scroll">{children}</div>
  </aside>;
  return <Sheet open onOpenChange={value => { if (!value) onClose(); }}><SheetContent className="detail-sheet"
    onOpenAutoFocus={event => { opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; event.preventDefault(); heading.current?.focus(); }}
    onCloseAutoFocus={event => { event.preventDefault(); opener.current?.focus(); }}
  ><SheetHeader><SheetTitle ref={heading} tabIndex={-1} className="detail-sheet-title">{title}</SheetTitle><SheetDescription>{description}</SheetDescription></SheetHeader>{children}</SheetContent></Sheet>;
}
