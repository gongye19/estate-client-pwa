"use client";

import {useEffect,useState} from "react";
import {Check,Copy} from "lucide-react";
import {Button} from "./ui/button";

export function CopyValue({value,label}:{value:string;label:string}) {
  const [feedback,setFeedback]=useState<"copied"|"failed"|null>(null);
  useEffect(()=>{
    if(!feedback)return;
    const timer=setTimeout(()=>setFeedback(null),2400);
    return ()=>clearTimeout(timer);
  },[feedback]);
  async function copy(){
    try{await navigator.clipboard.writeText(value);setFeedback("copied");}
    catch{setFeedback("failed");}
  }
  return <span className="copyable-value"><span className="copyable-text">{value}</span><Button type="button" variant="ghost" size="icon-sm" onClick={()=>void copy()} aria-label={`复制${label}`} title={feedback==="copied"?"已复制":`复制${label}`} className="copy-value-button" data-copied={feedback==="copied"||undefined}>{feedback==="copied"?<Check aria-hidden="true"/>:<Copy aria-hidden="true"/>}</Button><span role="status" className={feedback==="failed"?"copy-failure":"sr-only"}>{feedback==="copied"?`${label}已复制`:feedback==="failed"?"复制失败，请长按文字复制":""}</span></span>;
}
