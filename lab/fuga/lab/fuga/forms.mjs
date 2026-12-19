// Paths are drawn in grid coordinates. Each numbered turn belongs to one
// arrow only. Orientation is chosen once per composition, before play.
import {obstruction} from './engine-v9.mjs';
function rotate(n,path){
  return path.map(([x,y])=>[n-1-y,x]);
}
function orbit(n,paths){
  const all=[];
  for(let i=0;i<4;i++){
    all.push(...paths);
    paths=paths.map(path=>rotate(n,path));
  }
  return all;
}
function rings(n){
  const paths=[];
  for(let i=0;i<n/2-2;i++){
    const mid=n/2;
    paths.push([[mid-1,i],[i,i]],[[i,i+1],[i,mid-1]]);
  }
  return orbit(n,paths);
}
function spiral(n){
  const paths=[];
  for(let i=0;i<n/2-1;i+=2){
    const j=n-1-i;
    paths.push([[i,i],[j-1,i]],[[j,i],[j,j-1]],[[j,j],[i+1,j]],[[i,j],[i,i+2],[i+1,i+2]]);
  }
  return paths;
}
const designs=[
  ['Molino',9,orbit(9,[
    [[0,3],[0,0]],[[1,0],[3,0]],[[4,0],[4,3]],[[1,3],[1,1]],[[2,1],[3,1]],[[3,2],[3,3]],[[2,2],[2,3]]
  ])],
  ['Espiral',13,spiral(13)],
  ['Órbitas',10,rings(10)],
  ['Fuga',13,[
    [[0,5],[0,0],[5,0]],[[1,5],[1,1],[5,1]],[[2,3],[4,3]],[[2,4],[3,4]],
    [[7,0],[7,5],[9,5]],[[12,0],[12,5],[10,5]],[[8,0],[8,4],[9,4]],[[11,0],[11,4],[10,4]],
    [[5,7],[0,7],[0,11]],[[0,12],[5,12],[5,9],[3,9]],[[5,8],[1,8],[1,11],[4,11]],[[3,10],[4,10]],
    [[7,12],[7,7],[10,7]],[[11,7],[12,7],[12,12]],[[8,12],[8,8],[10,8]],[[11,8],[11,12]],[[9,10],[10,10]]
  ]],
  ['Rombo',13,orbit(13,[
    [[0,6],[0,5],[1,5],[1,4],[2,4],[2,3],[3,3],[3,2],[4,2],[4,1],[5,1],[5,0]],
    [[2,6],[2,5],[3,5],[3,4],[4,4],[4,3],[5,3],[5,2]],
    [[4,6],[4,5],[5,5],[5,4]]
  ])],
  ['Laberinto',14,orbit(14,[
    [[0,6],[0,1]],[[0,0],[6,0]],[[1,6],[1,1]],[[2,1],[4,1]],[[5,1],[5,2]],[[2,6],[2,2]],[[3,2],[4,2]],
    [[6,1],[6,3],[3,3],[3,5]],[[4,4],[6,4]],[[6,5],[6,6]],[[4,5],[5,5]],[[5,6],[3,6]]
  ])]
];
function expand(path){
  const cells=[path[0]];
  for(const [x,y] of path.slice(1)){
    let [a,b]=cells.at(-1);
    if(a!==x&&b!==y)throw Error('Diagonal');
    while(x!==a||y!==b){
      a+=Math.sign(x-a);b+=Math.sign(y-b);cells.push([a,b]);
    }
  }
  return cells;
}
designs.sort((a,b)=>a[2].length-b[2].length);
export const names=designs.map(([name])=>name);
export function form(index){
  const [,n,paths]=designs[index];
  const pieces=paths.map((path,i)=>({id:i+1,cells:expand(path)}));
  // Peel from the outside. Prefer an end whose exit was previously blocked.
  const board={n,pieces},left=pieces.slice();
  while(left.length){
    let best=null;
    for(const p of left){
      for(const cells of [p.cells,p.cells.slice().reverse()]){
        const candidate={id:p.id,cells};
        if(obstruction(board,candidate,left))continue;
        const rank=obstruction(board,candidate,pieces)?1:0;
        if(!best||rank>best.rank)best={p,cells,rank};
      }
    }
    if(!best)throw Error('Closed path: '+names[index]+' '+left.map(p=>p.id));
    best.p.cells=best.cells;left.splice(left.indexOf(best.p),1);
  }
  return board;
}
