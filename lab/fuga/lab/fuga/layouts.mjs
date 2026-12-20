import {generate,obstruction,direction,activePieces} from './engine-v9.mjs';

function random(seed){
  let h=2166136261;
  for(const c of String(seed))h=Math.imul(h^c.charCodeAt(0),16777619);
  return ()=>{h=(Math.imul(h,1664525)+1013904223)>>>0;return h/4294967296;};
}
const quarter=Math.PI/2;
const at=(c,r,a)=>[c+r*Math.cos(a),c+r*Math.sin(a)];
// Each arc ends at a cardinal point. The exit continues along its tangent.
// Sample one cell per minor-axis step, so concentric lanes never share a cell.
function arc(c,r,end,span,sign){
  const angle=end*quarter;
  const sweep=span*quarter-Math.acos(1-.7/r);
  const cells=[];
  for(let i=0;i<=r*32;i++){
    const a=angle-sign*sweep*i/(r*32);
    const x=Math.cos(a)*r,y=Math.sin(a)*r;
    const minor=Math.min(Math.abs(x),Math.abs(y));
    if(Math.abs(Math.round(minor)-minor)>.085)continue;
    const cell=[c+Math.round(x),c+Math.round(y)];
    if(String(cell)!==String(cells.at(-1)))cells.push(cell);
  }
  return {cells:cells.reverse(),curve:{c,r,angle,sweep,sign}};
}
export function arcPath(p){
  const {c,r,angle,sweep,sign}=p.curve;
  const start=at(c,r,angle-sign*sweep).map(v=>v*64+32);
  const head=p.cells.at(-1).map(v=>v*64+32);
  const radius=r*64;
  return {head,length:sweep*radius,path:'M'+start.join(' ')+' A'+radius+' '+radius+' 0 '+Number(sweep>Math.PI)+' '+Number(sign>0)+' '+head.join(' ')};
}
function disk(count,rng){
  const lanes=[];
  for(let left=count,r=2;left;r++){
    const parts=Math.min(left,r===2?1:r>=5&&rng()<.6?3:2);
    lanes.push(parts);left-=parts;
  }
  const c=lanes.length+1,pieces=[];
  let end=Math.floor(rng()*4);
  lanes.forEach((parts,i)=>{
    const r=i+2,sign=rng()<.5?1:-1;
    end=(end+1+Math.floor(rng()*3))%4;
    const spans=parts===1?[4]:parts===3?[2,1,1]:r>=4&&rng()<.65?[3,1]:[2,2];
    for(const span of spans){
      end+=sign*span;
      pieces.push(arc(c,r,end,span,sign));
    }
  });
  return {n:2*c+1,pieces};
}
// Cut a perimeter into unequal lengths. Leaving a break at a corner
// guarantees the last segment can leave, then its predecessor, and so on.
function frame(board,count,rng){
  const n=board.n+2,last=n-1,loop=[];
  for(const p of board.pieces){
    p.cells=p.cells.map(([x,y])=>[x+1,y+1]);
    if(p.curve)p.curve.c++;
  }
  for(let side=0;side<4;side++)for(let i=1;i<=last;i++)
    loop.push([[i,0],[last,i],[last-i,last],[0,last-i]][side]);
  const offset=last*Math.floor(rng()*4);
  loop.push(...loop.splice(0,offset));
  if(rng()<.5)for(const v of loop)v.reverse();
  const lengths=Array(count).fill(2);
  let extra=loop.length-2*count;
  const long=Math.min(extra,Math.floor(last*(.95+rng()*.65)));
  lengths[Math.floor(rng()*count)]+=long;extra-=long;
  while(extra-->0)lengths[Math.floor(rng()*count)]++;
  const band=lengths.map((size,id)=>({id,cells:loop.splice(0,size)}));
  // Reverse some sections only when that exit is already free.
  for(let i=band.length-1;i>=0;i--){
    const p=band[i],live=band.slice(0,i+1);
    if(rng()<.6&&!obstruction({n},{cells:p.cells.slice().reverse()},live))p.cells.reverse();
  }
  board.n=n;board.pieces.push(...band);
}
export function layout(count,seed,circular=true){
  const rng=random(seed);
  let core=count;
  const bands=[];
  const limit=circular?9:Math.max(3,Math.floor(count*.55));
  while(core>limit){
    const size=Math.min(core-3,Math.max(4,Math.floor(Math.sqrt(core)*(1.35+rng()*.56))));
    bands.unshift(size);core-=size;
  }
  const board=circular?disk(core,rng):generate(seed,{n:Math.ceil(Math.sqrt(core*4.9)),target:core,maxLength:14,spacing:1});
  for(const size of bands)frame(board,size,rng);
  board.pieces.forEach((p,i)=>p.id=i+1);
  if(!circular)weave(board,rng);
  return board;
}

// A tangent may cross a curve between two grid points. Use the actual
// circle intersection for that part of the ray, also when replaying a save.
export function blocked(board,p,pieces){
  if(!p.curve)return obstruction(board,p,pieces);
  const {r,angle,sign}=p.curve;
  let nearest=null;
  for(const q of pieces){
    const a=q.curve;
    if(!a||a.r<=r||nearest&&a.r>=nearest.curve.r)continue;
    const hit=angle+sign*Math.acos(r/a.r);
    const delta=((a.angle-hit)*a.sign%(2*Math.PI)+2*Math.PI)%(2*Math.PI);
    if(delta<=a.sweep+1e-8)nearest=q;
  }
  return nearest?{id:nearest.id,kind:'piece'}:obstruction(board,p,pieces.filter(q=>!q.curve));
}
export function choices(board,history){
  const live=activePieces(board,history);
  return live.filter(p=>!blocked(board,p,live));
}
// Join parallel paths across adjacent lanes. Keep the two heads and
// accept a rerouting only if the dependency graph is still acyclic.
function weave(board,rng){
  const {pieces,n}=board;
  const owners=new Int16Array(n*n);
  const index=([x,y])=>x+y*n;
  function playable(){
    owners.fill(0);
    for(const p of pieces)for(const cell of p.cells)owners[index(cell)]=p.id;
    const marks=new Uint8Array(pieces.length+1);
    function visit(p){
      if(marks[p.id])return marks[p.id]===2;
      marks[p.id]=1;
      const d=direction(p);
      let [x,y]=p.cells.at(-1);
      for(x+=d.x,y+=d.y;x>=0&&y>=0&&x<n&&y<n;x+=d.x,y+=d.y){
        const id=owners[x+y*n];
        if(id&&!visit(pieces[id-1]))return false;
      }
      marks[p.id]=2;
      return true;
    }
    return pieces.every(visit);
  }
  const near=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])===1;
  for(let pass=0;pass<3;pass++){
    const pairs=[];
    for(const p of pieces)for(const q of pieces){
      if(p.id>=q.id)continue;
      for(let i=1;i<p.cells.length-1;i++)for(let j=1;j<q.cells.length-1;j++){
        if(near(p.cells[i-1],q.cells[j])&&near(q.cells[j-1],p.cells[i]))pairs.push([p,q,i,j]);
      }
    }
    const changed=new Set();
    while(pairs.length){
      const [p,q,i,j]=pairs.splice(Math.floor(rng()*pairs.length),1)[0];
      if(changed.has(p)||changed.has(q))continue;
      const a=p.cells,b=q.cells;
      p.cells=b.slice(0,j).concat(a.slice(i));
      q.cells=a.slice(0,i).concat(b.slice(j));
      if(playable()&&pieces.some(t=>t.cells.length>=10)){
        changed.add(p);changed.add(q);
      }else{p.cells=a;q.cells=b;}
    }
  }
}
