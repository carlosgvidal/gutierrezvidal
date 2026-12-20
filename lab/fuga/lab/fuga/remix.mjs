import {direction,DIRECTIONS,ray,activePieces} from './engine-v9.mjs';
import * as previous from './layouts.mjs';

function random(seed){
  let h=2166136261;
  for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);
  return ()=>{h=(Math.imul(h,1664525)+1013904223)>>>0;return h/4294967296;};
}
const tau=2*Math.PI;
const pick=(a,rng)=>a[Math.floor(rng()*a.length)];
const key=([x,y])=>x+128*y;
const along=(a,t)=>[a.x+a.r*Math.cos(t),a.y+a.r*Math.sin(t)];
const depth=(n,[x,y])=>Math.min(x,y,n-1-x,n-1-y);

export function arcPath(p){
  const a=p.curve;
  if(a.x===undefined)return previous.arcPath(p);
  const start=along(a,a.angle-a.sign*a.sweep).map(v=>v*64+32);
  const head=p.cells.at(-1).map(v=>v*64+32),r=a.r*64;
  return {head,length:a.sweep*r,path:'M'+start.join(' ')+' A'+r+' '+r+' 0 '+Number(a.sweep>Math.PI)+' '+Number(a.sign>0)+' '+head.join(' ')};
}

// Project the circle onto the exit ray. Either intersection may fall
// in an opening, so test both against the actual angular interval.
function intersection(p,a){
  const [x,y]=p.cells.at(-1),d=direction(p);
  const dx=a.x-x,dy=a.y-y,mid=dx*d.x+dy*d.y;
  const square=a.r*a.r-(dx*d.y-dy*d.x)**2;
  if(square<0)return Infinity;
  const h=Math.sqrt(square);
  for(const t of [mid-h,mid+h]){
    if(t<1e-7)continue;
    const theta=Math.atan2(t*d.y-dy,t*d.x-dx);
    if(((a.angle-theta)*a.sign+2*tau)%tau<=a.sweep+1e-7)return t;
  }
  return Infinity;
}
function trace(n,p,grid,curves){
  const hits=new Map();
  let step=0;
  for(const v of ray(p,n)){
    step++;
    const q=grid.get(key(v));
    if(q&&!hits.has(q))hits.set(q,step);
  }
  for(const q of curves){
    if(q===p)continue;
    const t=intersection(p,q.curve);
    if(Number.isFinite(t))hits.set(q,t);
  }
  return [...hits.keys()].sort((a,b)=>hits.get(a)-hits.get(b));
}
export function blocked(board,p,live){
  if(!p.stops)return previous.blocked(board,p,live);
  const q=p.stops.find(q=>live.includes(q));
  return q?{kind:'piece',id:q.id}:null;
}
export function choices(board,history){
  const live=activePieces(board,history);
  return live.filter(p=>!blocked(board,p,live));
}

function build(n,count,circular,rng,arcFirst){
  const pieces=[],curves=[],grid=new Map(),reserved=new Set();
  const free=v=>depth(n,v)>=0&&!reserved.has(key(v));
  const put=p=>{
    pieces.push(p);
    if(p.curve)curves.push(p);
    for(const v of p.cells){
      reserved.add(key(v));
      if(!p.curve)grid.set(key(v),p);
    }
    if(pieces.length===1)for(const v of ray(p,n))reserved.add(key(v));
  };
  function curve(first){
    for(let tries=0;tries<100;tries++){
      const r=2+Math.floor(rng()*Math.min(4,Math.floor((n-3)/2)));
      const angle=Math.floor(rng()*4)*tau/4,sign=rng()<.5?1:-1;
      const a={r,angle,sign,sweep:pick(first?[1.24,1.5,1.72]:[.56,.8,1,1.3],rng)*Math.PI,
        x:Math.floor(rng()*n),y:Math.floor(rng()*n)};
      if(curves.some(q=>Math.hypot(a.x-q.curve.x,a.y-q.curve.y)<2))continue;
      const head=along(a,angle).map(Math.round);
      if(first&&depth(n,head)<Math.floor(n/4))continue;
      const cells=[],halo=new Set();
      let valid=true;
      for(let i=0;i<=r*48;i++){
        const v=along(a,angle-sign*a.sweep*i/(r*48)),c=v.map(Math.round);
        if(!free(c)||depth(n,v)<-.05){valid=false;break;}
        if(!cells.length||key(c)!==key(cells.at(-1)))cells.push(c);
        for(let x=c[0]-1;x<=c[0]+1;x++)for(let y=c[1]-1;y<=c[1]+1;y++){
          if((x-v[0])**2+(y-v[1])**2<.76**2){
            if(reserved.has(key([x,y]))){valid=false;break;}
            halo.add(key([x,y]));
          }
        }
        if(!valid)break;
      }
      if(!valid)continue;
      const p={curve:a,cells:cells.reverse()};
      if(!direction(p))continue;
      put(p);for(const k of halo)reserved.add(k);
      return true;
    }
    return false;
  }
  function walk(first){
    for(let tries=0;tries<70;tries++){
      const v=[Math.floor(rng()*n),Math.floor(rng()*n)],d=pick(DIRECTIONS,rng);
      if(first&&depth(n,v)<Math.floor(n/4))continue;
      const back=[v[0]-d.x,v[1]-d.y];
      if(!free(v)||!free(back))continue;
      const p={cells:[back,v]},taken=new Set([key(v),key(back),...ray(p,n).map(key)]);
      const size=Math.floor(n*(.85+.75*rng()))+4;
      while(p.cells.length<size){
        const [[x,y],[u,w]]=p.cells;
        const options=DIRECTIONS.map(t=>[x+t.x,y+t.y]).filter(c=>free(c)&&!taken.has(key(c)));
        if(!options.length)break;
        const straight=options.find(([a,b])=>a===2*x-u&&b===2*y-w);
        const next=straight&&rng()<.57?straight:pick(options,rng);
        p.cells.unshift(next);taken.add(key(next));
      }
      if(p.cells.length<(first?11:7))continue;
      put(p);return true;
    }
    return false;
  }
  if(arcFirst?!curve(true):!walk(true))return null;
  if(circular)for(let i=0;i<Math.ceil(count/13);i++)if(!curve(false))break;
  if(circular&&!curves.length)return null;
  for(let i=0;i<Math.ceil(count/8);i++)if(!walk(false))break;
  const pairs=[];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(free([x,y])){
    for(const v of [[x+1,y],[x,y+1]])if(free(v))pairs.push([[x,y],v]);
  }
  while(pieces.length<count&&pairs.length){
    const i=Math.floor(rng()*pairs.length),cells=pairs[i];
    pairs[i]=pairs.at(-1);pairs.pop();
    if(cells.every(free))put({cells});
  }
  if(pieces.length!==count||!pieces.some(p=>p.cells.length>=11))return null;
  // Precompute both orientations. A piece may only point at paths
  // already removed. This also accounts for arcs between grid points.
  const options=[];
  pieces.forEach((p,i)=>{
    p.id=i+1;
    const paths=(i===0||p.curve)?[p.cells]:[p.cells,p.cells.slice().reverse()];
    for(const cells of paths){
      const stops=trace(n,p.curve?p:{cells},grid,curves);
      if(!stops.includes(p))options.push({p,cells,stops,noise:rng()});
    }
  });
  const stages=new Map();
  while(stages.size<count){
    let best=null,rank=-Infinity;
    for(const o of options){
      if(stages.has(o.p)||o.stops.some(q=>!stages.has(q)))continue;
      const stage=o.stops.length?1+Math.max(...o.stops.map(q=>stages.get(q))):0;
      const score=stage*1.4+o.noise*3+(o.stops.includes(pieces[0])?3:0);
      if(score>rank){best=o;rank=score;best.stage=stage;}
    }
    if(!best)return null;
    stages.set(best.p,best.stage);
    best.p.cells=best.cells;best.p.stops=best.stops;
  }
  const start=pieces.filter(p=>!p.stops.length);
  const opened=pieces.filter(p=>p.stops.length===1&&p.stops[0]===pieces[0]);
  const outside=opened.filter(p=>depth(n,p.cells.at(-1))<depth(n,pieces[0].cells.at(-1)));
  const rank=Math.min(2,outside.length)*6+Math.min(3,opened.length)*3+
    Math.max(...stages.values())*.55-Math.abs(start.length-(2+count/12))*1.4;
  return {n,pieces,rank,reserved,grid,curves,stages};
}
export function layout(count,seed,circular=true){
  if(count===3&&seed==='level1'||seed==='form-3')return previous.layout(count,seed,circular);
  const rng=random(seed);
  const arcFirst=count<10||random(seed+'-opener')()<.58;
  let best=null;
  for(let i=0;i<32;i++){
    const n=Math.max(9,Math.ceil(Math.sqrt(count*4.5+26)))+Math.floor(i/12);
    const b=build(n,count,circular,rng,circular&&(i>=24||arcFirst));
    if(b&&(!best||b.rank>best.rank))best=b;
    if(i>=9&&best&&best.rank>9)break;
  }
  if(!best)return previous.layout(count,seed,circular);
  const {n,pieces,reserved,grid,curves,stages}=best;
  // Extend short tails only where they cannot obstruct a prior stage.
  const earliest=new Map();
  for(const p of pieces)for(const v of ray(p,n)){
    const k=key(v);
    earliest.set(k,Math.min(earliest.get(k)??Infinity,stages.get(p)));
  }
  for(const p of pieces){
    if(p.curve||p.cells.length!==2||rng()<.17)continue;
    const length=3+Math.floor(rng()*6);
    while(p.cells.length<length){
      const [x,y]=p.cells[0];
      const available=DIRECTIONS.map(d=>[x+d.x,y+d.y]).filter(v=>
        depth(n,v)>=0&&!reserved.has(key(v))&&(earliest.get(key(v))??Infinity)>stages.get(p));
      if(!available.length)break;
      const v=pick(available,rng);
      p.cells.unshift(v);grid.set(key(v),p);reserved.add(key(v));
    }
  }
  for(const p of pieces)p.stops=trace(n,p,grid,curves);
  return {n,pieces};
}
export {random,trace,depth,key,pick,along,tau};
