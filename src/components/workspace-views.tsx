"use client";

import { memo } from "react";
import { usePathname } from "next/navigation";
import { LeadsView } from "./leads-view";
import { FavoritesView } from "./favorites-view";
import { SourcesView } from "./sources-view";

// Data and view code are already in the shared workspace. Navigation must not
// request another server snapshot or wait for another route bundle to download.
const Messages = memo(LeadsView), Favorites = memo(FavoritesView), Sources = memo(SourcesView);
export function WorkspaceViews() {
  const path = usePathname();
  if (path === "/leads") return <Messages />;
  if (path === "/favorites") return <Favorites />;
  if (path === "/sources") return <Sources />;
  return null;
}
