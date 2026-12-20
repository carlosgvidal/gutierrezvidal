/** FUGA: non-overlapping, arrows with a clear-ray removal rule. */
export const DIRECTIONS = [
  {x:1,y:0,name:'derecha',symbol:'→'},
  {x:0,y:1,name:'abajo',symbol:'↓'},
  {x:-1,y:0,name:'izquierda',symbol:'←'},
  {x:0,y:-1,name:'arriba',symbol:'↑'}
];
// Keep four-way walks unchanged for saved boards.
const headings=DIRECTIONS.concat([
  {x:1,y:1,name:'abajo a la derecha',symbol:'↘'},
  {x:-1,y:1,name:'abajo a la izquierda',symbol:'↙'},
  {x:-1,y:-1,name:'arriba a la izquierda',symbol:'↖'},
  {x:1,y:-1,name:'arriba a la derecha',symbol:'↗'}
]);
const key = (x,y) => x+','+y;
const inside = (x,y,n) => x>=0 && y>=0 && x<n && y<n;
export function direction(piece) {
  const a=piece.cells.at(-2), b=piece.cells.at(-1);
  return headings.find(d=>d.x===b[0]-a[0] && d.y===b[1]-a[1]);
}
export function orientation(p){
  const d=direction(p);
  return (Math.round(Math.atan2(d.y,d.x)*2/Math.PI)+4)%4;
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
export const activePieces=(board,history)=>board.pieces.filter(p=>!history.includes(p.id));

export function obstruction(board,piece,pieces) {
  const id=blocker(piece,pieces,board.n);
  return id===null?null:{kind:'piece',id};
}
export function available(board,history) {
  const pieces=activePieces(board,history);
  return pieces.filter(p=>obstruction(board,p,pieces)===null);
}
export function solve(board,initial=[]) {
  const history=initial.slice(),order=[];
  while(activePieces(board,history).length){
    const p=available(board,history)[0];
    if(!p)return null;
    history.push(p.id);order.push(p.id);
  }
  return order;
}
function random(seed) {
  let h=2166136261;
  for(const c of String(seed)) h=Math.imul(h^c.charCodeAt(0),16777619);
  return ()=>{ h=(h+0x6D2B79F5)|0; let t=Math.imul(h^(h>>>15),1|h); t^=t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; };
}
const pick=(a,r)=>a[Math.floor(r()*a.length)];
// Retain named exports for cached clients up to v20 only.
export const MAX_PIECES=60, LEVEL_COUNT=20;
// The level selector expands as the player completes new boards.
export const levelSize=level=>Math.max(3,level*3);
export const initialCount=difficulty=>difficulty==='Fácil'?7:difficulty==='Difícil'?25:14;
function configForCount(target) {
  // Larger boards also permit longer, more interdependent arrow trajectories.
  return {n:Math.max(4,Math.ceil(Math.sqrt(target*3.15))),target,
    maxLength:Math.min(8,3+Math.floor((target-3)/7)),
    spacing:target>=19?2:target>=5?1:0};
}
export function levelConfig(level) {
  return configForCount(levelSize(level));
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
function buildBoard(n,target,maxLength,r,spacing=0) {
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
  let recent=[],gaps=0;
  while(left.length){
    let best=null,bestScore=-Infinity;
    for(let i=0;i<left.length;i++)for(const reversed of [false,true]){
      const cells=reversed?left[i].slice().reverse():left[i].slice();
      const p={id:pieces.length+1,cells}, exit=ray(p,n).map(c=>k(...c));
      if(exit.some(cell=>remaining.has(cell)))continue;
      const blocks=new Set(exit.map(cell=>earlier.get(cell)).filter(Boolean));
      const depth=blocks.size?1+Math.max(...[...blocks].map(id=>depths.get(id))):0;
      const closeDependency=recent.some(q=>exit.some(cell=>q.cells.some(c=>k(...c)===cell)));
      const score=depth*4+blocks.size*2+exit.length*.12+r()*4-(closeDependency?1000:0);
      if(score>bestScore){bestScore=score;best={i,p,exit,depth,closeDependency};}
    }
    // The rightmost, then bottommost remaining cell always has an exit
    // along its domino, so at least one candidate must exist.
    const {i,p,exit,depth,closeDependency}=best;
    if(closeDependency){recent=[];gaps++;}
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
    recent=spacing?[...recent,p].slice(-spacing):[];
  }
  return {n,pieces,gaps};
}

export function complexity(board) {
  const map=occupied(board.pieces), depth=new Map();
  // Each dependency points from an arrow to one or more arrows that must
  // leave before it. The longest chain measures more than the piece count.
  function visit(p) {
    if(depth.has(p.id))return depth.get(p.id);
    const exit=ray(p,board.n);
    const ids=new Set(exit.map(c=>map.get(key(...c))).filter(id=>id!==undefined));
    let d=0;
    for(const id of ids)d=Math.max(d,1+visit(board.pieces.find(q=>q.id===id)));
    depth.set(p.id,d);return d;
  }
  const depths=board.pieces.map(visit);
  return {blocked:depths.filter(d=>d>0).length,depth:Math.max(0,...depths),
    links:depths.reduce((a,b)=>a+b,0)};
}
function finish(board) {
  // The old layout-selection regions are internal only. Discard them so
  // retained deterministic piece geometry never introduces an obstacle.
  delete board.gaps;
  delete board.rooms;
  board.pieces.sort((a,b)=>a.cells.at(-1)[1]-b.cells.at(-1)[1]||a.cells.at(-1)[0]-b.cells.at(-1)[0]);
  board.pieces.forEach((p,i)=>p.id=i+1);
  return board;
}
export function generate(seed,config) {
  const {target,maxLength,spacing=0}=config,r=random(seed);
  const n=Math.max(config.n,Math.ceil(Math.sqrt(2*target+1)));
  let best=null,rank=-Infinity;
  for(let attempt=0;attempt<8;attempt++){
    const board=buildBoard(n,target,maxLength,r,spacing);
    const c=complexity(board);
    const bends=board.pieces.reduce((sum,p)=>sum+p.cells.slice(2).filter((v,i)=>v[0]!==p.cells[i][0]&&v[1]!==p.cells[i][1]).length,0);
    const score=c.blocked*5+c.depth*3+c.links/target+bends*1.4-board.gaps*2;
    if(score>rank){rank=score;best=board;}
  }
  return finish(best);
}
export function classic(level) {
  if(level===1)return tutorial();
  return generate('fuga-classic-v9-'+level,levelConfig(level));
}
export function variant(seed,difficulty,count=initialCount(difficulty)) {
  return generate('fuga-variant-v9-'+seed,configForCount(Math.max(3,count)));
}
