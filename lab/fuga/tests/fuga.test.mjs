import assert from 'node:assert/strict';
import {classic,variant,blocker,solve,direction,ray,complexity,LEVEL_COUNT} from '../lab/fuga/engine.mjs';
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
  assert.equal(order?.length,board.pieces.length);
  // Any valid removal leaves a solvable board (dependencies only disappear).
  let pieces=board.pieces.slice();
  for(const id of order) {
    const p=pieces.find(p=>p.id===id);
    assert.equal(blocker(p,pieces,board.n),null);
    pieces=pieces.filter(p=>p.id!==id);
  }
}
const start=classic(1);
assert.equal(blocker(start.pieces[0],start.pieces,start.n),2);
assert.equal(blocker(start.pieces[0],start.pieces.filter(p=>p.id!==2),start.n),null);
const signatures=new Set(), bands=[];
for(let i=1;i<=LEVEL_COUNT;i++) {
  const b=classic(i); validate(b);
  assert.equal(b.pieces.length,i+2);
  assert.ok(b.n<=14);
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

console.log('FUGA: 60 niveles y 93 variantes verificados; incremento exacto, dificultad creciente, sin cruces ni callejones sin solución.');

