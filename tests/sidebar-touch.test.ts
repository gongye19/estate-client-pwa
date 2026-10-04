import { test } from "node:test";
import assert from "node:assert/strict";
import { installSidebarSwipe } from "../src/lib/sidebar-swipe-events.ts";

// Exercise the real native-touch listeners, including preventDefault and the
// overlapping pointer stream that phones emit.
test("native touch locks a diagonal pull, ignores duplicate pointers, and releases vertical scrolling",async()=>{
  type Listener=(event:unknown)=>void;
  const listeners=new Map<string,Listener>(),options=new Map<string,unknown>();
  class Surface {
    parent:Surface|null=null;
    closest(selector:string){return selector.includes('sidebar-wrapper')?wrapper:selector.includes('sidebar-swipe-panel')&&this===panel?panel:null;}
    contains(node:unknown):boolean{return node===this||(node instanceof Surface&&node.parent===this);}
    getBoundingClientRect(){return {width:288};}
    hasPointerCapture(){return false;}
    setPointerCapture(){throw new Error("Native touches must not use pointer capture");}
    releasePointerCapture(){}
  }
  const wrapper=new Surface(),panel=new Surface(),target=new Surface();target.parent=wrapper;
  const properties=new Map<string,string>(),dataset:Record<string,string>={};
  const root={dataset,style:{setProperty:(key:string,value:string)=>properties.set(key,value),removeProperty:(key:string)=>properties.delete(key)}};
  const doc={documentElement:root,querySelector:(selector:string)=>selector===".sidebar-swipe-panel"?panel:null,
    addEventListener:(name:string,listener:Listener,option:unknown)=>{listeners.set(name,listener);options.set(name,option);},removeEventListener:(name:string)=>listeners.delete(name)};
  const win={matchMedia:()=>({matches:false}),addEventListener:()=>{},removeEventListener:()=>{}};
  const frames=new Map<number,FrameRequestCallback>();let frameId=0;
  const replacements={document:doc,window:win,Element:Surface,Node:Surface,requestAnimationFrame:(callback:FrameRequestCallback)=>{frames.set(++frameId,callback);return frameId;},cancelAnimationFrame:(id:number)=>frames.delete(id)};
  const descriptors=Object.fromEntries(Object.keys(replacements).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  Object.entries(replacements).forEach(([key,value])=>Object.defineProperty(globalThis,key,{value,configurable:true,writable:true}));
  const state={current:false},commits:boolean[]=[];
  const cleanup=installSidebarSwipe(state,next=>commits.push(next));
  const touch=(x:number,y:number)=>({identifier:7,clientX:x,clientY:y});
  const emit=(name:string,x:number,y:number)=>{
    let prevented=false;
    const point=touch(x,y);
    const event={type:name,target,touches:name==="touchend"||name==="touchcancel"?[]:[point],changedTouches:[point],cancelable:true,preventDefault:()=>{prevented=true;}};
    listeners.get(name)?.(event);
    for(const [id,callback] of frames){frames.delete(id);callback(performance.now());}
    return prevented;
  };
  const settle=()=>new Promise(resolve=>setTimeout(resolve,250));
  try{
    assert.deepEqual(options.get("touchmove"),{capture:true,passive:false});
    emit("touchstart",56,420);
    assert.equal(emit("touchmove",62,428),true,"Diagonal start is reserved before native page scroll");
    assert.equal(dataset.sidebarSwiping,"dragging");
    listeners.get("pointercancel")?.({pointerType:"touch",pointerId:7,type:"pointercancel"});
    assert.equal(emit("touchmove",90,510),true,"After horizontal lock, vertical drift cannot steal the gesture");
    assert.equal(properties.get("--sidebar-swipe-offset"),"-254px","Horizontal position keeps tracking the finger despite vertical drift");
    emit("touchmove",200,550);emit("touchend",200,550);
    assert.equal(properties.get("--sidebar-swipe-offset"),"0px");
    await settle();assert.deepEqual(commits,[true]);assert.equal(dataset.sidebarSwiping,undefined);
    state.current=false;commits.length=0;
    emit("touchstart",56,420);
    assert.equal(emit("touchmove",57,426),false,"Clearly vertical motion remains native from its first move");
    emit("touchend",57,510);assert.deepEqual(commits,[]);assert.equal(dataset.sidebarSwiping,undefined);
    emit("touchstart",56,420);emit("touchmove",150,440);emit("touchcancel",150,440);
    await settle();assert.deepEqual(commits,[false],"Interrupted touch restores the prior closed state");
  }finally{
    cleanup();
    for(const [key,descriptor] of Object.entries(descriptors)){
      if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);
    }
  }
});
