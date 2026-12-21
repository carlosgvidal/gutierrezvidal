import {layout} from './composition.mjs';import {choices,arcPath} from './remix.mjs';
import {direction,ray,orientation} from './engine-v9.mjs';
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
  assert.equal(seen.size,b.n*b.n,seed);
  while(done.length<count){
    const p=choices(b,done)[0];
    assert.ok(p,seed);
    done.push(p.id);
  }
  return Math.max(...b.pieces.map(p=>p.cells.length));
}
for(let i=1;i<=30;i++){
  const longest=check(i*3,'level'+i);
  assert.ok(longest>=10);
}
for(let n=3;n<=60;n++)for(let j=0;j<12;j++)check(n,'free-'+n+'-'+j);
for(const count of [61,63,65,72,90,120,150])check(count,'free-Normal-'+count);
import {families,profile,familyOf} from './composition.mjs';
import {score} from './sound-v13.mjs';
for(let level=1;level<=30;level++){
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
console.log('30 levels, 696 variants, six families and musical phrases OK');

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

import {touchTarget} from './touch.mjs';
const parallel=[{id:1,cells:[[1,1],[3,1]]},{id:2,cells:[[1,2],[3,2]]}];
const quarter={id:3,cells:[[4,3],[4,4]],curve:{x:3,y:4,r:1,angle:0,sign:1,sweep:Math.PI/2}};
for(const width of [308,348,378,418]){
  const step=width/21;
  const hit=(pieces,x,y)=>touchTarget(pieces,21,{width,left:6,top:81},6+(x+.5)*step,81+(y+.5)*step);
  assert.equal(hit(parallel,2,1.5),null);
  assert.equal(hit(parallel,2,1.2),1);
  assert.equal(hit(parallel,2,1.8),2);
  assert.equal(hit(parallel,2,1-12/step),1);
  assert.equal(hit(parallel,3.33,2),2);
  assert.equal(hit(parallel,7,5),null);
  assert.equal(hit([quarter],3+Math.SQRT1_2,4-Math.SQRT1_2),3);
  assert.equal(hit([quarter],2,4),null);
}
const fast=Array.from({length:24},(_,i)=>({...gestures[i%4],gap:250,space:.4}));
const short=compose(fast,24);
assert.ok(short[12].notes.some(n=>n.role==='return'));
assert.ok(short.slice(0,-1).every(p=>p.notes.some(n=>n.role==='continuity'&&n.decay>=3)&&p.notes[0].decay>.42));
const endings=new Set(families.map(family=>{
  const last=score('win',{family,first:{midi:56}});
  return last.at(-1).midi;
}));
assert.equal(endings.size,3);
console.log('Narrow touch targets, ties, arcs, fast voices, motif and cadences OK');

for(const family of families){
  const path=Array.from({length:18},(_,i)=>({
    family,x:i%8,y:4,orientation:i%4,length:12,gap:500,space:.5,size:12
  }));
  const line=compose(path,18);
  const voice=i=>line[i].notes.find(n=>n.role==='answer');
  assert.notEqual(voice(4).timbre,voice(0).timbre);
  assert.equal(voice(4).pan,-line[0].notes[0].pan);
  assert.ok(line.flatMap(p=>p.notes).every(n=>Math.abs(n.pan)<=.32));
  for(const length of [3,6,9,18]){
    const take=compose(path.slice(0,length),length);
    const echo=take.at(-1).notes.filter(n=>n.role==='return');
    const subject=take.slice(0,Math.min(length-1,3)).reverse();
    assert.deepEqual(echo.map(n=>n.midi),subject.map(p=>p.notes[0].midi));
    assert.ok(echo.every((n,i)=>!i||n.at>echo[i-1].at));
  }
}
console.log('Instrument exchanges, stereo placement and reversed endings OK');


import {form,names} from './forms.mjs';
import {releaseGraph,releases} from './weave.mjs';
function verify(board){
  const graph=releaseGraph(board),cells=new Map();
  for(const p of board.pieces){
    for(const [i,c] of p.cells.entries()){
      if(i){
        const dx=Math.abs(c[0]-p.cells[i-1][0]),dy=Math.abs(c[1]-p.cells[i-1][1]);
        assert.equal(Math.max(dx,dy),1);
        assert.equal(dx+dy,p.diagonal?2:1);
      }
      assert.ok(c.every(k=>k>=0&&k<board.n));
      assert.ok(!cells.has(String(c)));
      cells.set(String(c),p.id);
    }
  }
  assert.equal(cells.size,board.n**2);
  const blockers=board.pieces.map(p=>new Set(ray(p,board.n).map(c=>cells.get(String(c)))));
  for(const reverse of [false,true]){
    const done=[],unlocked=[];
    const legal=()=>board.pieces.filter(p=>!done.includes(p.id)&&[...blockers[p.id-1]].every(id=>done.includes(id)));
    let free=legal();
    while(done.length<board.pieces.length){
      assert.ok(free.length);
      const prior=free;
      done.push(free.at(reverse?-1:0).id);
      free=legal();
      unlocked.push(free.filter(p=>!prior.includes(p)).map(p=>p.id));
    }
    assert.deepEqual(releases(graph,done),unlocked);
    const gestures=board.pieces.map(p=>({...profile('test',board),id:p.id,size:board.n,
      x:p.cells.at(-1)[0],y:p.cells.at(-1)[1],turns:[1,-1],length:p.cells.length,orientation:orientation(p)}));
    const path=done.map((id,i)=>({...gestures[id-1],gap:i===2?9500:350,opened:unlocked[i].map(n=>gestures[n-1])}));
    const music=compose(path,path.length);
    assert.equal(music[2].gap,9500);
    assert.deepEqual(compose(path.slice(0,3),path.length),music.slice(0,3));
    for(const {notes} of music){
      assert.equal(notes[0].at,0);
      for(const n of notes)assert.ok(Number.isFinite(n.midi+n.amp+n.at+n.decay+n.pan)&&n.amp>0);
    }
  }
}
for(const i of names.keys())verify(form(i,true));
for(let i=1;i<=30;i++)verify(layout(i*3,'level'+i));
for(const n of [120,180,300])verify(layout(n,'level'+n/3));
const subject={...gestures[0],id:1,turns:[1,-1],gap:650};
const responses=[0,1,2,3].map(count=>compose([{...subject,opened:gestures.slice(1,1+count)}],10)[0]);
assert.equal(responses[1].notes.filter(n=>n.role==='answer').length,1);
assert.equal(responses[3].notes.filter(n=>n.role==='answer').length,3);
assert.notEqual(responses[0].notes[0].timbre,responses[3].notes[0].timbre);
console.log('Full coverage, independent solutions, release graph, 9.5 s pause and branching harmony OK');

// Compare undirected segments after half a turn, ignoring arrowhead direction.
function halfTurnOverlap({n,pieces}){
  const edges=new Set();
  const key=(a,b)=>Math.min(a,b)+','+Math.max(a,b);
  for(const {cells} of pieces){
    const ids=cells.map(([x,y])=>x+n*y);
    for(let i=1;i<ids.length;i++)edges.add(key(ids[i-1],ids[i]));
  }
  let matches=0;
  for(const edge of edges){
    const [a,b]=edge.split(',').map(Number);
    if(edges.has(key(n*n-1-a,n*n-1-b)))matches++;
  }
  return matches/edges.size;
}
for(const start of [1,11,21]){
  let oldSum=0,newSum=0;
  for(let level=start;level<start+10;level++){
    oldSum+=halfTurnOverlap(layout(level*3,'level'+level,22));
    newSum+=halfTurnOverlap(layout(level*3,'level'+level));
  }
  assert.ok(newSum/10<oldSum/10-.15,'Asymmetry from level '+start);
}

// Check real sound, not just the duration field on the score.
for(const family of families){
  const take=compose(gestures.map(g=>({...g,family,opened:[],gap:200})),4);
  for(const {notes} of take.slice(0,-1))assert.equal(notes.filter(n=>n.role==='continuity').length,1);
  const samples=renderTone(take[0].notes.find(n=>n.role==='continuity'));
  // A long buffer can still be nearly silent between quick moves.
  const power=(a,b)=>samples.slice(a,b).reduce((s,x)=>s+x*x,0)/(b-a);
  assert.ok(power(1200,3600)>power(24000,26400)*.15,family+" weak sustain at 50–150 ms");
  const window=samples.slice(48000,54000);
  assert.ok(window.length===6000&&window.reduce((s,x)=>s+x*x,0)/window.length>.001);
  assert.ok(samples.length<=24000*4);
}
let arcs=0,diagonals=0,stairs=0,longLines=0,starts=0;
for(let level=2;level<=30;level++){
  const board=layout(3*level,'level'+level);
  starts+=choices(board,[]).length;
  const pieces=board.pieces;
  if(pieces.some(p=>p.curve))arcs++;
  if(pieces.some(p=>p.diagonal))diagonals++;
  if(pieces.some(p=>p.cells.length>=20))longLines++;
  if(pieces.some(p=>!p.curve&&!p.diagonal&&p.cells.some((_,i,c)=>i>=5&&
    c.slice(i-5,i+1).every(([x,y],j,s)=>j<2||x!==s[j-2][0]&&y!==s[j-2][1]))))stairs++;
}
assert.ok(arcs>=8&&diagonals>=8&&stairs>=8&&longLines>=14);
assert.ok(starts/29<3.3);
console.log('Sustain, arcs, diagonals, zigzags, long paths and opening difficulty OK');

// Regression: free round 49 had 404 vertical steps out of 450.
// Include other seeds and all difficulties to catch a rotation of that bias.
for(let i=0;i<60;i++){
  const seed='free-'+['Normal','Fácil','Difícil'][i%3]+'-'+(49+i);
  const board=layout(79,seed);
  let horizontal=0,vertical=0;
  for(const {cells} of board.pieces)for(let j=1;j<cells.length;j++){
    if(cells[j][0]===cells[j-1][0])vertical++;
    if(cells[j][1]===cells[j-1][1])horizontal++;
  }
  assert.ok(Math.max(horizontal,vertical)<=.7*(board.n**2-board.pieces.length),seed);
  if(i===0)verify(board);
}
console.log('Free mode: 60 boards with 79 arrows, including round 49 OK');
