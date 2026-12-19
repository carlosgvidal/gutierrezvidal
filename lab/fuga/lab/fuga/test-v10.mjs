import assert from 'node:assert/strict';
import {names,form} from './forms.mjs';
import {classic,solve,LEVEL_COUNT} from './engine-v9.mjs';
import {freshAttempt,points,credit,chainFactor} from './score-v10.mjs';
import {score} from './sound-v10.mjs';

function check(board){
  const seen=new Set();
  for(const [i,p] of board.pieces.entries()){
    assert.equal(p.id,i+1);
    for(const [x,y] of p.cells){
      assert.ok(x>=0&&x<board.n&&y>=0&&y<board.n);
      const key=x+','+y;
      assert.ok(!seen.has(key),key);
      seen.add(key);
    }
  }
  const route=solve(board);
  assert.equal(route.length,board.pieces.length);
  const a=freshAttempt();
  assert.equal(points(a,board,[]),0);
  for(const id of route)credit(a);
  assert.ok(points(a,board,route)>points({...a,factors:[]},board,route));
}
names.forEach((_,i)=>check(form(i)));
for(let i=1;i<=LEVEL_COUNT;i++)check(classic(i));
assert.deepEqual(Array.from({length:13},(_,i)=>chainFactor(i+1)),[1,1,1.25,1.25,1.5,1.5,1.5,2,2,2,2,3,3]);
for(const k of ['x','y','length','bends','orientation','chain']){
  assert.notDeepEqual(score('move',{[k]:3}),score('move'));
}
assert.ok(score('win').length>score('move').length);
console.log('OK',names.length,'formas y',LEVEL_COUNT,'niveles, series y música');
