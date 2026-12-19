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
export function levelConfig(level) {
  if(level<=4) return {n:4,target:level+2,maxLength:3};
  if(level<=14) return {n:5,target:7+Math.floor((level-5)/4),maxLength:4};
  if(level<=32) return {n:6,target:10+Math.floor((level-15)/6),maxLength:5};
  if(level<=48) return {n:7,target:14+Math.floor((level-33)/6),maxLength:6};
  return {n:8,target:17+Math.floor((level-49)/4),maxLength:7};
}
export function tutorial() {
  return {n:4,pieces:[
    {id:1,cells:[[0,1],[1,1]]},
    {id:2,cells:[[2,2],[2,1],[2,0]]},
    {id:3,cells:[[3,3],[2,3],[1,3]]}
  ]};
}
/** Build in reverse solution order: every newly placed arrow has a clear exit.
 * Favor new arrows that obstruct existing exit rays to produce interdependence. */
export function generate(seed,config) {
  const {n,target,maxLength}=config, r=random(seed);
  let bestBoard=null,bestRank=-Infinity;
  for(let build=0;build<5;build++) {
    const pieces=[], used=new Map();
    while(pieces.length<target) {
      const oldRays=pieces.map(p=>new Set(ray(p,n).map(c=>key(...c))));
      const alreadyBlocked=pieces.map(p=>blocker(p,pieces,n)!==null);
      let best=null, bestScore=-Infinity;
      for(let sample=0;sample<160;sample++) {
        const hx=Math.floor(r()*n),hy=Math.floor(r()*n), d=pick(DIRECTIONS,r);
        const px=hx-d.x,py=hy-d.y;
        if(!inside(px,py,n)||used.has(key(hx,hy))||used.has(key(px,py))) continue;
        const cells=[[hx,hy],[px,py]], local=new Set(cells.map(c=>key(...c)));
        const forbidden=new Set();
        let clear=true;
        for(let x=hx+d.x,y=hy+d.y;inside(x,y,n);x+=d.x,y+=d.y) {
          const k=key(x,y); forbidden.add(k);
          if(used.has(k)){clear=false;break;}
        }
        if(!clear) continue;
        const desired=2+Math.floor(r()*Math.max(1,maxLength-1));
        for(let l=2;l<desired;l++) {
          const [x,y]=cells.at(-1);
          const options=DIRECTIONS.map(t=>[x+t.x,y+t.y]).filter(([a,b])=>inside(a,b,n)&&!used.has(key(a,b))&&!local.has(key(a,b))&&!forbidden.has(key(a,b)));
          if(!options.length) break;
          const next=pick(options,r); cells.push(next); local.add(key(...next));
        }
        const blocks=oldRays.filter(set=>cells.some(c=>set.has(key(...c)))).length;
        const newBlocks=oldRays.filter((set,i)=>!alreadyBlocked[i]&&cells.some(c=>set.has(key(...c)))).length;
        let turns=0;
        for(let i=2;i<cells.length;i++) if(cells[i][0]!==cells[i-2][0]&&cells[i][1]!==cells[i-2][1]) turns++;
        const score=newBlocks*9+blocks*2+turns*0.6+cells.length*0.25+r()*3;
        if(score>bestScore){bestScore=score;best={id:pieces.length+1,cells:cells.reverse()};}
      }
      if(!best) break;
      pieces.push(best);
      for(const [x,y] of best.cells) used.set(key(x,y),best.id);
    }
    const blocked=pieces.filter(p=>blocker(p,pieces,n)!==null).length;
    const rank=pieces.length*12+blocked*4+used.size*.12;
    if(rank>bestRank){bestRank=rank;bestBoard={n,pieces};}
    if(pieces.length===target&&blocked>=Math.ceil(target*.6)) break;
  }
  // Stable labels follow reading order, not the hidden solution.
  bestBoard.pieces.sort((a,b)=>a.cells.at(-1)[1]-b.cells.at(-1)[1]||a.cells.at(-1)[0]-b.cells.at(-1)[0]);
  bestBoard.pieces.forEach((p,i)=>p.id=i+1);
  return bestBoard;
}
export function classic(level) {
  return level===1?tutorial():generate('fuga-classic-v1-'+level,levelConfig(level));
}
export function variant(seed,difficulty) {
  const config=difficulty==='Fácil'?{n:5,target:7,maxLength:4}:difficulty==='Difícil'?{n:8,target:19,maxLength:7}:{n:6,target:11,maxLength:5};
  return generate('fuga-variant-v1-'+seed,config);
}
