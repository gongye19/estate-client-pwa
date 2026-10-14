import { authEnabled } from "@/lib/auth-config";
import { workspaceSession } from "@/lib/workspace-session";
import { personalState, personalSourceKeys, personalSources } from "@/lib/personal-state";
import { PersonalStoreProvider } from "@/components/personal-store-provider";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DemoShell } from "@/components/demo-shell";
import { RecordsProvider } from "@/components/records-provider";
import { CollectorDatabase } from "@/lib/collector/database";
import { monitorSnapshot } from "@/lib/collector/snapshot";
import { ACCESS_COOKIE, accessRequired, validAccessSession } from "@/lib/workspace-access";

export const dynamic="force-dynamic";
export default async function WorkspaceLayout({children}:{children:React.ReactNode}) {
  if (authEnabled()) {
    const session = await workspaceSession();
    if (!session) redirect("/login");
    const [state, keys] = await Promise.all([personalState(session.client, session.user.id), personalSourceKeys(session.client, session.user.id)]);
    const db = new CollectorDatabase();
    try {
      const snapshot = monitorSnapshot(db);
      snapshot.status.sources = personalSources(snapshot.status.sources, keys);
      return <PersonalStoreProvider key={session.user.id} initialState={state}><RecordsProvider key={session.user.id} initialSnapshot={snapshot} userId={session.user.id}><DemoShell user={session.user}>{children}</DemoShell></RecordsProvider></PersonalStoreProvider>;
    } finally { db.close(); }
  }
  const protectedWorkspace=accessRequired();
  if(protectedWorkspace&&!validAccessSession((await cookies()).get(ACCESS_COOKIE)?.value))redirect("/login");
  const db=new CollectorDatabase();
  try{const snapshot=monitorSnapshot(db);return <RecordsProvider initialSnapshot={snapshot}><DemoShell protectedWorkspace={protectedWorkspace}>{children}</DemoShell></RecordsProvider>;}
  finally{db.close();}
}
