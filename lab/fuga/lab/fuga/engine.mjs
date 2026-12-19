/** FUGA: non-overlapping, orthogonal arrows with a clear-ray removal rule. */
export const DIRECTIONS = [
  {x:1,y:0,name:'derecha',symbol:'→'},
  {x:0,y:1,name:'abajo',symbol:'↓'},
  {x:-1,y:0,name:'izquierda',symbol:'←'},
  {x:0,y:-1,name:'arriba',symbol:'↑'}
];
const key = (x,y) => x+','+y;
const inside = (x,y,n) => x>=0 && y>=0 && x<n && y<n;
export function direction(piece) {
  const a=piece.cells.at(-2), b=piece.cells.at(-1);
  return DIRECTIONS.find(d=>d.x===b[0]-a[0] && d.y===b[1]-a[1]);
}
export function ray(piece,n) {
  const d=direction(piece), [hx,hy]=piece.cells.at(-1), result=[];
  for(let x=hx+d.x,y=hy+d.y;inside(x,y,n);x+=d.x,y+=d.y) result.push([x,y]);
  return result;
}
export function occupied(pieces) {
  const map=new Map();
  for(const p of pieces) for(const [x,y] of p.cells) map.set(key(x,y),p.id);
  return map;
}
export function blocker(piece,pieces,n) {
  const map=occupied(pieces);
  for(const [x,y] of ray(piece,n)) {
    const id=map.get(key(x,y));
    if(id!==undefined) return id;
  }
  return null;
}
export function solve(board) {
  let remaining=board.pieces.slice(), order=[];
  while(remaining.length) {
    const p=remaining.find(p=>blocker(p,remaining,board.n)===null);
    if(!p) return null;
    order.push(p.id);
    remaining=remaining.filter(q=>q.id!==p.id);
  }
  return order;
}
function random(seed) {
  let h=2166136261;
  for(const c of String(seed)) h=Math.imul(h^c.charCodeAt(0),16777619);
  return ()=>{ h=(h+0x6D2B79F5)|0; let t=Math.imul(h^(h>>>15),1|h); t^=t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; };
}
const pick=(a,r)=>a[Math.floor(r()*a.length)];
export const LEVEL_COUNT=60;
function configForCount(target) {
  // One more arrow per round; the board grows only when the density requires it.
  return {n:Math.max(4,Math.ceil(Math.sqrt(target*3.15))),target,
    maxLength:Math.min(8,3+Math.floor((target-3)/7))};
}
export function levelConfig(level) {
  return configForCount(level+2);
}
export function tutorial() {
  return {n:4,pieces:[
    {id:1,cells:[[0,1],[1,1]]},
    {id:2,cells:[[2,2],[2,1],[2,0]]},
    {id:3,cells:[[3,3],[2,3],[1,3]]}
  ]};
}

// Start with disjoint dominoes, choose a valid removal order and extend
// their tails into unused cells. A later arrow may never occupy an earlier
// exit ray. Thus the chosen order remains valid, including all bends.
function buildBoard(n,target,maxLength,r) {
  const pairs=[], k=(x,y)=>y*n+x;
  for(let y=0;y+1<n;y+=2)for(let x=0;x+1<n;x+=2){
    if(r()<.5)pairs.push([[x,y],[x+1,y]],[[x,y+1],[x+1,y+1]]);
    else pairs.push([[x,y],[x,y+1]],[[x+1,y],[x+1,y+1]]);
  }
  if(n%2){
    for(let x=0;x+1<n;x+=2)pairs.push([[x,n-1],[x+1,n-1]]);
    for(let y=0;y+1<n;y+=2)pairs.push([[n-1,y],[n-1,y+1]]);
  }
  for(let i=pairs.length-1;i>0;i--){
    const j=Math.floor(r()*(i+1));[pairs[i],pairs[j]]=[pairs[j],pairs[i]];
  }
  const left=pairs.slice(0,target), used=new Set(left.flat().map(c=>k(...c)));
  const remaining=new Set(used), earlier=new Map(), protectedRay=new Set(), pieces=[];
  const depths=new Map();
  while(left.length){
    let best=null,bestScore=-Infinity;
    for(let i=0;i<left.length;i++)for(const reversed of [false,true]){
      const cells=reversed?left[i].slice().reverse():left[i].slice();
      const p={id:pieces.length+1,cells}, exit=ray(p,n).map(c=>k(...c));
      if(exit.some(cell=>remaining.has(cell)))continue;
      const blocks=new Set(exit.map(cell=>earlier.get(cell)).filter(Boolean));
      const depth=blocks.size?1+Math.max(...[...blocks].map(id=>depths.get(id))):0;
      const score=depth*4+blocks.size*2+exit.length*.12+r()*4;
      if(score>bestScore){bestScore=score;best={i,p,exit,depth};}
    }
    // The rightmost, then bottommost remaining cell always has an exit
    // along its domino, so at least one candidate must exist.
    const {i,p,exit,depth}=best;
    left.splice(i,1);
    const forbidden=new Set(exit);
    const desired=2+Math.floor(r()*Math.max(1,maxLength-1));
    while(p.cells.length<desired){
      const [x,y]=p.cells[0];
      const [ax,ay]=p.cells[1];
      const options=DIRECTIONS.map(d=>[x+d.x,y+d.y]).filter(([a,b])=>
        inside(a,b,n)&&!used.has(k(a,b))&&!protectedRay.has(k(a,b))&&!forbidden.has(k(a,b)));
      if(!options.length)break;
      const bends=options.filter(([a,b])=>a!==ax&&b!==ay);
      const next=pick(bends.length&&r()<.75?bends:options,r);
      p.cells.unshift(next);used.add(k(...next));
    }
    for(const c of p.cells){remaining.delete(k(...c));earlier.set(k(...c),p.id);}
    for(const cell of exit)protectedRay.add(cell);
    depths.set(p.id,depth);pieces.push(p);
  }
  return {n,pieces};
}

export function complexity(board) {
  const map=occupied(board.pieces), depth=new Map();
  // Each dependency points from an arrow to one or more arrows that must
  // leave before it. The longest chain measures more than the piece count.
  function visit(p) {
    if(depth.has(p.id))return depth.get(p.id);
    const ids=new Set(ray(p,board.n).map(c=>map.get(key(...c))).filter(id=>id!==undefined));
    let d=0;
    for(const id of ids)d=Math.max(d,1+visit(board.pieces.find(q=>q.id===id)));
    depth.set(p.id,d);return d;
  }
  const depths=board.pieces.map(visit);
  return {blocked:depths.filter(d=>d>0).length,depth:Math.max(0,...depths),
    links:depths.reduce((a,b)=>a+b,0)};
}
function finish(board) {
  board.pieces.sort((a,b)=>a.cells.at(-1)[1]-b.cells.at(-1)[1]||a.cells.at(-1)[0]-b.cells.at(-1)[0]);
  board.pieces.forEach((p,i)=>p.id=i+1);
  return board;
}
export function generate(seed,config) {
  const {target,maxLength}=config,r=random(seed);
  const n=Math.max(config.n,Math.ceil(Math.sqrt(2*target+1)));
  let best=null,rank=-Infinity;
  for(let attempt=0;attempt<8;attempt++){
    const board=buildBoard(n,target,maxLength,r);
    const c=complexity(board);
    const bends=board.pieces.reduce((sum,p)=>sum+p.cells.slice(2).filter((v,i)=>v[0]!==p.cells[i][0]&&v[1]!==p.cells[i][1]).length,0);
    const score=c.blocked*5+c.depth*3+c.links/target+bends*.4;
    if(score>rank){rank=score;best=board;}
  }
  return finish(best);
}
export function classic(level) {
  return level===1?tutorial():generate('fuga-classic-v2-'+level,levelConfig(level));
}
export function variant(seed,difficulty,round=1) {
  const base=difficulty==='Fácil'?7:difficulty==='Difícil'?25:14;
  return generate('fuga-variant-v2-'+seed,configForCount(Math.min(LEVEL_COUNT+2,base+round-1)));
}
