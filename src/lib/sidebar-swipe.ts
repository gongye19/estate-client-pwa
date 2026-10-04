export function sidebarSwipeDirection(dx:number,dy:number,open:boolean):"wait"|"ignore"|"drag" {
  if(Math.max(Math.abs(dx),Math.abs(dy))<8)return "wait";
  if((open?dx>8:dx<-8)||Math.abs(dy)>Math.abs(dx)*1.35)return "ignore";
  // A slightly diagonal start should get a chance to become a horizontal swipe.
  return Math.abs(dx)>Math.abs(dy)*1.1&&(open?dx<0:dx>0)?"drag":"wait";
}

export function sidebarSwipeCanStart(x:number,interactive:boolean,modalOpen:boolean) {
  return x>=0&&x<=72&&!interactive&&!modalOpen;
}

export function sidebarSwipeOffset(dx:number,width:number,open:boolean) {
  return Math.max(-width,Math.min(0,(open?0:-width)+dx));
}

export function sidebarSwipeSettlesOpen(offset:number,width:number,startedOpen:boolean,velocity:number) {
  const distance=startedOpen?-offset:width+offset;
  const flick=distance>=24&&(startedOpen?velocity<-.5:velocity>.5);
  return distance>=width*.25||flick?!startedOpen:startedOpen;
}
