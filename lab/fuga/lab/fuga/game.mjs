import {classic,variant,direction,obstruction,activePieces,available,DIRECTIONS,LEVEL_COUNT} from './engine.mjs?v=6';
import {createSound} from './sound.mjs?v=3';
import {freshAttempt,points,perfect,registerResult,formatTime} from './score.mjs?v=8';
const $=id=>document.getElementById(id);
const root=$('fuga'), cells=$('cells'), art=$('art'), status=$('status'), list=$('piece-list');
const KEY='gv-fuga-v3';
const audio=createSound();
const menu=$('options');
const defaults={mode:'classic',level:1,difficulty:'Normal',freeSeed:1,freeRound:1,sound:true,volume:90,dark:false,large:false,still:false,plays:{},completed:[]};
function load(){
  try {
    const s=JSON.parse(localStorage.getItem(KEY)||'null');
    if(s&&typeof s==='object')return {...defaults,...s};
    // The new rules change legal move sequences from level 3 onward.
    // Preserve the current selection and preferences; the familiar first
    // two boards can retain their progress.
    const previous=JSON.parse(localStorage.getItem('gv-fuga-v2')||'null');
    if(previous&&typeof previous==='object')return {...defaults,
      mode:previous.mode,level:previous.level,difficulty:previous.difficulty,
      freeSeed:previous.freeSeed,freeRound:previous.freeRound,
      dark:!!previous.dark,large:!!previous.large,still:!!previous.still,
      plays:Object.fromEntries(['classic-1','classic-2'].filter(k=>Array.isArray(previous.plays?.[k])).map(k=>[k,previous.plays[k]])),
      completed:Array.isArray(previous.completed)?previous.completed.filter(i=>i<=2):[]};
    const old=JSON.parse(localStorage.getItem('gv-fuga-v1')||'null');
    return old&&typeof old==='object'?{...defaults,dark:!!old.dark,large:!!old.large,still:!!old.still,difficulty:old.difficulty}:JSON.parse(JSON.stringify(defaults));
  }
  catch {return JSON.parse(JSON.stringify(defaults));}
}
let state=load();
if(!['classic','daily','free'].includes(state.mode))state.mode='classic';
if(!Number.isInteger(state.level)||state.level<1||state.level>LEVEL_COUNT)state.level=1;
if(!['Fácil','Normal','Difícil'].includes(state.difficulty))state.difficulty='Normal';
if(!Number.isInteger(state.freeSeed)||state.freeSeed<1)state.freeSeed=1;
if(!Number.isInteger(state.freeRound)||state.freeRound<1)state.freeRound=1;
if(!Number.isFinite(state.volume))state.volume=90;
state.volume=Math.max(0,Math.min(100,state.volume));
state.sound=state.sound!==false;
if(!state.plays||typeof state.plays!=='object')state.plays={};
if(!Array.isArray(state.completed))state.completed=[];
// Scoring is additional data in the existing save, not a new progress format.
for(const key of ['attempts','records'])if(!state[key]||typeof state[key]!=='object'||Array.isArray(state[key]))state[key]={};
if(!state.totals||typeof state.totals!=='object')state.totals={};
for(const key of ['solved','perfect','streak','bestStreak'])if(!Number.isFinite(state.totals[key])||state.totals[key]<0)state.totals[key]=0;
let attempt, recordKey, recordLabel, clockStart=null, newRecord=false;
const number=n=>n.toLocaleString('es-MX');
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
  $('score').textContent=attempt.eligible?number(points(attempt,board.pieces.length)):'—';
  $('timer').textContent=formatTime(attempt.elapsed);
  $('errors').textContent=number(attempt.errors);
  $('record').textContent=record?number(record.score):'—';
  $('record-group').textContent=recordLabel;
  $('record-best').textContent=record?number(record.score):'—';
  $('record-time').textContent=record?formatTime(record.elapsed):'—';
  for(const [id,key] of [['solved','solved'],['perfect','perfect'],['streak','streak'],['best-streak','bestStreak']])
    $('record-'+id).textContent=number(state.totals[key]);
  if(attempt.finished){
    $('final-score').textContent=attempt.eligible?number(points(attempt,board.pieces.length)):'—';
    $('result-detail').textContent=formatTime(attempt.elapsed)+' · '+attempt.errors+' '+(attempt.errors===1?'error':'errores')+' · '+(board.pieces.length+attempt.errors+attempt.undos*2)+' movimientos';
    $('result-bonus').textContent=attempt.eligible?(perfect(attempt)?'+1,500 · partida perfecta':'+500 · tablero resuelto'):'Partida anterior al sistema de puntuación.';
    $('result-record').textContent=newRecord?'Nuevo récord personal.':'';
  }
}
function setupAttempt(){
  const saved=state.attempts[playKey];
  attempt=Object.assign(freshAttempt(removed.length===0),saved&&typeof saved==='object'?saved:{});
  for(const key of ['elapsed','errors','hints','undos'])if(!Number.isFinite(attempt[key])||attempt[key]<0)attempt[key]=0;
  attempt.finished=active().length===0;
  // Never award records for a board completed before scoring was introduced.
  if(attempt.finished&&!saved)attempt.eligible=false;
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
const line=points=>points.map((p,i)=>(i?'L':'M')+p.join(' ')).join(' ');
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
    option.textContent='Nivel '+(i+1)+(state.completed.includes(i+1)?' · resuelto':'');return option;
  }));
  select.value=state.level;
  $('difficulty').value=state.difficulty;
  for(const b of root.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode));
  $('level-selector').hidden=state.mode!=='classic';
  $('free-selector').hidden=state.mode!=='free';
  $('level-title').textContent=state.mode==='classic'?'Nivel '+state.level:state.mode==='daily'?new Intl.DateTimeFormat('es-MX',{dateStyle:'medium'}).format(new Date()):'Infinito '+state.freeRound;
  $('advance').textContent=state.mode==='classic'&&state.level<LEVEL_COUNT?'Siguiente nivel →':state.mode==='daily'?'Jugar nivel clásico': 'Nuevo laberinto →';
}
function loadBoard(message){
  if(attempt){syncClock();save();}
  if(state.mode==='classic'){playKey='classic-'+state.level;board=classic(state.level);}
  else if(state.mode==='daily'){playKey='daily-'+dateKey();board=variant(playKey,'Normal');}
  else {playKey='free-'+state.difficulty+'-'+state.freeSeed;board=variant(playKey,state.difficulty,state.freeRound);}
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
  afterMove(message||(!attempt.eligible&&!attempt.finished?'Reinicia para registrar una puntuación.':!removed.length?intro():'Busca una salida libre.'));
  save();
}
function renderArt(){
  const guides=svg('g',{fill:'currentColor',opacity:'.19'});
  for(let y=0;y<board.n;y++)for(let x=0;x<board.n;x++)guides.append(svg('circle',{cx:x*64+32,cy:y*64+32,r:2.2}));
  art.replaceChildren(guides,...active().map(drawPiece));
}
function drawPiece(p){
  const d=direction(p),points=p.cells.map(point),head=points.at(-1);
  const end=[head[0]+d.x*22,head[1]+d.y*22];
  const g=svg('g',{'data-arrow':p.id,class:'fuga-piece'+(marked===p.id?' is-marked'+(markBlocked?' is-blocked':''):'')+(markProblem?.id===p.id?' is-obstacle':'')});
  // The filled triangular head is the only directional mark. The tail is
  // simply the round end of the stroke: no circles, numbers or symbols.
  const back=[end[0]-d.x*29,end[1]-d.y*29];
  const a=[back[0]+d.y*15,back[1]-d.x*15],b=[back[0]-d.y*15,back[1]+d.x*15];
  g.append(svg('path',{d:line([...points.slice(0,-1),back]),class:'fuga-stroke'}));
  g.append(svg('path',{d:line([a,end,b])+' Z',class:'fuga-tip'}));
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
    say('Otra flecha está en la trayectoria. −150 puntos.');
    return;
  }
  if(!state.still&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    syncClock();exiting=true;save();renderScore();
    const original=board, key=playKey;
    const controls=[...root.querySelectorAll('button,select,input')];
    const disabled=controls.map(b=>b.disabled);
    controls.forEach(b=>b.disabled=true);
    const g=art.querySelector('[data-arrow="'+id+'"]');
    const d=direction(p), pts=p.cells.map(point), head=pts.at(-1);
    const extra=board.n*64+pts.length*64;
    const route=[...pts,[head[0]+d.x*extra,head[1]+d.y*extra]];
    const length=(pts.length-1)*64;
    const at=t=>{
      const i=Math.min(pts.length-1,Math.floor(Math.max(0,t)/64));
      const a=route[i],b=route[i+1],u=(t-i*64)/(i===pts.length-1?extra:64);
      return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];
    };
    const travel=length+(d.x>0?board.n*64-head[0]:d.x<0?head[0]:d.y>0?board.n*64-head[1]:head[1])+40;
    if(g)await new Promise(resolve=>{
      let start;
      const frame=now=>{
        if(start===undefined)start=now;
        const t=Math.min(1,(now-start)/Math.min(850,Math.max(360,travel*1.15)));
        const offset=t*travel;
        const end=offset+length+22;
        const back=end-29;
        const h=at(end), k=at(back);
        const points=[at(offset)];
        for(let j=1;j<pts.length;j++)if(j*64>offset&&j*64<back)points.push(at(j*64));
        points.push(k);
        g.children[0].setAttribute('d',line(points));
        g.children[1].setAttribute('d',line([[k[0]+d.y*15,k[1]-d.x*15],h,[k[0]-d.y*15,k[1]+d.x*15]])+' Z');
        if(t<1)requestAnimationFrame(frame);else resolve();
      };
      requestAnimationFrame(frame);
    });
    controls.forEach((b,i)=>b.disabled=disabled[i]);
    exiting=false;
    if(board!==original||playKey!==key)return;
  }
  syncClock();
  removed.push(id);clearMark();
  const win=active().length===0;
  attempt.finished=win;
  if(win)newRecord=registerResult(state.records,state.totals,recordKey,attempt,board.pieces.length);
  else resumeClock();
  if(win&&state.mode==='classic'&&!state.completed.includes(state.level))state.completed.push(state.level);
  save();render(focus);
  if(win){
    play('win',p);updateChoices();
    say('Tablero despejado.');
    if(menu.open){closeMenu();$('advance').focus({preventScroll:true});}
  }
  else {play('move',p);afterMove('Flecha retirada.');}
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
  say('La flecha resaltada tiene salida libre. −100 puntos.');
});
$('undo').addEventListener('click',()=>{
  if(!removed.length)return;
  syncClock();attempt.undos++;attempt.finished=false;newRecord=false;resumeClock();
  removed.pop();clearMark();save();render();play('undo');
  afterMove('Flecha recuperada. −100 puntos.');
});
$('reset').addEventListener('click',()=>{
  syncClock();removed=[];clearMark();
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
$('difficulty').addEventListener('change',e=>{state.difficulty=e.target.value;state.freeRound=1;state.freeSeed++;loadBoard();closeMenu();});
$('new-puzzle').addEventListener('click',()=>{state.freeSeed++;state.freeRound++;loadBoard('Nuevo laberinto.');closeMenu();});
for(const b of root.querySelectorAll('[data-mode]'))b.addEventListener('click',()=>{if(state.mode!==b.dataset.mode){state.mode=b.dataset.mode;loadBoard();closeMenu();}});
for(const [id,prop] of [['contrast','dark'],['large','large']])$(id).addEventListener('click',()=>{state[prop]=!state[prop];applySettings();save();});
$('advance').addEventListener('click',()=>{
  if(state.mode==='classic'&&state.level<LEVEL_COUNT)state.level++;
  else if(state.mode==='daily')state.mode='classic';
  else {if(state.mode==='free')state.freeRound++;state.mode='free';state.freeSeed++;}
  loadBoard();
  const first=cells.querySelector('button');if(first)first.focus({preventScroll:true});
});
applySettings();loadBoard();
// The clock is monotonic while visible. Save regularly and on leaving so
// reloading, changing modes or hiding the tab cannot erase elapsed play.
setInterval(()=>{if(clockStart!==null){checkpoint();renderScore();}},500);
document.addEventListener('visibilitychange',()=>{checkpoint();renderScore();});
window.addEventListener('pagehide',()=>{syncClock();save();});
window.addEventListener('pageshow',()=>resumeClock());


