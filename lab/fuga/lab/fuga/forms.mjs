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
// Alternative paths for complete coverage. The original designs remain
// available when resuming a saved game with their original piece IDs.
const extensions={
  0:{
    1:[[1,1],[0,1],[0,0],[11,0]],
    2:[[10,11],[12,11],[12,0]],
    3:[[1,9],[1,12],[12,12]],
    4:[[0,12],[0,2],[1,2],[1,8]],
    5:[[8,1],[2,1],[2,2],[9,2],[9,1],[11,1]],
    6:[[11,4],[11,2],[10,2],[10,9],[9,9],[9,5]],
    7:[[3,8],[3,10],[11,10],[11,5]],
    8:[[3,7],[3,4],[2,4],[2,11],[9,11]],
    9:[[5,5],[7,5],[7,4],[4,4],[4,5]],
    10:[[6,7],[8,7],[8,4],[9,4],[9,3],[2,3]],
    11:[[5,7],[5,8],[8,8],[8,9],[6,9]],
    12:[[5,9],[4,9],[4,6],[7,6]]
  },
  1:{
    1:[[1,6],[0,6],[0,5],[1,5],[1,4],[2,4],[2,3],[3,3],[3,2],[4,2],[4,1],[5,1],[5,0]],
    2:[[3,6],[2,6],[2,5],[3,5],[3,4],[4,4],[4,3],[5,3],[5,2]],
    3:[[6,7],[6,6],[4,6],[4,5],[5,5],[5,4]],
    4:[[6,1],[6,0],[7,0],[7,1],[8,1],[8,2],[9,2],[9,3],[10,3],[10,4],[11,4],[11,5],[12,5]],
    5:[[6,3],[6,2],[7,2],[7,3],[8,3],[8,4],[9,4],[9,5],[10,5]],
    6:[[6,5],[6,4],[7,4],[7,5],[8,5]],
    7:[[11,6],[12,6],[12,7],[11,7],[11,8],[10,8],[10,9],[9,9],[9,10],[8,10],[8,11],[7,11],[7,12]],
    8:[[9,6],[10,6],[10,7],[9,7],[9,8],[8,8],[8,9],[7,9],[7,10]],
    9:[[7,6],[8,6],[8,7],[7,7],[7,8]],
    10:[[6,11],[6,12],[5,12],[5,11],[4,11],[4,10],[3,10],[3,9],[2,9],[2,8],[1,8],[1,7],[0,7]],
    12:[[6,9],[6,8],[5,8],[5,7],[4,7]]
  },
  2:{
    1:[[6,0],[0,0],[0,6]],
    2:[[2,5],[2,6],[1,6],[1,1],[6,1],[6,6]],
    3:[[3,2],[2,2],[2,3],[4,3],[4,2],[5,2],[5,3]],
    4:[[3,6],[3,4],[2,4]],
    5:[[7,6],[9,6],[9,5],[7,5],[7,0]],
    7:[[9,1],[10,1],[10,0],[8,0],[8,4],[9,4],[9,2],[10,2],[10,3]],
    9:[[5,5],[5,4],[4,4],[4,6],[5,6],[5,7],[0,7],[0,11]],
    10:[[2,9],[5,9],[5,12],[0,12]],
    11:[[6,7],[6,8],[1,8],[1,11],[4,11]],
    12:[[4,10],[2,10]],
    13:[[6,9],[6,12],[7,12],[7,7],[10,7],[10,6],[12,6]],
    15:[[9,9],[10,9],[10,8],[8,8],[8,12]],
    17:[[10,11],[10,10],[9,10],[9,12],[10,12]]
  },
  4:{
    10:[[4,4],[8,4]]
  },
};
function packed(index,paths){
  if(names[index]==='Órbitas'){
    const arcs=[];
    for(let a=0;a<4;a++){
      const b=9-a;
      arcs.push([[a,a],[b,a],[b,b]],[[b-1,b],[a,b],[a,a+1]]);
    }
    arcs.push([[4,4],[5,4],[5,5],[4,5]]);
    return arcs;
  }
  const full=paths.map((path,i)=>extensions[index]?.[i+1]||path);
  if(names[index]==='Rombo')full.push(...orbit(13,[
    [[0,0],[0,4]],[[1,0],[4,0]],[[1,1],[3,1]],[[1,3],[1,2],[2,2]]
  ]));
  return full;
}
export function form(index,full=false){
  const [,n,paths]=designs[index];
  const pieces=(full?packed(index,paths):paths).map((path,i)=>({id:i+1,cells:expand(path)}));
  if(full&&['Órbitas','Espiral'].includes(names[index]))for(const p of pieces)p.radius=60;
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
