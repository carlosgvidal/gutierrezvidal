import {layout,arcPath,choices} from './remix.mjs';
import {direction} from './engine-v9.mjs';
import assert from 'node:assert/strict';
function check(count,seed,circle){
  const b=layout(count,seed,circle),seen=new Set(),done=[];
  assert.equal(b.pieces.length,count);
  for(const p of b.pieces){
    assert.ok(direction(p));
    for(const cell of p.cells){
      assert.ok(cell.every(v=>v>=0&&v<b.n));
      assert.ok(!seen.has(String(cell)),seed+' '+cell);
      seen.add(String(cell));
    }
    if(p.curve){
      const {angle,sign}=p.curve,d=direction(p);
      assert.ok(Math.abs(Math.cos(angle)*sign-d.y)<1e-6&&Math.abs(Math.sin(angle)*sign+d.x)<1e-6);
      assert.ok(arcPath(p).length>64);
    }
  }
  while(done.length<count){
    const p=choices(b,done)[0];
    assert.ok(p,seed);
    done.push(p.id);
  }
  return Math.max(...b.pieces.map(p=>p.cells.length));
}
for(let i=1;i<=20;i++){
  const longest=check(i*3,'level'+i,i%2===0||i===1);
  assert.ok(longest>=10);
}
for(let n=3;n<=60;n++)for(let j=0;j<12;j++)check(n,'free-'+n+'-'+j,j%2===0);
const shape=b=>b.pieces.map(p=>p.cells);
for(let i=2;i<=20;i++){
  const b=layout(i*3,'level'+i,i%2===0);
  const middle=choices(b,[]).filter(p=>p.cells.at(-1).every(x=>Math.min(x,b.n-1-x)>=Math.floor(b.n/4)));
  assert.ok(middle.length,'No interior opening in '+i);
  const centers=b.pieces.filter(p=>p.curve).map(p=>[p.curve.x,p.curve.y].join());
  assert.equal(new Set(centers).size,centers.length);
  const remix=()=>layout(i*3,'classic-'+i+'-mix-1',i%2===0);
  const second=remix();
  assert.deepEqual(shape(second),shape(remix()));
  assert.notDeepEqual(shape(b),shape(second));
}
const six=layout(18,'level6');
const start=choices(six,[]);
assert.ok(start.some(p=>choices(six,[p.id]).filter(q=>!start.includes(q)).length>=3));
console.log('20 levels, 696 variants, openings, persistence and unique arc centers passed');
