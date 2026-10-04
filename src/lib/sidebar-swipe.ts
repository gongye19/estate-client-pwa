export function sidebarSwipeDirection(dx:number,dy:number,open:boolean):"wait"|"ignore"|"drag" {
  if(Math.max(Math.abs(dx),Math.abs(dy))<4)return "wait";
  const forward=open?-dx:dx;
  // In the navigation region, favor a diagonal pull over starting page scroll.
  if(forward>=4&&Math.abs(dx)>=Math.abs(dy)*.65)return "drag";
  if(forward<=-4||Math.abs(dy)>Math.abs(dx)*1.6)return "ignore";
  return "wait";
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
