import {fullLayout} from './weave.mjs?v=25';
import {direction,DIRECTIONS,ray} from './engine-v9.mjs';
import {layout as legacyLayout,random,trace,depth,key,pick,along,tau} from './remix.mjs?v=13';

export const families=['deriva','direccion','fractura','serie','inscripcion','suspension'];
export function familyOf(seed){
  const match=/^(?:classic-|level)(\d+)(?:-mix-(\d+))?$/.exec(seed);
  if(match)return families[(Number(match[1])-1+Number(match[2]||0))%6];
  const free=/^free-.*-(\d+)$/.exec(seed);
  return families[free?Number(free[1])%6:Math.floor(random(seed+'/family')()*6)];
}
export function profile(seed,board){
  const family=board.family||familyOf(seed);
  const used=board.pieces.reduce((a,p)=>a+p.cells.length,0);
  return {family,space:Math.max(0,1-used/board.n**2),
    keyShift:[0,2,5,7][Math.floor(random(seed+'/key')()*4)],
    pace:.88+.24*random(seed+'/tempo')(),tint:Math.round(28+30*random(seed+'/ink')())};
}
function build(n,count,seed,family,version){
  const rng=random(seed+'/geometry'),lengths=random(seed+'/lengths'),orient=random(seed+'/directions');
  const flow=pick(DIRECTIONS,orient),vertical=!!flow.y;
  const drift=family==='deriva',serial=family==='serie',axial=family==='direccion';
  const broken=family==='fractura',sparse=family==='suspension',nested=family==='inscripcion';
  const circular=drift||nested||sparse&&count>9;
  const arcFirst=drift||nested&&rng()<.45;
  const pieces=[],curves=[],grid=new Map(),reserved=new Set();
  const mid=Math.floor(n/2),offset=rng()<.5?0:-1;
  // Independent stream keeps the geometry of saved v13 boards intact.
  const plan=random(seed+'/axis'),modern=version>=14;
  const axis=modern?Math.round((n-1)*(.33+.34*plan())):mid;
  const tilt=modern?(plan()<.5?-1:1)*(.32+.24*plan()):.42;
  const band=Math.max(1,Math.round(n*(.06+.06*plan())));
  // Negative space stays traversable by exit rays.
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const [u,v]=vertical?[y,x]:[x,y];
    const fault=axis+offset+Math.floor((v-mid)*tilt);
    if(broken&&(u===fault||n>=13&&u===fault+1)||
       modern&&axial&&v===axis&&u>n*.2&&u<n*.8||
       modern&&serial&&v===axis&&u<mid||
       modern&&drift&&v===Math.round(axis+Math.sin(u*4/n)*band)&&u>mid||
       sparse&&(v===axis||u===mid&&v<axis||u===mid+offset+1&&v>axis)||
       nested&&Math.abs(u-axis)+Math.abs(v-mid)<=Math.floor(n/8))
      reserved.add(key([x,y]));
  }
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
      const size=Math.floor(n*(first?1.35+lengths()*.85:.55+lengths()*1.05))+4;
      while(p.cells.length<size){
        const [[x,y],[u,w]]=p.cells;
        const options=DIRECTIONS.map(t=>[x+t.x,y+t.y]).filter(c=>free(c)&&!taken.has(key(c)));
        if(!options.length)break;
        const straight=options.find(([a,b])=>a===2*x-u&&b===2*y-w);
        const next=straight&&rng()<(serial||axial||nested ? .86:.54)?straight:pick(options,rng);
        p.cells.unshift(next);taken.add(key(next));
      }
      if(p.cells.length<(first?11:7))continue;
      put(p);return true;
    }
    return false;
  }
  if(arcFirst?!curve(true):!walk(true))return null;
  // On larger grids, a full-width stroke uses O(n) cells. Scale their
  // number with the side, leaving room for all remaining arrowheads.
  const wide=count>60;
  if(serial){
    const start=1+Math.floor(rng()*2);
    for(let j=0;j<(wide?Math.ceil(n*.42):n)&&pieces.length<Math.ceil(count*.55);j++){
      const cells=[];
      for(let k=start;k<n-1-j%3;k++){
        const row=modern?(axis+1+j)%n:j;
        const v=vertical?[row,k]:[k,row];
        if(free(v))cells.push(v);else if(cells.length>=3)break;else cells.length=0;
      }
      if(cells.length>=3)put({cells,bar:true});
    }
  }
  if(circular)for(let i=0;i<(drift?Math.ceil(wide?n/4:count/7):nested?2:1)&&pieces.length<count-1;i++)if(!curve(false))break;
  if((drift||nested)&&!curves.length)return null;
  for(let i=0;i<Math.ceil(wide?n/(serial?6:3):count/(serial?16:8))&&pieces.length<count;i++)if(!walk(false))break;
  const pairs=[];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(free([x,y])){
    for(const v of [[x+1,y],[x,y+1]])if(free(v))pairs.push([[x,y],v]);
  }
  const preferred=pairs.filter(([a,b])=>vertical?a[0]===b[0]:a[1]===b[1]);
  if(axial||serial)while(preferred.length&&pieces.length<count*.8){
    const cells=preferred.splice(Math.floor(rng()*preferred.length),1)[0];
    if(cells.every(free))put({cells});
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
      if(!stops.includes(p))options.push({p,cells,stops,noise:orient()+(axial&&direction({cells})===flow?1.6:0)});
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
  const chain=1+Math.max(...stages.values());
  // Favor successive unlocks over a broad field of immediately free pieces.
  const branches=new Set(pieces.filter(p=>p.stops.length===1).map(p=>p.stops[0])).size;
  const challenge=version>=16&&count>=12?
    .6*branches+.65*chain-4*Math.abs(start.length-(2+count/24)):0;
  const rank=challenge+Math.min(2,outside.length)*3+Math.min(3,opened.length)*2-
    Math.abs(chain-(2+count*.37))*.85-Math.abs(start.length-(2+count/12))*1.4+
    (drift?curves.length*2:0)+(serial?pieces.filter(p=>p.bar).length:0);
  return {n,pieces,rank,reserved,grid,curves,stages};
}
export function layout(count,seed,version=25){
  if([22,23,24,25].includes(version))return fullLayout(count,seed,familyOf(seed),version);
  const family=familyOf(seed),rng=random(seed+'/tails');
  let best=null;
  const area={deriva:5.2,inscripcion:5.1,serie:5.2,direccion:4.6,fractura:5.6,suspension:6.9}[family];
  for(let i=0;i<36;i++){
    const n=Math.max(10,Math.ceil(Math.sqrt(count*area+27)))+Math.floor(i/12);
    const b=build(n,count,seed+'/'+i,family,version);
    if(b&&(!best||b.rank>best.rank))best=b;
    if(i>=(version>=16&&count>=12?23:11)&&best&&best.rank>1)break;
  }
  if(!best){
    const fallback=legacyLayout(count,seed,family==='deriva'||family==='inscripcion');
    if(count>60)fallback.family=family;
    return fallback;
  }
  const {n,pieces,reserved,grid,curves,stages}=best;
  // Extend short tails only where they cannot obstruct a prior stage.
  const earliest=new Map();
  for(const p of pieces)for(const v of ray(p,n)){
    const k=key(v);
    earliest.set(k,Math.min(earliest.get(k)??Infinity,stages.get(p)));
  }
  for(const p of pieces){
    if(p.curve||p.cells.length!==2||rng()<(family==='suspension' ? .55:.16))continue;
    const length=3+Math.floor(rng()*(family==='suspension'?3:7));
    while(p.cells.length<length){
      const [x,y]=p.cells[0];
      const available=DIRECTIONS.map(d=>[x+d.x,y+d.y]).filter(v=>
        depth(n,v)>=0&&!reserved.has(key(v))&&(earliest.get(key(v))??Infinity)>stages.get(p));
      if(!available.length)break;
      const line=available.find(([a,b])=>a===2*x-p.cells[1][0]&&b===2*y-p.cells[1][1]);
      const v=line&&['direccion','serie'].includes(family)?line:pick(available,rng);
      p.cells.unshift(v);grid.set(key(v),p);reserved.add(key(v));
    }
  }
  for(const p of pieces)p.stops=trace(n,p,grid,curves);
  return {n,pieces,family};
}
export {random,trace,depth,key,pick,along,tau};
