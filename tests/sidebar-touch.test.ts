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
    dataset:Record<string,string>={open:"false"};
    visualLeft:number|null=null;
    style={transform:"",opacity:"",transition:"",visibility:"",removeProperty:(name:string)=>{
      if(name==="transform"||name==="opacity"||name==="transition"||name==="visibility")this.style[name]="";
    }};
    closest(selector:string){return selector.includes('sidebar-wrapper')?wrapper:selector.includes('sidebar-swipe-panel')&&this===panel?panel:null;}
    contains(node:unknown):boolean{return node===this||(node instanceof Surface&&node.parent===this);}
    getBoundingClientRect(){
      const translated=this.style.transform.match(/translate3d\((-?[\d.]+)px/);
      return {width:288,left:this.visualLeft??(translated?Number(translated[1]):this.dataset.open==="true"?0:-288)};
    }
    hasPointerCapture(){return false;}
    setPointerCapture(){throw new Error("Native touches must not use pointer capture");}
    releasePointerCapture(){}
  }
  const wrapper=new Surface(),panel=new Surface(),overlay=new Surface(),target=new Surface();target.parent=wrapper;
  const dataset:Record<string,string>={};
  const root={dataset};
  const doc={documentElement:root,querySelector:(selector:string)=>selector===".sidebar-swipe-panel"?panel:selector===".sidebar-swipe-overlay"?overlay:null,
    addEventListener:(name:string,listener:Listener,option:unknown)=>{listeners.set(name,listener);options.set(name,option);},removeEventListener:(name:string)=>listeners.delete(name)};
  const win={matchMedia:()=>({matches:false}),addEventListener:()=>{},removeEventListener:()=>{}};
  const frames=new Map<number,FrameRequestCallback>();let frameId=0;
  const replacements={document:doc,window:win,Element:Surface,Node:Surface,requestAnimationFrame:(callback:FrameRequestCallback)=>{frames.set(++frameId,callback);return frameId;},cancelAnimationFrame:(id:number)=>frames.delete(id)};
  const descriptors=Object.fromEntries(Object.keys(replacements).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  Object.entries(replacements).forEach(([key,value])=>Object.defineProperty(globalThis,key,{value,configurable:true,writable:true}));
  const state={current:false},commits:boolean[]=[];
  const cleanup=installSidebarSwipe(state,next=>{commits.push(next);panel.dataset.open=String(next);});
  const touch=(x:number,y:number)=>({identifier:7,clientX:x,clientY:y});
  const emit=(name:string,x:number,y:number,surface=target)=>{
    let prevented=false;
    const point=touch(x,y);
    const event={type:name,target:surface,touches:name==="touchend"||name==="touchcancel"?[]:[point],changedTouches:[point],cancelable:true,preventDefault:()=>{prevented=true;}};
    listeners.get(name)?.(event);
    if(name==="touchmove"&&dataset.sidebarSwiping==="dragging")assert.equal(frames.size,0,"Finger tracking must not wait for another RAF");
    if(name==="touchend"&&dataset.sidebarSwiping==="settling")assert.equal(frames.size,0,"Release must start settling in the same input turn");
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
    assert.equal(panel.style.transform,"translate3d(-254px,0,0)","Horizontal position keeps tracking the finger despite vertical drift");
    emit("touchmove",200,550);emit("touchend",200,550);
    assert.equal(panel.style.transform,"translate3d(0px,0,0)");
    assert.deepEqual(commits,[true],"Opening is committed at release, without waiting for animation");
    // Model the currently visible compositor position, then reverse before the old timer ends.
    panel.visualLeft=-96;
    emit("touchstart",150,430,panel);emit("touchmove",40,440,panel);emit("touchend",40,440,panel);
    panel.visualLeft=null;
    assert.deepEqual(commits,[true,false],"Reverse swipe closes immediately from the current visual position");
    await settle();assert.deepEqual(commits,[true,false],"Old animation completion cannot reopen the drawer");assert.equal(dataset.sidebarSwiping,undefined);
    state.current=false;commits.length=0;
    emit("touchstart",56,420);
    assert.equal(emit("touchmove",57,426),false,"Clearly vertical motion remains native from its first move");
    emit("touchend",57,510);assert.deepEqual(commits,[]);assert.equal(dataset.sidebarSwiping,undefined);
    emit("touchstart",56,420);emit("touchmove",150,440);emit("touchcancel",150,440);
    await settle();assert.deepEqual(commits,[false],"Interrupted touch restores the prior closed state");
    commits.length=0;
    emit("touchstart",56,420);emit("touchmove",200,440);emit("touchend",200,440);
    assert.deepEqual(commits,[true]);
    state.current=false;panel.dataset.open="false";cleanup.sync(false);
    assert.equal(dataset.sidebarSwiping,undefined,"Navigation/Escape releases animation styles immediately");
    assert.equal(panel.style.transform,"");
    await settle();assert.deepEqual(commits,[true],"The old animation cannot override external close or loop forever");
  }finally{
    cleanup();
    for(const [key,descriptor] of Object.entries(descriptors)){
      if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);
    }
  }
});
