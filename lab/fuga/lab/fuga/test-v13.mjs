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

import {compose} from './sound-v13.mjs';
const gestures=[1,5,2,8].map((x,i)=>({x,y:3,size:10,orientation:i,length:10,
  family:'serie',gap:300+i*110}));
const piece=compose(gestures,4);
assert.deepEqual(compose(gestures.slice(0,3),4),piece.slice(0,3));
assert.equal(piece.at(-1).notes.at(-1).midi,piece[0].notes[0].midi);
assert.notDeepEqual(piece[2],compose([gestures[1],gestures[0],...gestures.slice(2)],4)[2]);
assert.notEqual(piece[1].notes[1].at,compose([gestures[0],{...gestures[1],gap:1050}],4)[1].notes[1].at);
assert.deepEqual(piece,compose(JSON.parse(JSON.stringify(gestures)),4));
console.log('Motif, timing, order, return and reconstruction OK');

import {renderTone} from './sound-v13.mjs';
const instruments=new Map();
for(const family of families){
  const strokes=Array.from({length:18},(_,i)=>({
    family,x:i%8,y:4,orientation:i%4,length:12,gap:500,space:.5,size:12
  }));
  const line=compose(strokes,18);
  const answers=i=>line[i].notes.filter(n=>n.role==='answer');
  assert.ok(answers(0).length);
  assert.equal(answers(3).length,0);
  assert.equal(answers(0)[0].at,answers(4)[0].at);
  assert.notEqual(answers(0)[0].midi,answers(4)[0].midi);
  assert.deepEqual(compose(strokes.slice(0,10),18),line.slice(0,10));
  for(const {notes} of line){
    assert.equal(notes[0].at,0);
    for(const n of notes)instruments.set(n.timbre,n);
  }
}
assert.equal(instruments.size,15);
for(const note of instruments.values()){
  const samples=renderTone(note);
  assert.ok(samples.every(v=>Number.isFinite(v)&&Math.abs(v)<=1));
  assert.ok(samples.some(v=>Math.abs(v)>.5));
  assert.deepEqual(renderTone(note),samples);
}
console.log('15 instruments, deterministic audio, rests and inverted responses OK');
