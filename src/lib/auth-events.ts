"use client";
const CHANNEL = "estate-client-auth";
export function announceAuthChange() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage("changed");
  channel.close();
}
export function subscribeAuthChanges(listener: () => void) {
  const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(CHANNEL);
  if (channel) channel.onmessage = listener;
  const restored = (event: PageTransitionEvent) => { if (event.persisted) listener(); };
  window.addEventListener("pageshow", restored);
  return () => { channel?.close(); window.removeEventListener("pageshow", restored); };
}
