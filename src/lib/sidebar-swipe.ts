export function sidebarSwipeDirection(dx:number,dy:number,open:boolean):"wait"|"ignore"|"drag" {
  if(Math.max(Math.abs(dx),Math.abs(dy))<10)return "wait";
  if(Math.abs(dx)<Math.abs(dy)*1.3||(open?dx>=0:dx<=0))return "ignore";
  return "drag";
}

export function sidebarSwipeOffset(dx:number,width:number,open:boolean) {
  return Math.max(-width,Math.min(0,(open?0:-width)+dx));
}

export function sidebarSwipeSettlesOpen(offset:number,width:number,startedOpen:boolean,velocity:number) {
  const distance=startedOpen?-offset:width+offset;
  const flick=distance>=24&&(startedOpen?velocity<-.5:velocity>.5);
  return distance>=width*.25||flick?!startedOpen:startedOpen;
}
