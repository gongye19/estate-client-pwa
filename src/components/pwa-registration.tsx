"use client";

import { useEffect } from "react";

export function PwaRegistration() {
  useEffect(() => {
    // Plain HTTP LAN previews still work in Safari; workers require a secure origin.
    if (process.env.NODE_ENV !== "production" || !window.isSecureContext || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Registration failure must not block online message access.
    });
  }, []);
  return null;
}
