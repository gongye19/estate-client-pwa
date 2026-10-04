export function sidebarSwipeDirection(dx:number,dy:number,open:boolean,reversible=false):"wait"|"ignore"|"drag" {
  if(Math.max(Math.abs(dx),Math.abs(dy))<4)return "wait";
  const forward=open?-dx:dx;
  // In the navigation region, favor a diagonal pull over starting page scroll.
  if((reversible?Math.abs(dx)>=4:forward>=4)&&Math.abs(dx)>=Math.abs(dy)*.65)return "drag";
  if((!reversible&&forward<=-4)||Math.abs(dy)>Math.abs(dx)*1.6)return "ignore";
  return "wait";
}

export function sidebarSwipeCanStart(x:number,interactive:boolean,modalOpen:boolean) {
  return x>=0&&x<=72&&!interactive&&!modalOpen;
}

export function sidebarSwipeOffset(dx:number,width:number,open:boolean,startOffset=open?0:-width) {
  return Math.max(-width,Math.min(0,startOffset+dx));
}

export function sidebarSwipeSettlesOpen(offset:number,width:number,startedOpen:boolean,velocity:number,startOffset=startedOpen?0:-width) {
  const travel=offset-startOffset;
  if(Math.abs(travel)>=24&&Math.abs(velocity)>.5)return velocity>0;
  if(Math.abs(travel)>=width*.25)return travel>0;
  return offset>=-width*.5;
}

export function sidebarSwipeDuration(offset:number,width:number,nextOpen:boolean,velocity:number) {
  const remaining=Math.abs((nextOpen?0:-width)-offset);
  if(remaining<1)return 0;
  return Math.round(Math.min(150,Math.max(60,remaining/Math.max(1.8,Math.abs(velocity)))));
}
