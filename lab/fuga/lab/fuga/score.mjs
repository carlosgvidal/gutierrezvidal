// Local, per-attempt scoring. The clock measures visible playing time.
export const freshAttempt=(eligible=true)=>({
  elapsed:0,errors:0,hints:0,undos:0,finished:false,counted:false,eligible
});
export const timeRate=count=>Math.max(0.5,Math.min(5,30/Math.max(1,count)));
export function points(attempt,count){
  const penalty=Math.floor(Math.floor(attempt.elapsed/1000)*timeRate(count));
  return Math.max(0,10000-penalty-150*attempt.errors-100*(attempt.hints+attempt.undos))
    +(attempt.finished?500+(perfect(attempt)?1000:0):0);
}
export const perfect=a=>a.errors===0&&a.hints===0&&a.undos===0;
export function registerResult(records,totals,key,attempt,count){
  if(!attempt.eligible||attempt.counted||!attempt.finished)return false;
  attempt.counted=true;
  const score=points(attempt,count);
  const previous=records[key];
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
