// Coordinates in cells, measured from the center of the upper left cell.
function segment(x,y,[a,b],[u,v]){
  const dx=u-a,dy=v-b;
  const k=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(x-a-dx*k,y-b-dy*k);
}
function distance(p,x,y){
  const cells=p.cells,head=cells.at(-1),[a,b]=head,[u,v]=cells.at(-2);
  let d=segment(x,y,head,[a+.33*(a-u),b+.33*(b-v)]);
  if(p.curve){
    const {c,x:cx=c,y:cy=c,angle,r,sign,sweep}=p.curve;
    const tau=2*Math.PI;
    const delta=((angle-Math.atan2(y-cy,x-cx))*sign%tau+tau)%tau;
    const start=angle-sign*sweep;
    return Math.min(d,delta<=sweep?Math.abs(Math.hypot(x-cx,y-cy)-r):
      Math.hypot(x-cx-r*Math.cos(start),y-cy-r*Math.sin(start)));
  }
  for(let i=1;i<cells.length;i++)d=Math.min(d,segment(x,y,cells[i-1],cells[i]));
  return d;
}
export function touchTarget(pieces,n,rect,clientX,clientY){
  const unit=rect.width/n;
  if(!unit)return null;
  const x=(clientX-rect.left)/unit-.5,y=(clientY-rect.top)/unit-.5;
  let best=Infinity,second=Infinity,id=null;
  for(const p of pieces){
    const d=unit*distance(p,x,y);
    if(d<best){second=best;best=d;id=p.id;}
    else second=Math.min(second,d);
  }
  // Do not prefer an unblocked arrow. A near tie should never cost points.
  const radius=Math.min(24,Math.max(13,unit*.51));
  return best<=radius && second-best>Math.min(4,unit*.18)?id:null;
}
