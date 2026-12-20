import {layout} from './composition.mjs';import {choices,arcPath} from './remix.mjs';
import {direction} from './engine-v9.mjs';
import assert from 'node:assert/strict';
function check(count,seed){
  const b=layout(count,seed),seen=new Set(),done=[];
  assert.ok(b.family,seed);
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
  const longest=check(i*3,'level'+i);
  assert.ok(longest>=10);
}
for(let n=3;n<=60;n++)for(let j=0;j<12;j++)check(n,'free-'+n+'-'+j);
import {families,profile,familyOf} from './composition.mjs';
import {score} from './sound-v13.mjs';
for(let level=1;level<=20;level++){
  const modes=new Set(Array.from({length:6},(_,i)=>familyOf('classic-'+level+'-mix-'+(i+1))));
  assert.equal(modes.size,6);
}
const motifs=new Set();
for(const family of families){
  const line=score('move',{family,length:15,chain:4});
  const arc=score('move',{family,length:15,curve:true});
  assert.ok(arc[0].decay>line[0].decay);
  assert.ok(line.length>score('move',{family,length:2}).length);
  assert.ok(line.every(n=>n.at>=0&&n.midi>0&&n.decay>0));
  motifs.add(JSON.stringify(line));
}
assert.equal(motifs.size,6);
const b=layout(18,'level6');
const shape=b=>b.pieces.map(p=>p.cells);
const before=shape(b);
profile('different-key',b);
assert.deepEqual(shape(layout(18,'level6')),before);
console.log('20 levels, 696 variants, six families and musical phrases OK');
