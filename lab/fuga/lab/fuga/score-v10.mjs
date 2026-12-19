// Rewards accrue only for arrows currently removed; undo cannot farm points.
export const freshAttempt=()=>({
  chain:0,factors:[],elapsed:0,errors:0,hints:0,undos:0,finished:false,counted:false
});
export const perfect=a=>a.errors===0&&a.hints===0&&a.undos===0;
export function tier(count){
  return count<=7?{name:'Fácil',factor:1}:count<=14?{name:'Normal',factor:1.5}:
    count<=25?{name:'Difícil',factor:2}:count<=42?{name:'Experto',factor:3}:{name:'Extremo',factor:4};
}
const scaled=(value,count)=>Math.round(value*tier(count).factor);
export const bends=p=>p.cells.slice(2).filter((v,i)=>v[0]!==p.cells[i][0]&&v[1]!==p.cells[i][1]).length;
export const arrowValue=(p,count)=>scaled(100+25*bends(p),count);
export const penalty=(action,count)=>scaled(({error:50,hint:75,undo:100})[action],count);
export function speedBonus(attempt,count){
  // A generous six seconds per arrow, with a gradually declining bonus.
  return scaled(Math.round(50*count*Math.max(0,1-attempt.elapsed/(6000*count))),count);
}
export function bonuses(attempt,count){
  return attempt.finished?{
    finish:scaled(300,count),perfect:perfect(attempt)?scaled(500,count):0,speed:speedBonus(attempt,count)
  }:{finish:0,perfect:0,speed:0};
}
export const chainFactor=n=>n>=12?3:n>=8?2:n>=5?1.5:n>=3?1.25:1;
export function credit(a){
  a.chain++;
  a.factors.push(chainFactor(a.chain));
}
export function points(attempt,board,removed){
  const count=board.pieces.length;
  const earned=removed.reduce((sum,id,i)=>sum+Math.round(arrowValue(board.pieces[id-1],count)*(attempt.factors[i]||1)),0);
  const b=bonuses(attempt,count);
  return Math.max(0,earned+b.finish+b.perfect+b.speed-
    attempt.errors*penalty('error',count)-attempt.hints*penalty('hint',count)-attempt.undos*penalty('undo',count));
}
export function difficultyStep(attempt,count){
  if(!attempt.finished)return 0;
  if(perfect(attempt)&&attempt.elapsed<=3000*count)return 5;
  if(attempt.errors+attempt.hints+attempt.undos<=Math.max(1,Math.floor(count/5))&&attempt.elapsed<=8000*count)return 3;
  return 1;
}
export function registerResult(records,totals,key,attempt,board,removed){
  if(attempt.counted||!attempt.finished)return false;
  attempt.counted=true;
  const score=points(attempt,board,removed), previous=records[key];
  const isRecord=!previous||score>previous.score;
  records[key]={score:Math.max(previous?.score??0,score),
    elapsed:Math.min(previous?.elapsed??Infinity,attempt.elapsed)};
  totals.solved++;
  if(perfect(attempt)){totals.perfect++;totals.streak++;}
  else totals.streak=0;
  totals.bestStreak=Math.max(totals.bestStreak,totals.streak);
  return isRecord;
}
export function formatTime(ms){
  const seconds=Math.floor(ms/1000);
  return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}

