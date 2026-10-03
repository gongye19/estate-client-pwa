import { CollectorDatabase } from "../src/lib/collector/database.ts";
import { syncToSupabase } from "../src/lib/collector/supabase.ts";
const db=new CollectorDatabase();try{console.log(JSON.stringify(await syncToSupabase(db)));}finally{db.close();}
