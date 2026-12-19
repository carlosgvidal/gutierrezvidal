import assert from 'node:assert/strict';
import {classic,variant,blocker,solve,direction,ray,complexity,LEVEL_COUNT,available,activePieces,traces,obstruction,canDefer,levelConfig,inRoom,isClosed} from '../lab/fuga/engine.mjs';
import {score} from '../lab/fuga/sound.mjs';
function validate(board) {
  const seen=new Set();
  assert.ok(board.pieces.length>=3);
  for(const p of board.pieces) {
    assert.ok(p.cells.length>=2);
    assert.ok(direction(p));
    for(const [i,c] of p.cells.entries()) {
      assert.ok(c.every(v=>Number.isInteger(v)&&v>=0&&v<board.n));
      assert.ok(!seen.has(c.join(',')));
      seen.add(c.join(','));
      if(i) assert.equal(Math.abs(c[0]-p.cells[i-1][0])+Math.abs(c[1]-p.cells[i-1][1]),1);
      assert.ok(!ray(p,board.n).some(k=>k.join(',')===c.join(',')));
    }
  }
  assert.equal(new Set(board.pieces.map(p=>p.id)).size,board.pieces.length);
  const order=solve(board);
  assert.equal(order?.filter(id=>id!==null).length,board.pieces.length);
  const history=[];
  for(const id of order) {
    if(id===null)assert.ok(canDefer(board,history));
    else{
      const p=activePieces(board,history).find(p=>p.id===id);
      assert.ok(p);
      assert.equal(obstruction(board,p,activePieces(board,history),traces(board,history)),null);
    }
    history.push(id);
  }
  assert.equal(activePieces(board,history).length,0);
  for(const room of board.rooms||[]){
    assert.ok(room.x>=0&&room.y>=0&&room.x+room.w<=board.n&&room.y+room.h<=board.n);
    assert.ok(isClosed(room,board.pieces));
    assert.ok(board.pieces.some(p=>!inRoom(p.cells.at(-1),room)&&ray(p,board.n).some(c=>inRoom(c,room))));
  }
  // An alternate, reverse-ranked player still has a continuation at every
  // stage; traces may require an explicit pause but rooms never deadlock.
  const alternative=[];
  while(activePieces(board,alternative).length){
    const p=available(board,alternative).at(-1);
    if(p)alternative.push(p.id);
    else {assert.ok(canDefer(board,alternative));alternative.push(null);}
  }
}
const start=classic(1);
assert.equal(blocker(start.pieces[0],start.pieces,start.n),2);
assert.equal(blocker(start.pieces[0],start.pieces.filter(p=>p.id!==2),start.n),null);
const traced=classic(3),history=[2];
assert.equal(obstruction(traced,traced.pieces.find(p=>p.id===1),activePieces(traced,history),traces(traced,history))?.kind,'trace');
assert.ok(available(traced,history).some(p=>p.id===3));
assert.equal(obstruction(traced,traced.pieces.find(p=>p.id===1),activePieces(traced,[2,3]),traces(traced,[2,3])),null);
const forced=[3,4,2];
assert.ok(canDefer(traced,forced));
assert.ok(available(traced,[...forced,null]).length);
const region={n:5,traceDepth:0,rooms:[{x:2,y:0,w:2,h:2}],pieces:[
  {id:1,cells:[[0,1],[1,1]]},{id:2,cells:[[3,0],[2,0]]},{id:3,cells:[[4,4],[3,4]]}
]};
assert.equal(blocker(region.pieces[0],region.pieces,region.n),null);
assert.equal(obstruction(region,region.pieces[0],region.pieces,[])?.kind,'room');
assert.equal(obstruction(region,region.pieces[0],activePieces(region,[2]),[]),null);
for(const event of ['move','blocked','undo','defer','room','win','preview']){
  const notes=score(event,{turn:42,level:60,orientation:3,bends:3});
  assert.ok(notes.length>=2);
  assert.ok(notes.every(n=>n.amp>0&&n.amp<=.35&&n.at>=0&&n.midi>=36&&n.midi<=90&&n.decay>0));
  assert.deepEqual(notes,score(event,{turn:42,level:60,orientation:3,bends:3}));
}
const signatures=new Set(), bands=[];
for(let i=1;i<=LEVEL_COUNT;i++) {
  const b=classic(i); validate(b);
  assert.equal(b.pieces.length,i+2);
  assert.ok(b.n<=14);
  assert.equal(b.traceDepth,levelConfig(i).traceDepth);
  assert.equal(b.rooms?.length,levelConfig(i).roomCount);
  const c=complexity(b);
  (bands[Math.floor((i-1)/10)]??=[]).push(c);
  assert.deepEqual(b,classic(i));
  const signature=JSON.stringify(b);
  assert.ok(!signatures.has(signature));
  signatures.add(signature);
}
for(const difficulty of ['Fácil','Normal','Difícil']){
  const base={Fácil:7,Normal:14,Difícil:25}[difficulty];
  for(let i=0;i<30;i++){
    const b=variant('seed-'+i,difficulty,i+1);
    assert.equal(b.pieces.length,Math.min(62,base+i));
    validate(b);
  }
  const capped=variant('max',difficulty,100);
  assert.equal(capped.pieces.length,62);
  validate(capped);
}
const averages=bands.map(b=>b.reduce((total,c)=>total+c.depth,0)/b.length);
for(let i=1;i<averages.length;i++)assert.ok(averages[i]>averages[i-1], 'La profundidad media debe crecer por cada decena de niveles');

console.log('FUGA: 60 niveles y 93 variantes verificados: incremento exacto, huellas, recintos, dos secuencias de resolución y motivos originales válidos.');

