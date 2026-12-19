import {classic,variant,direction,obstruction,activePieces,available,DIRECTIONS,LEVEL_COUNT,MAX_PIECES,initialCount} from './engine-v9.mjs';
import {createSound} from './sound.mjs?v=3';
import {freshAttempt,points,tier,penalty,bonuses,difficultyStep,registerResult,formatTime} from './score-v9.mjs';
const $=id=>document.getElementById(id);
const root=$('fuga'), cells=$('cells'), art=$('art'), status=$('status'), list=$('piece-list');
const KEY='gv-fuga-v9';
const LEGACY_KEY='gv-fuga-v3';
const audio=createSound();
const menu=$('options');
const defaults={mode:'classic',level:1,difficulty:'Normal',freeSeed:1,freeRound:1,freeCount:null,sound:true,volume:90,dark:false,large:false,still:false,plays:{},completed:[]};
function readState(key){
  try {const s=JSON.parse(localStorage.getItem(key)||'null');return s&&typeof s==='object'?s:null;}
  catch {return null;}
}
const legacy=readState(LEGACY_KEY);
function load(){
  const saved=readState(KEY);
  if(saved)return {...defaults,...saved};
  // Version 9 changes the level geometry and score scale. Keep the old
  // storage intact and carry over settings/selection, not incompatible IDs.
  const previous=legacy||readState('gv-fuga-v2')||readState('gv-fuga-v1');
  if(!previous)return {...defaults};
  const settings={};
  for(const key of ['mode','level','difficulty','freeSeed','freeRound','sound','volume','dark','large','still'])
    if(previous[key]!==undefined)settings[key]=previous[key];
  if(Number.isInteger(settings.level))settings.level=Math.max(1,Math.min(LEVEL_COUNT,settings.level));
  if(Number.isInteger(settings.freeRound))
    settings.freeCount=Math.min(MAX_PIECES,initialCount(settings.difficulty)+Math.max(0,settings.freeRound-1));
  return {...defaults,...settings};
}
let state=load();
if(!['classic','daily','free'].includes(state.mode))state.mode='classic';
if(!Number.isInteger(state.level)||state.level<1||state.level>LEVEL_COUNT)state.level=1;
if(!['Fácil','Normal','Difícil'].includes(state.difficulty))state.difficulty='Normal';
if(!Number.isInteger(state.freeSeed)||state.freeSeed<1)state.freeSeed=1;
if(!Number.isInteger(state.freeRound)||state.freeRound<1)state.freeRound=1;
if(!Number.isInteger(state.freeCount)||state.freeCount<3)state.freeCount=initialCount(state.difficulty);
state.freeCount=Math.min(MAX_PIECES,state.freeCount);
if(!Number.isFinite(state.volume))state.volume=90;
state.volume=Math.max(0,Math.min(100,state.volume));
state.sound=state.sound!==false;
if(!state.plays||typeof state.plays!=='object')state.plays={};
if(!Array.isArray(state.completed))state.completed=[];
// Version 9 score records and attempts are independent from earlier versions.
for(const key of ['attempts','records'])if(!state[key]||typeof state[key]!=='object'||Array.isArray(state[key]))state[key]={};
if(!state.totals||typeof state.totals!=='object')state.totals={};
for(const key of ['solved','perfect','streak','bestStreak'])if(!Number.isFinite(state.totals[key])||state.totals[key]<0)state.totals[key]=0;
let attempt, recordKey, recordLabel, clockStart=null, newRecord=false;
const number=n=>n.toLocaleString('es-MX');
const scoreNow=()=>points(attempt,board,removed);
const multiplier=count=>'×'+tier(count).factor.toLocaleString('es-MX');
let feedbackTimer;
function flashScore(message,delta){
  say(message);
  if(delta!==0){
    const score=$('score');
    score.classList.remove('score-gain','score-loss');
    // Reflow allows repeated identical gains to animate on consecutive moves.
    void score.offsetWidth;
    score.classList.add(delta>0?'score-gain':'score-loss');
  }
  clearTimeout(feedbackTimer);
  const key=playKey;
  feedbackTimer=setTimeout(()=>{if(playKey===key&&status.textContent===message&&!attempt.finished)say('Retira las flechas con salida libre.');},1600);
}
function recordName(key){
  if(key.startsWith('classic-'))return 'Nivel '+key.slice(8);
  if(key.startsWith('daily-'))return 'Diario · '+key.slice(6)+' flechas';
  if(key.startsWith('free-'))return key.slice(5).replace(/-(\d+)$/,' · $1 flechas');
  return key;
}
function showLegacyRecords(){
  const records=Object.entries(legacy?.records||{}).filter(([,r])=>r&&Number.isFinite(r.score));
  const total=legacy?.totals?.solved||0;
  $('legacy-records').hidden=!records.length&&!total;
  if($('legacy-records').hidden)return;
  $('legacy-totals').textContent=number(total)+' partidas resueltas · '+number(legacy?.totals?.perfect||0)+' perfectas';
  const rows=[];
  for(const [key,r] of records){
    const dt=document.createElement('dt');dt.textContent=recordName(key);
    const dd=document.createElement('dd');dd.textContent=number(r.score)+(Number.isFinite(r.elapsed)?' · '+formatTime(r.elapsed):'');
    rows.push(dt,dd);
  }
  $('legacy-list').replaceChildren(...rows);
}
function syncClock(){
  const now=performance.now();
  if(clockStart!==null&&attempt)attempt.elapsed+=Math.max(0,now-clockStart);
  clockStart=null;
}
function resumeClock(){
  if(attempt&&!attempt.finished&&!document.hidden&&!exiting&&clockStart===null)clockStart=performance.now();
}
function checkpoint(){
  if(!attempt)return;
  syncClock();resumeClock();save();
}
function renderScore(){
  if(!attempt)return;
  const record=state.records[recordKey];
  $('score').textContent=number(scoreNow());
  const count=board.pieces.length;
  $('score-factor').textContent=multiplier(count);
  $('timer').textContent=formatTime(attempt.elapsed);
  $('errors').textContent=number(attempt.errors);
  $('record').textContent=record?number(record.score):'—';
  $('record-group').textContent=recordLabel;
  $('record-best').textContent=record?number(record.score):'—';
  $('record-time').textContent=record?formatTime(record.elapsed):'—';
  for(const [id,key] of [['solved','solved'],['perfect','perfect'],['streak','streak'],['best-streak','bestStreak']])
    $('record-'+id).textContent=number(state.totals[key]);
  if(attempt.finished){
    $('final-score').textContent=number(scoreNow());
    $('result-detail').textContent=formatTime(attempt.elapsed)+' · '+attempt.errors+' '+(attempt.errors===1?'error':'errores')+' · '+(board.pieces.length+attempt.errors+attempt.undos*2)+' movimientos';
    const b=bonuses(attempt,count);
    $('result-bonus').textContent='+'+number(b.finish)+' resolución'+(b.perfect?' · +'+number(b.perfect)+' perfecta':'')+(b.speed?' · +'+number(b.speed)+' velocidad':'');
    const step=state.mode==='free'?Math.min(MAX_PIECES-count,difficultyStep(attempt,count)):0;
    $('result-next').textContent=state.mode==='free'?(step>0?'Siguiente tablero: '+(count+step)+' flechas (+'+step+').':'Siguiente tablero: '+MAX_PIECES+' flechas.'):'';
    $('result-next').hidden=state.mode!=='free';
    $('result-record').textContent=newRecord?'Nuevo récord personal.':'';
  }
}
function setupAttempt(){
  const saved=state.attempts[playKey];
  attempt=Object.assign(freshAttempt(),saved&&typeof saved==='object'?saved:{});
  for(const key of ['elapsed','errors','hints','undos'])if(!Number.isFinite(attempt[key])||attempt[key]<0)attempt[key]=0;
  attempt.finished=active().length===0;
  // Only a newly completed attempt may update version 9 records.
  state.attempts[playKey]=attempt;
  const count=board.pieces.length;
  recordKey=state.mode==='classic'?playKey:state.mode==='daily'?'daily-'+count:'free-'+state.difficulty+'-'+count;
  recordLabel=state.mode==='classic'?'Nivel '+state.level:state.mode==='daily'?'Diario · '+count+' flechas':state.difficulty+' · '+count+' flechas';
  newRecord=false;clockStart=null;resumeClock();
}
let exiting=false;
let board,removed=[],playKey,marked=null,markBlocked=false,markProblem=null;
function say(message){
  status.textContent=message;
  $('list-status').textContent=message;
}
function closeMenu(){if(menu.open)menu.close();}
$('menu').addEventListener('click',()=>{menu.showModal();});
$('close-menu').addEventListener('click',closeMenu);
menu.addEventListener('click',e=>{
  if(e.target!==menu)return;
  const rect=menu.getBoundingClientRect();
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)closeMenu();
});
function save(){
  state.plays[playKey]=removed.slice();
  try {localStorage.setItem(KEY,JSON.stringify(state));} catch {}
}
const dateKey=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const active=()=>activePieces(board,removed);
function clearMark(){marked=null;markBlocked=false;markProblem=null;}
function context(p){
  const d=p?direction(p):DIRECTIONS[0];
  const bends=p?p.cells.slice(2).filter((v,i)=>v[0]!==p.cells[i][0]&&v[1]!==p.cells[i][1]).length:0;
  return {turn:removed.length,level:state.mode==='classic'?state.level:state.mode==='free'?state.freeRound:12,orientation:DIRECTIONS.indexOf(d),bends};
}
function play(event,p){audio.play(event,context(p));}
function intro(){
  return 'Retira las flechas con salida libre.';
}
function afterMove(message){
  if(!active().length)say('Tablero despejado.');
  else say(message||'');
}
const point=([x,y])=>[x*64+32,y*64+32];

function svg(tag,attrs={},content){
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));
  if(content!==undefined)el.textContent=content;
  return el;
}
function describe(p){
  const [x,y]=p.cells.at(-1),d=direction(p);
  return 'Flecha hacia '+d.name+'. Punta: fila '+(y+1)+', columna '+(x+1)+'. Trayectoria desde el inicio: '+p.cells.map(([cx,cy])=>'fila '+(cy+1)+', columna '+(cx+1)).join('; ')+'.';
}
function applySettings(){
  audio.setEnabled(state.sound);audio.setVolume(state.volume/100);
  $('sound').setAttribute('aria-pressed',String(state.sound));
  $('volume').value=state.volume;$('volume-label').textContent=state.volume+'%';
  $('volume').disabled=!state.sound;
  for(const [name,cls,prop] of [['contrast','is-dark','dark'],['large','is-large','large']]){
    root.classList.toggle(cls,!!state[prop]);$(name).setAttribute('aria-pressed',String(!!state[prop]));
  }
}
function updateChoices(){
  const select=$('level');
  select.replaceChildren(...Array.from({length:LEVEL_COUNT},(_,i)=>{
    const option=document.createElement('option');option.value=i+1;
    option.textContent='Nivel '+(i+1)+' · '+((i+1)*3)+' flechas'+(state.completed.includes(i+1)?' · resuelto':'');return option;
  }));
  select.value=state.level;
  $('difficulty').value=state.difficulty;
  for(const b of root.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode));
  $('level-selector').hidden=state.mode!=='classic';
  $('free-selector').hidden=state.mode!=='free';
  $('level-title').textContent=state.mode==='classic'?'Nivel '+state.level:state.mode==='daily'?new Intl.DateTimeFormat('es-MX',{dateStyle:'medium'}).format(new Date()):'Infinito '+state.freeRound;
  $('advance').textContent=state.mode==='classic'?(state.level<LEVEL_COUNT?'Siguiente nivel →':'Jugar infinito →'):state.mode==='daily'?'Jugar nivel clásico':'Siguiente tablero →';
}
function loadBoard(message){
  clearTimeout(feedbackTimer);
  if(attempt){syncClock();save();}
  if(state.mode==='classic'){playKey='classic-'+state.level;board=classic(state.level);}
  else if(state.mode==='daily'){playKey='daily-'+dateKey();board=variant(playKey,'Normal');}
  else {playKey='free-'+state.difficulty+'-'+state.freeSeed;board=variant(playKey,state.difficulty,state.freeCount);}
  const saved=state.plays[playKey];removed=[];
  if(Array.isArray(saved)){
    for(const id of saved){
      if(id===null)continue; // Skip obsolete pause entries from existing saved games.
      const p=active().find(p=>p.id===id);
      if(p&&obstruction(board,p,active())===null)removed.push(id);
      else break;
    }
  }
  clearMark();setupAttempt();
  updateChoices();render();
  afterMove(message||(!removed.length?intro():'Busca una salida libre.'));
  save();
}
function renderArt(){
  const guides=svg('g',{fill:'currentColor',opacity:'.19'});
  for(let y=0;y<board.n;y++)for(let x=0;x<board.n;x++)guides.append(svg('circle',{cx:x*64+32,cy:y*64+32,r:2.2}));
  art.replaceChildren(guides,...active().map(drawPiece));
}
// Each bend replaces two radii of the grid path with a quarter circle.
// A single moving dash follows this exact geometry all the way to the edge.
function trajectory(p){
  const pts=p.cells.map(point),radius=17;
  let path='M'+pts[0].join(' '),length=64*(pts.length-1);
  for(let i=1;i<pts.length-1;i++){
    const [x,y]=pts[i],prev=pts[i-1],next=pts[i+1];
    const ax=(x-prev[0])/64,ay=(y-prev[1])/64;
    const bx=(next[0]-x)/64,by=(next[1]-y)/64;
    const cross=ax*by-ay*bx;
    if(!cross)continue;
    path+=' L'+(x-radius*ax)+' '+(y-radius*ay)+
      ' A'+radius+' '+radius+' 0 0 '+(cross>0?1:0)+' '+(x+radius*bx)+' '+(y+radius*by);
    length-=radius*(2-Math.PI/2);
  }
  const head=pts.at(-1);
  return {path:path+' L'+head.join(' '),length,head};
}
const tipTransform=([x,y],d,offset=0)=>
  'translate('+(x+d.x*offset)+' '+(y+d.y*offset)+') rotate('+(DIRECTIONS.indexOf(d)*90)+')';
// Swept shoulders, a shallow notch and a softly rounded point.
const tipShape='M21 -1.6 Q24 0 21 1.6 L-5.8 13.2 Q-9.6 14.7 -8.2 10.8 L-4.1 2.1 Q-3.2 0 -4.1 -2.1 L-8.2 -10.8 Q-9.6 -14.7 -5.8 -13.2 Z';
function drawPiece(p){
  const {path,head}=trajectory(p);
  const g=svg('g',{'data-arrow':p.id,class:'fuga-piece'+(marked===p.id?' is-marked'+(markBlocked?' is-blocked':''):'')+(markProblem?.id===p.id?' is-obstacle':'')});
  g.append(svg('path',{d:path,class:'fuga-stroke'}));
  g.append(svg('path',{d:tipShape,transform:tipTransform(head,direction(p)),class:'fuga-tip'}));
  return g;
}
function render(focus){
  const pieces=active(), occupied=new Map();
  for(const p of pieces)p.cells.forEach((c,i)=>occupied.set(c.join(','),{p,head:i===p.cells.length-1}));
  $('board').style.setProperty('--n',board.n);
  art.setAttribute('viewBox','0 0 '+(board.n*64)+' '+(board.n*64));
  cells.replaceChildren();art.replaceChildren();list.replaceChildren();
  for(let y=0;y<board.n;y++)for(let x=0;x<board.n;x++){
    const el=document.createElement('div');el.className='fuga-cell';
    const found=occupied.get(x+','+y);
    if(found){
      el.dataset.piece=found.p.id;
      if(found.head){
        const b=document.createElement('button');b.type='button';b.className='fuga-head';b.dataset.id=found.p.id;b.setAttribute('aria-label',describe(found.p));
        el.append(b);
      }
    }
    cells.append(el);
  }
  for(const p of pieces){
    const b=document.createElement('button');b.type='button';b.dataset.id=p.id;
    b.textContent=direction(p).symbol+' '+direction(p).name+' · fila '+(p.cells.at(-1)[1]+1)+', columna '+(p.cells.at(-1)[0]+1);
    b.setAttribute('aria-label',describe(p));
    if(marked===p.id)b.classList.add('is-marked');
    list.append(b);
  }
  renderArt();
  $('progress').max=board.pieces.length;
  $('progress').value=removed.length;
  $('remaining').textContent=pieces.length+' '+(pieces.length===1?'flecha':'flechas');
  $('undo').disabled=!removed.length;$('hint').disabled=!pieces.length;$('reset').disabled=false;
  renderScore();
  $('win').hidden=pieces.length!==0;
  if(focus){
    const candidates=focus.kind==='list'?[...list.querySelectorAll('button')]:[...cells.querySelectorAll('button')];
    const next=candidates.find(b=>Number(b.dataset.id)===focus.id)||candidates.find(b=>Number(b.dataset.id)>focus.id)||candidates[0];
    if(next)next.focus({preventScroll:true});else if(!pieces.length)$('advance').focus({preventScroll:true});
  }
}
function updateMark(id,problem=null){
  marked=id;markBlocked=!!problem;markProblem=problem;
  renderArt();
  for(const b of list.querySelectorAll('button'))b.classList.toggle('is-marked',Number(b.dataset.id)===id);
}
async function remove(id,focus){
  if(exiting)return;
  const pieces=active(),p=pieces.find(p=>p.id===id);
  if(!p)return;
  const blocked=obstruction(board,p,pieces);
  if(blocked){
    syncClock();attempt.errors++;resumeClock();save();renderScore();
    updateMark(id,blocked);
    play('blocked',p);
    flashScore('Salida bloqueada. −'+number(penalty('error',board.pieces.length))+' puntos.',-1);
    return;
  }
  if(!state.still&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    syncClock();exiting=true;save();renderScore();
    const original=board, key=playKey;
    const controls=[...root.querySelectorAll('button,select,input')];
    const disabled=controls.map(b=>b.disabled);
    controls.forEach(b=>b.disabled=true);
    const g=art.querySelector('[data-arrow="'+id+'"]');
    const d=direction(p),{path,length,head}=trajectory(p);
    const edge=d.x>0?board.n*64-head[0]:d.x<0?head[0]:d.y>0?board.n*64-head[1]:head[1];
    const travel=length+edge+10;
    if(g)await new Promise(resolve=>{
      const [shaft,tip]=g.children;
      shaft.setAttribute('stroke-dasharray',length+' '+(travel+length+64));
      shaft.setAttribute('d',path+' l'+(d.x*travel)+' '+(d.y*travel));
      const duration=Math.min(850,Math.max(360,travel*1.15));
      let start;
      const frame=now=>{
        if(start===undefined)start=now;
        const t=Math.min(1,(now-start)/duration);
        const offset=travel*t*(.72+.28*t);
        shaft.setAttribute('stroke-dashoffset',-offset);
        tip.setAttribute('transform',tipTransform(head,d,offset));
        if(t<1)requestAnimationFrame(frame);else resolve();
      };
      requestAnimationFrame(frame);
    });
    controls.forEach((b,i)=>b.disabled=disabled[i]);
    exiting=false;
    if(board!==original||playKey!==key)return;
  }
  syncClock();
  const before=scoreNow();
  removed.push(id);clearMark();
  const win=active().length===0;
  attempt.finished=win;
  if(win)newRecord=registerResult(state.records,state.totals,recordKey,attempt,board,removed);
  else resumeClock();
  if(win&&state.mode==='classic'&&!state.completed.includes(state.level))state.completed.push(state.level);
  save();render(focus);
  if(win){
    play('win',p);updateChoices();
    say('Tablero despejado. +'+number(Math.max(0,scoreNow()-before))+' puntos.');
    if(menu.open){closeMenu();$('advance').focus({preventScroll:true});}
  }
  else {
    play('move',p);
    const gained=scoreNow()-before;
    flashScore('Flecha retirada. +'+number(gained)+' puntos.',gained);
  }
}
cells.addEventListener('click',e=>{
  const el=e.target.closest('[data-piece]');if(!el)return;
  const id=Number(el.dataset.piece);
  remove(id,e.detail===0?{kind:'board',id}:null);
});
list.addEventListener('click',e=>{
  const b=e.target.closest('button[data-id]');if(!b)return;
  const id=Number(b.dataset.id);remove(id,e.detail===0?{kind:'list',id}:null);
});
$('hint').addEventListener('click',()=>{
  const p=available(board,removed)[0];
  if(!p)return;
  syncClock();attempt.hints++;resumeClock();save();renderScore();updateMark(p.id);
  flashScore('Pista: salida libre. −'+number(penalty('hint',board.pieces.length))+' puntos.',-1);
});
$('undo').addEventListener('click',()=>{
  if(!removed.length)return;
  syncClock();const before=scoreNow();attempt.undos++;attempt.finished=false;newRecord=false;resumeClock();
  removed.pop();clearMark();save();render();play('undo');
  flashScore('Flecha recuperada. −'+number(Math.max(0,before-scoreNow()))+' puntos.',-1);
});
$('reset').addEventListener('click',()=>{
  clearTimeout(feedbackTimer);syncClock();removed=[];clearMark();
  attempt=freshAttempt();state.attempts[playKey]=attempt;newRecord=false;resumeClock();
  save();render();
  say(intro());
});
$('sound').addEventListener('click',()=>{
  state.sound=!state.sound;applySettings();save();
  if(state.sound)play('preview');
});
$('volume').addEventListener('input',e=>{
  state.volume=Number(e.target.value);audio.setVolume(state.volume/100);
  $('volume-label').textContent=state.volume+'%';save();
});
$('volume').addEventListener('change',()=>play('preview'));
$('level').addEventListener('change',e=>{state.level=Number(e.target.value);loadBoard();closeMenu();});
$('difficulty').addEventListener('change',e=>{state.difficulty=e.target.value;state.freeCount=initialCount(state.difficulty);state.freeRound=1;state.freeSeed++;loadBoard();closeMenu();});
function nextFree(adapt){
  if(adapt&&state.mode==='free'&&attempt.finished)
    state.freeCount=Math.min(MAX_PIECES,board.pieces.length+difficultyStep(attempt,board.pieces.length));
  state.mode='free';state.freeSeed++;state.freeRound++;
}
$('new-puzzle').addEventListener('click',()=>{nextFree(true);loadBoard('Nuevo laberinto.');closeMenu();});
for(const b of root.querySelectorAll('[data-mode]'))b.addEventListener('click',()=>{if(state.mode!==b.dataset.mode){state.mode=b.dataset.mode;loadBoard();closeMenu();}});
for(const [id,prop] of [['contrast','dark'],['large','large']])$(id).addEventListener('click',()=>{state[prop]=!state[prop];applySettings();save();});
$('advance').addEventListener('click',()=>{
  if(state.mode==='classic'&&state.level<LEVEL_COUNT)state.level++;
  else if(state.mode==='daily')state.mode='classic';
  else nextFree(true);
  loadBoard();
  const first=cells.querySelector('button');if(first)first.focus({preventScroll:true});
});
applySettings();showLegacyRecords();loadBoard();
// The clock is monotonic while visible. Save regularly and on leaving so
// reloading, changing modes or hiding the tab cannot erase elapsed play.
setInterval(()=>{if(clockStart!==null){checkpoint();renderScore();}},500);
document.addEventListener('visibilitychange',()=>{checkpoint();renderScore();});
window.addEventListener('pagehide',()=>{syncClock();save();});
window.addEventListener('pageshow',()=>resumeClock());



