import { DatabaseSync } from "node:sqlite";
import { copyFileSync, existsSync, mkdirSync, renameSync, rmSync, chmodSync } from "node:fs";
import { dirname } from "node:path";

// Transfer a complete SQLite backup, including the fee ledger, before any worker starts.
export function importBootstrap(target:string, initial:string) {
  if(!existsSync(initial))return false;
  const source=new DatabaseSync(initial,{readOnly:true});
  try{
    if(source.prepare("PRAGMA quick_check").get()?.quick_check!=="ok")throw new Error("初始数据校验失败。");
    for(const table of ["records","calls","jobs","settings"])source.prepare(`SELECT COUNT(*) FROM ${table}`).get();
  }finally{source.close();}
  if(existsSync(target)){
    const current=new DatabaseSync(target);
    try{
      for(const table of ["records","calls"]){
        if(current.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table)&&Number(current.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()?.n)>0)throw new Error("已有采集数据，拒绝覆盖。");
      }
      current.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    }finally{current.close();}
  }
  mkdirSync(dirname(target),{recursive:true,mode:0o700});
  copyFileSync(initial,`${target}.import`);chmodSync(`${target}.import`,0o600);
  rmSync(`${target}-wal`,{force:true});rmSync(`${target}-shm`,{force:true});
  renameSync(`${target}.import`,target);
  renameSync(initial,`${initial}.imported`);
  return true;
}
