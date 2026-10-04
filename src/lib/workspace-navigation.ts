export const WORKSPACE_PATHS = ["/leads", "/favorites", "/sources"] as const;
export type WorkspacePath = typeof WORKSPACE_PATHS[number];

export function isWorkspacePath(path: string): path is WorkspacePath {
  return (WORKSPACE_PATHS as readonly string[]).includes(path);
}

/** Keep modified clicks and new-tab navigation native. Only switch loaded workspace views. */
export function canSwitchWorkspace(path: string, event: {
  button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented: boolean;
}) {
  return isWorkspacePath(path) && !event.defaultPrevented && event.button === 0
    && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}
