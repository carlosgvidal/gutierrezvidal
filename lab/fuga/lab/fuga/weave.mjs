// Cover the square first, then cut the continuous line into playable arrows.
// The first candidate is a guaranteed peel from the outside in. Other
// candidates exchange lanes and endpoints, retaining only solvable cuts.
import {DIRECTIONS,ray} from './engine-v9.mjs?v=24';
import {random} from './remix.mjs?v=13';

const grammar={
  direccion:   {spiral:0,turns:.16,fold:.10,radius:14},
  serie:       {spiral:0,turns:.04,fold:.05,radius:16},
  inscripcion: {spiral:1,turns:.07,fold:.04,radius:20},
  deriva:      {spiral:1,turns:.23,fold:.18,radius:60},
  fractura:    {spiral:.32,turns:.6,fold:.34,radius:10},
  suspension:  {spiral:.54,turns:.27,fold:.13,radius:44}
};
const reverse=(a,lo,hi)=>{
  while(lo<hi){const t=a[lo];a[lo++]=a[hi];a[hi--]=t;}
};
function strand(n,spiral,rng,turns){
  const path=[];
  // Alternate concentric frames with a banded interior.
  const rings=spiral?(turns&&rng()<.5?1+Math.floor(rng()*n/3):Math.ceil(n/2)):0;
  for(let a=0,b=n-1;a<rings;a++,b--){
      for(let x=a;x<=b;x++)path.push([x,a]);
      for(let y=a+1;y<=b;y++)path.push([b,y]);
      if(b>a)for(let x=b-1;x>=a;x--)path.push([x,b]);
      for(let y=b-1;y>a;y--)path.push([a,y]);
  }
  for(let y=rings;y<n-rings;y++){
    for(let x=rings;x<n-rings;x++)path.push([(y-rings)%2?n-1-x:x,y]);
  }
  // Rejoin a free end to an adjacent lane. Reversing the intervening
  // section leaves every cell visited once, including both corners.
  const index=new Int32Array(n*n);
  path.forEach(([x,y],i)=>index[y*n+x]=i);
  for(let t=0;t<turns;t++){
    const first=rng()<.5,i=first?0:path.length-1;
    const [x,y]=path[i],d=DIRECTIONS[Math.floor(rng()*4)];
    const u=x+d.x,v=y+d.y;
    if(u<0||u>=n||v<0||v>=n)continue;
    const j=index[v*n+u];
    if(Math.abs(i-j)<=1)continue;
    const lo=first?0:j+1,hi=first?j-1:i;
    reverse(path,lo,hi);
    for(let k=lo;k<=hi;k++)index[path[k][1]*n+path[k][0]]=k;
  }
  const swap=rng()<.5,flip=rng()<.5,mirror=rng()<.5;
  return path.map(([a,b])=>{
    const x=flip?n-1-a:a,y=mirror?n-1-b:b;
    return swap?[y,x]:[x,y];
  });
}
// A triangular field of paired diagonals meets parallel strokes at a seam.
// Every row ends at the seam, including the staggered transition.
function stair(s){
  const band=[[0,s]];
  for(let x=0;x<s;x++)band.push([x,s-x-1],[x+1,s-x-1]);
  return band;
}
function fault(n,count,rng,split){
  const m=2*Math.floor(n*(.26+.14*rng()));
  const lanes=[];
  for(let s=1;s<m;s+=2)lanes.push(stair(s));
  const limit=n-m;
  if(split)for(let i=0;i<m/2;i++)lanes.push(lanes[i].map(([x,y])=>[n-1-x,n-1-y]));
  for(let y=0;y<n;y++){
    const row=[];
    const end=split?Math.min(n,n+limit-y-1):n;
    for(let x=Math.max(0,m-y);x<end;x++)row.push([x,y]);
    lanes.push(row);
  }
  if(lanes.length>count||lanes.some(a=>a.length<2))return null;
  const anchor=lanes.reduce((a,b)=>a.length>=b.length?a:b);
  while(lanes.length<count){
    let best=null,rank=0;
    for(const a of lanes)if(a!==anchor&&a.length>=6){
      const r=a.length*(.6+.4*rng());
      if(r>rank){best=a;rank=r;}
    }
    if(!best)return null;
    lanes.push(best.splice(3+Math.floor(rng()*(best.length-5))));
  }
  const flip=rng()<.5,mirror=rng()<.5,swap=rng()<.5;
  return lanes.map(a=>({cells:a.map(([x,y])=>{
    const u=flip?n-1-x:x,v=mirror?n-1-y:y;
    return swap?[v,u]:[u,v];
  })}));
}
function cut(path,count,family,rng){
  const sizes=Array(count).fill(3),mean=path.length/count;
  sizes[Math.floor(rng()*count)]=Math.max(11,Math.floor(1.9*mean));
  let left=path.length-sizes.reduce((a,b)=>a+b,0);
  const period=3+Math.floor(rng()*3);
  for(let i=0;left>0;i++){
    const j=family==='serie'?i%count:Math.floor(rng()*count);
    const amount=Math.min(left,family==='suspension'?1+j%period:family==='serie'?1+(j%period===0?2:0):1+Math.floor(rng()*3));
    sizes[j]+=amount;left-=amount;
  }
  let offset=0;
  return sizes.map(size=>{
    const cells=path.slice(offset,offset+size);
    offset+=size;
    return {cells};
  });
}

// Swap the tails of neighboring paths across a square. This creates
// interlocking bends without opening holes or adding a crossing.
function weave(pieces,n,rng,weight){
  const map=new Map();
  for(const p of pieces)for(const [x,y] of p.cells)map.set(y*n+x,p);
  const used=new Set();
  for(const p of pieces){
    if(p.arc||p.diagonal||used.has(p)||rng()>=weight)continue;
    const a=p.cells;
    for(let i=1;i<a.length-2;i++){
      const [x,y]=a[i],[u,v]=a[i+1],sign=rng()<.5?1:-1;
      const dx=(y-v)*sign,dy=(u-x)*sign;
      const q=map.get((y+dy)*n+x+dx);
      if(!q||q.arc||q.diagonal||p===q||used.has(q))continue;
      const b=q.cells,j=b.findIndex(([l,r])=>l===x+dx&&r===y+dy);
      if(j<1||j>=b.length-1)continue;
      const k=b.findIndex(([l,r])=>l===u+dx&&r===v+dy);
      if(Math.abs(j-k)!==1||k<1||k>=b.length-1)continue;
      const front=k>j?b.slice(0,j+1).reverse():b.slice(j);
      const back=k>j?b.slice(k):b.slice(0,k+1).reverse();
      p.cells=a.slice(0,i+1).concat(front);
      q.cells=a.slice(i+1).reverse().concat(back);
      used.add(p);used.add(q);break;
    }
  }
}
function orient(pieces,n,rng,family,challenge){
  const owner=Array(n*n),waiting=new Map(),ready=[];
  for(const p of pieces)for(const [x,y] of p.cells)owner[y*n+x]=p;
  for(const p of pieces){
    for(const cells of [p.cells,p.cells.slice().reverse()]){
      const stops=[...new Set(ray({cells},n).map(([x,y])=>owner[y*n+x]))];
      if(stops.includes(p))continue;
      const option={p,cells,stops,left:stops.length,stage:0,priority:rng()+(challenge?Math.min(4,stops.length)*.28:0)};
      if(!stops.length)ready.push(option);
      for(const q of stops){
        if(!waiting.has(q))waiting.set(q,[]);
        waiting.get(q).push(option);
      }
    }
  }
  let starts=0,depth=0,forks=0,forced=0;
  const order=[];
  while(ready.length){
    let best=0;
    for(let i=1;i<ready.length;i++)
      if(ready[i].stage+ready[i].priority>ready[best].stage+ready[best].priority)best=i;
    const {p,cells,stops,stage}=ready[best];
    ready[best]=ready.at(-1);ready.pop();
    if(p.stops)continue;
    if(!ready.some(o=>o.p!==p&&!o.p.stops))forced++;
    p.cells=cells;p.stops=stops;order.push(p);
    if(!stage)starts++;
    depth=Math.max(depth,stage);
    let opened=0;
    for(const o of waiting.get(p)||[]){
      if(o.p.stops)continue;
      o.stage=Math.max(o.stage,stage+1);
      if(--o.left===0){ready.push(o);opened++;}
    }
    if(opened>1)forks++;
  }
  if(order.length!==pieces.length)return null;
  const bends=pieces.filter(p=>p.cells.some(([x,y],i,a)=>i>1&&x!==a[i-2][0]&&y!==a[i-2][1])).length;
  if(challenge){
    // Reward chains that turn back into the board. Count only the chosen
    // heads, not alternative orientations discarded during construction.
    const links=order.reduce((sum,p)=>sum+Math.min(4,p.stops.length),0);
    // Sum how many moves each arrow sits unobstructed before removal.
    const position=new Map(order.map((p,i)=>[p,i]));
    let slack=0;
    for(const [i,p] of order.entries()){
      const readyAt=p.stops.reduce((t,q)=>Math.max(t,position.get(q)+1),0);
      slack+=i-readyAt;
    }
    const rank=depth+links*.34+bends*.62-.82*slack-(8+pieces.length*.27)*Math.abs(starts-2);
    return {rank,order};
  }
  const rank=depth*.32+forks*.9-forced*.85+bends*(family==='serie'?.06:.23)-4*Math.abs(starts-(2+pieces.length/16));
  return {rank,order};
}
// Sweep from a corner. Each strip can turn into the adjacent side or
// double back across the same field. Unequal runs move the focus off axis.
function sweep(width,height,rng,turnRate){
  const path=[];
  let x=0,y=0,dx=1,dy=0,ux=0,uy=1;
  while(width&&height){
    for(let i=0;i<width;i++)path.push([x+i*dx,y+i*dy]);
    x+=(width-1)*dx+ux;y+=(width-1)*dy+uy;
    height--;
    if(rng()<turnRate){
      [width,height]=[height,width];
      [dx,dy,ux,uy]=[ux,uy,-dx,-dy];
    }else{dx=-dx;dy=-dy;}
  }
  return path;
}

// Unequal fields share a boundary. Cross it by exchanging adjacent
// tails before testing the exit dependencies of the entire board.
// The raster of a semicircle occupies every cell it traverses. Its two
// ends are tangent to the grid, so reversing it preserves the exit rule.
function offset(n,count,family,rng,variation=false,mixed=false){
  const fields=[[0,0,n,n]],tiles=[];
  if(variation){
    const slant=n>=8&&rng()<(['direccion','fractura'].includes(family)?.78:.34);
    const wide=n>=8&&(slant||rng()<.66);
    const w=slant&&n>=10&&rng()<.6?7:wide?5:3,h=wide?w:4;
    const left=n-w>=6?3+Math.floor(rng()*(n-w-5)):0;
    const top=mixed&&n-h>=6&&rng()<.6?3+Math.floor(rng()*(n-h-5)):0;
    fields.length=0;
    if(top)fields.push([0,0,n,top]);
    if(left)fields.push([0,top,left,h]);
    fields.push([left+w,top,n-left-w,h],[0,top+h,n,n-top-h]);
    const turn=Math.floor(rng()*(wide?4:2))*(wide?1:2);
    const place=([a,b])=>{
      const x=turn>=2?w-1-a:a,y=turn>=2?h-1-b:b;
      return turn%2?[left+y,top+w-1-x]:[left+x,top+y];
    };
    if(slant){
      // A true diagonal separates two staircases. Splitting a pair of
      // adjacent lanes creates parallel strokes without crossing shafts.
      for(let s=1;s<w;s+=2){
        const lane=stair(s);
        for(const side of [lane,lane.map(([x,y])=>[w-1-x,w-1-y])]){
          if(s>=3&&rng()<.36){
            for(const parity of [0,1])tiles.push({diagonal:true,cells:side.filter((_,i)=>i%2===parity).map(place)});
          }else tiles.push({cells:side.map(place)});
        }
      }
      tiles.push({diagonal:true,cells:Array.from({length:w},(_,x)=>place([x,w-1-x]))});
    }else{
      const paths=wide?[
        [15,10,11,6,7,8,13,14,19], [5,0,1,2,3,4,9],
        [12,17,22], [16,21,20], [18,23,24]
      ]:[[3,0,1,2,5],[4,7,6,9,10,11,8]];
      for(const ids of paths)tiles.push({arc:!tiles.length,cells:ids.map(id=>place([id%w,Math.floor(id/w)]))});
    }
    count-=tiles.length;
    if(count<fields.length)return [];
  }
  const parts=n<9?2:n<14?3:3+Math.floor(rng()*3);
  const swap=rng()<.5,flip=rng()<.5,mirror=rng()<.5;
  while(fields.length<Math.min(count,parts)){
    fields.sort((a,b)=>b[2]*b[3]-a[2]*a[3]);
    const [x,y,w,h]=fields[0],wide=w>=h;
    const side=Math.max(w,h);
    if(side<6)break;
    const span=Math.max(3,Math.floor(side*(.26+.18*rng())));
    const cut=rng()<.5?span:side-span;
    fields.shift();
    if(wide)fields.push([x,y,cut,h],[x+cut,y,w-cut,h]);
    else fields.push([x,y,w,cut],[x,y+cut,w,h-cut]);
  }
  const sizes=fields.map(([, ,w,h])=>w*h);
  const longest=variation?sizes.indexOf(Math.max(...sizes)):0;
  const allot=fields.map(()=>1);
  for(let i=fields.length;i<count;i++){
    let k=0;
    for(let j=1;j<fields.length;j++)if(sizes[j]/allot[j]>sizes[k]/allot[k])k=j;
    allot[k]++;
  }
  const rate={serie:.09,direccion:.25,fractura:.48,deriva:.64,inscripcion:.85,suspension:.4}[family];
  const transform=([u,v])=>{
    const l=flip?n-1-u:u,r=mirror?n-1-v:v;
    return swap?[r,l]:[l,r];
  };
  const pieces=tiles.map(p=>({...p,cells:p.cells.map(transform)}));
  return pieces.concat(fields.flatMap(([x,y,w,h],i)=>{
    const vertical=variation?rng()<.5:i%2===0;
    const turns=mixed ? .24+.56*rng() : variation&&rng()<.32?0:i===1?1-rate:rate;
    const lane=sweep(vertical?h:w,vertical?w:h,rng,turns);
    const path=lane.map(([a,b])=>{
      const u=x+(vertical?b:a),v=y+(vertical?a:b);
      return transform([u,v]);
    });
    const lengths=Array(allot[i]).fill(3);
    let spare=path.length-3*lengths.length;
    if(i===longest){
      const extra=Math.min(variation?n+3:8,spare);
      lengths[mixed?Math.floor(rng()*lengths.length):0]+=extra;spare-=extra;
    }
    while(spare-->0)lengths[Math.floor(rng()*lengths.length)]++;
    let start=0;
    return lengths.map(size=>{
      const cells=path.slice(start,start+size);
      start+=size;
      return {cells};
    });
  }));
}

// Count segments tangent to the nested square frames of the entire board.
// Penalize long runs around the same center, not local arcs or spirals.
function frameShare(pieces,n){
  let aligned=0,total=0;
  const ring=([x,y])=>Math.min(x,y,n-1-x,n-1-y);
  for(const {cells} of pieces)for(let i=1;i<cells.length;i++){
    if(ring(cells[i])===ring(cells[i-1]))aligned++;
    total++;
  }
  return aligned/total;
}
// Transfer an end of a later path to an earlier neighbour in the solution.
// Cells only move earlier, so they cannot introduce blockers for a third
// path. Check both new heads against this same order before committing.
function reflow(order,n,rng){
  const owner=new Int32Array(n*n);
  const mark=(cells,i)=>{for(const [x,y] of cells)owner[y*n+x]=i;};
  order.forEach((p,i)=>mark(p.cells,i));
  // Keep the last blocker of every ray. Transfers may delay a release,
  // but cannot turn a difficult position into a row of free exits.
  const lock=new Int32Array(n*n);
  function last(cells){
    let index=-1;
    for(const [x,y] of ray({cells},n)){
      const key=y*n+x;
      if(index<0||owner[key]>owner[index])index=key;
    }
    return index;
  }
  const gates=order.map(p=>last(p.cells));
  for(const key of gates)if(key>=0)lock[key]++;
  function allowed(cells,i){
    const k=last(cells),gate=gates[i];
    if(k===-1)return gate===-1;
    return owner[k]<i&&(gate===-1||owner[k]>=owner[gate]);
  }
  const flexible=p=>!p.arc&&!p.diagonal;
  const turns=order.length*82;
  const longest=order.reduce((p,q)=>p.cells.length>q.cells.length?p:q);
  for(let step=0;step<turns;step++){
    const i=Math.floor(rng()*order.length),p=order[i];
    if(!flexible(p)||p.cells.length>12)continue;
    const tail=rng()<.5;
    const [x,y]=p.cells[tail?0:p.cells.length-1],d=DIRECTIONS[Math.floor(rng()*4)];
    const u=x+d.x,v=y+d.y;
    if(u<0||v<0||u>=n||v>=n)continue;
    const j=owner[v*n+u],q=order[j];
    if(j<=i||q===longest||!flexible(q)||q.cells.length<4)continue;
    const a=q.cells,k=a.findIndex(([x,y])=>x===u&&y===v);
    const front=k<a.length/2;
    const keep=front?a.slice(k+1):a.slice(0,k);
    if(keep.length<3)continue;
    const part=front?a.slice(0,k+1):a.slice(k).reverse();
    const joined=tail?part.concat(p.cells):p.cells.concat(part.reverse());
    if(part.some(([x,y])=>lock[y*n+x]))continue;
    mark(part,i);
    if((!allowed(joined,i)&&!allowed(joined.reverse(),i))||
       (!allowed(keep,j)&&!allowed(keep.reverse(),j))){
      mark(part,j);
      continue;
    }
    p.cells=joined;q.cells=keep;
    for(const id of [i,j]){
      if(gates[id]>=0)lock[gates[id]]--;
      gates[id]=last(order[id].cells);
      if(gates[id]>=0)lock[gates[id]]++;
    }
  }
  for(const p of order)p.stops=[...new Set(ray(p,n).map(([x,y])=>order[owner[y*n+x]]))];
}

// Compare local directions as well as the whole board. Two large fields
// of parallel paths at right angles would cancel in a single global sum.
function parallelCost(pieces,n){
  const width=Math.min(6,n),stride=n+1;
  const sums=new Int32Array(stride*stride);
  for(const {cells} of pieces)for(let i=1;i<cells.length;i++){
    const [x,y]=cells[i],[a,b]=cells[i-1];
    sums[(y+1)*stride+x+1]=Math.abs(x-a)-Math.abs(y-b);
  }
  let cost=0,worst=0;
  for(let y=1;y<=n;y++)for(let x=1;x<=n;x++){
    const i=y*stride+x;
    sums[i]+=sums[i-1]+sums[i-stride]-sums[i-stride-1];
    if(x<width||y<width)continue;
    const local=sums[i]-sums[i-width]-sums[i-width*stride]+sums[i-width*stride-width];
    const bias=Math.abs(local)/(width*width);
    worst=Math.max(worst,bias);
    cost+=Math.max(0,bias-.34);
  }
  return pieces.length*3*Math.max(0,worst-.56)+3*cost+Math.max(0,Math.abs(sums.at(-1))-.12*n*n);
}
export function fullLayout(count,seed,family,version=22){
  if(seed==='level1'){
    const cells=version===22?strand(6,true,random(seed),0):sweep(6,6,random(seed),.48);
    const pieces=[cells.slice(11,23),cells.slice(0,11),cells.slice(23)].map((part,i)=>({
      id:i+1,cells:part.reverse(),radius:60
    }));
    return {n:6,pieces,family};
  }
  const style=grammar[family],n=Math.max(6,Math.ceil(Math.sqrt(count*6.15)));
  let best;
  const challenge=version>=24;
  const mixed=version>=25;
  const accent=random(seed+'/accent')()<.5?'diagonal':'arc';
  const trials=challenge ? (count>150?20:count>40?80:48) : (count>150?8:24);
  for(let j=0;j<trials;j++){
    const rng=random(seed+'/weave/'+j);
    const varied=version>=23&&j>0;
    const field=varied&&(challenge||j%3!==0);
    const spiral=rng()<style.spiral;
    const path=field?null:strand(n,spiral,rng,j?Math.round(style.turns*n*n):0);
    const staircase=!field&&j%2===1&&['fractura','direccion'].includes(family)&&fault(n,count,rng,family==='fractura');
    const variedField=challenge&&field&&count>=5&&j%5!==0;
    const pieces=field?offset(n,count,family,rng,variedField,mixed):staircase||cut(path,count,family,rng);
    if(j&&(!field||j%3===2))weave(pieces,n,rng,field?Math.min(style.fold+.18,10/count):style.fold);
    if(!pieces.some(p=>p.cells.length>=10))continue;
    const result=orient(pieces,n,rng,family,challenge);
    if(result&&mixed){
      reflow(result.order,n,rng);
      result.rank-=parallelCost(pieces,n);
    }
    if(result&&staircase)result.rank+=count*.48;
    if(result&&version>=23){
      result.rank-=count*1.4*Math.max(0,frameShare(pieces,n)-.49);
      if(field)result.rank+=(challenge?.18:.53)*count;
      if(variedField)result.rank+=count*(mixed ? (pieces.some(p=>p[accent]) ? .95 : .32) : 1.22);
    }
    if(!result||best&&best.rank>=result.rank)continue;
    result.order.forEach((p,i)=>{p.id=i+1;p.radius=style.radius;});
    best={n,pieces:result.order,family,rank:result.rank};
  }
  for(const p of best.pieces)if(p.arc){
    const [a,b]=p.cells[0],[u,v]=p.cells.at(-1),[l,t]=p.cells.at(-2);
    const x=(a+u)/2,y=(b+v)/2;
    p.curve={x,y,r:Math.hypot(u-x,v-y),angle:Math.atan2(v-y,u-x),
      sign:Math.sign((u-x)*(v-t)-(v-y)*(u-l)),sweep:Math.PI};
  }
  return best;
}

// Reverse the blocking graph once per board. The music can then reconstruct
// the same releases after undo or reload using only the ordered piece IDs.
export function releaseGraph(board){
  const {n,pieces}=board,owner=Array(n*n);
  for(const p of pieces)for(const [x,y] of p.cells)owner[y*n+x]=p;
  const graph=pieces.map(()=>({blockedBy:0,holds:[]}));
  for(const p of pieces){
    const stops=p.stops??[...new Set(ray(p,n).map(([x,y])=>owner[y*n+x]))];
    graph[p.id-1].blockedBy=stops.length;
    for(const q of stops)graph[q.id-1].holds.push(p.id);
  }
  return graph;
}
export function releases(graph,history){
  const remaining=graph.map(g=>g.blockedBy);
  return history.map(id=>graph[id-1].holds.filter(next=>--remaining[next-1]===0));
}
