import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DemoShell } from "@/components/demo-shell";
import { RecordsProvider } from "@/components/records-provider";
import { CollectorDatabase } from "@/lib/collector/database";
import { monitorSnapshot } from "@/lib/collector/snapshot";
import { ACCESS_COOKIE, accessRequired, validAccessSession } from "@/lib/workspace-access";

export const dynamic="force-dynamic";
export default async function WorkspaceLayout({children}:{children:React.ReactNode}) {
  const protectedWorkspace=accessRequired();
  if(protectedWorkspace&&!validAccessSession((await cookies()).get(ACCESS_COOKIE)?.value))redirect("/login");
  const db=new CollectorDatabase();
  try{const snapshot=monitorSnapshot(db);return <RecordsProvider initialSnapshot={snapshot}><DemoShell protectedWorkspace={protectedWorkspace}>{children}</DemoShell></RecordsProvider>;}
  finally{db.close();}
}
