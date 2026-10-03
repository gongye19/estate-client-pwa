import { createClient } from "@supabase/supabase-js";
import { CollectorDatabase } from "./database.ts";
import { monitorSnapshot } from "./snapshot.ts";
import { hasPotentialIntent } from "../domain.ts";

export function collectorCloudConfig(env=process.env) {
  const url=env.NEXT_PUBLIC_SUPABASE_URL?.trim(),key=env.SUPABASE_SECRET_KEY?.trim(),workspaceId=env.COLLECTOR_WORKSPACE_ID?.trim();
  if(!url||!key||!workspaceId)return null;
  if(!/^https:\/\//.test(url)||!/^\w{8}-\w{4}-\w{4}-\w{4}-\w{12}$/.test(workspaceId))throw new Error("Supabase 采集配置格式无效。");
  return{url,key,workspaceId};
}
export async function syncToSupabase(db:CollectorDatabase){
  const config=collectorCloudConfig();if(!config)return{synced:false,reason:"Supabase 尚未配置"};
  const client=createClient(config.url,config.key,{auth:{persistSession:false,autoRefreshToken:false}});
  const snapshot=monitorSnapshot(db);
  const{error}=await client.rpc("sync_collector_snapshot",{p_workspace:config.workspaceId,p_records:snapshot.records.map(r=>({...r,potentialIntent:hasPotentialIntent(r)})),p_sources:snapshot.status.sources});
  if(error)throw new Error("Supabase 保存失败，请检查服务端密钥、工作区及迁移版本。");
  return{synced:true,records:snapshot.records.length};
}
