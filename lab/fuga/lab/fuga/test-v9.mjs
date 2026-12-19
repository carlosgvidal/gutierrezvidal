import assert from 'node:assert/strict';
import {classic,variant,solve,complexity,LEVEL_COUNT,MAX_PIECES,initialCount} from './engine-v9.mjs';
import {freshAttempt,points,tier,arrowValue,penalty,bonuses,perfect,difficultyStep,registerResult} from './score-v9.mjs';
const board=classic(1), order=solve(board);
assert.equal(LEVEL_COUNT,20);
for(let i=1;i<=LEVEL_COUNT;i++){
 const b=classic(i);
 assert.equal(b.pieces.length,3*i);
 assert.equal(solve(b)?.length,3*i);
 assert.equal(new Set(b.pieces.flatMap(p=>p.cells.map(c=>c.join(',')))).size,b.pieces.reduce((s,p)=>s+p.cells.length,0));
}
for(const n of [7,14,19,25,30,42,55,60]){
 const b=variant('test-'+n,'Normal',n);
 assert.equal(b.pieces.length,n);assert.equal(solve(b)?.length,n);
}
assert.equal(tier(initialCount('Fácil')).factor,1);
assert.equal(tier(initialCount('Normal')).factor,1.5);
assert.equal(tier(initialCount('Difícil')).factor,2);
let a=freshAttempt();
assert.equal(points(a,board,[]),0);
a.elapsed=5000;
assert.equal(points(a,board,[]),0);
assert.equal(points(a,board,[2]),100);
a.errors=1;assert.equal(points(a,board,[2]),50);
a.undos=1;assert.equal(points(a,board,[]),0);
assert.equal(points(a,board,[2]),0);
a=freshAttempt();a.finished=true;
assert.equal(points(a,board,order),1250);
assert.equal(difficultyStep(a,3),5);
a.elapsed=12000;assert.equal(difficultyStep(a,3),3);
a.errors=4;assert.equal(difficultyStep(a,3),1);
assert.equal(bonuses(a,3).perfect,0);
a.elapsed=50000;assert.equal(bonuses(a,3).speed,0);
a=freshAttempt();a.finished=true;
const records={}, totals={solved:0,perfect:0,streak:0,bestStreak:0};
assert.equal(registerResult(records,totals,'classic-1',a,board,order),true);
assert.equal(registerResult(records,totals,'classic-1',a,board,order),false);
assert.equal(totals.solved,1);
assert.equal(records['classic-1'].score,1250);
console.log('All 20 levels, 8 representative adaptive boards, and scoring passed.');
