import {layout,profile} from './composition.mjs?v=14';
import {layout as layout12,arcPath,blocked as obstruction,choices as available} from './remix.mjs?v=13';
import {layout as oldLayout} from './layouts.mjs';
import {classic,variant,direction,activePieces,DIRECTIONS,LEVEL_COUNT,MAX_PIECES,initialCount} from './engine-v9.mjs';
import {createSound,compose} from './sound-v13.mjs?v=15';
import {names,form} from './forms.mjs';
import {freshAttempt,points,tier,penalty,bonuses,difficultyStep,registerResult,formatTime,credit,chainFactor} from './score-v10.mjs';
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
if(!state.mixes||typeof state.mixes!=='object')state.mixes={};
function mixNumber(level=state.level){
  const i=state.mixes[level];
  return Number.isSafeInteger(i)&&i>0?i:0;
}
const levelKey=(level,i)=>'classic-'+level+(i?'-mix-'+i:'');
const levelName=()=>'Nivel '+state.level+(mixNumber()?' · '+(mixNumber()+1):'');
function mixTotal(){
  let total=1;
  while(state.attempts[levelKey(state.level,total)])total++;
  return total;
}
if(!['classic','daily','free','forms'].includes(state.mode))state.mode='classic';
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
if(!Number.isInteger(state.formIndex)||!names[state.formIndex])state.formIndex=0;
if(!Number.isInteger(state.palette)||state.palette<0||state.palette>5)state.palette=0;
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
  if(key.startsWith('form-'))return names[Number(key.slice(5))];
  if(key.startsWith('classic-'))return 'Nivel '+key.slice(8).replace(/-mix-(\d+)$/,(_,i)=>' · '+(Number(i)+1));
  if(key.startsWith('daily-'))return 'Diario · '+key.slice(6)+' flechas';
  if(key.startsWith('free-'))return key.slice(5).replace(/-(\d+)$/,' · $1 flechas');
  return key;
}
function showLegacyRecords(){
  const previous12=Object.entries(state.records).filter(([k,r])=>k.startsWith('v12-')&&Number.isFinite(r?.score));
  $('archive12').hidden=!previous12.length;
  fillArchive('list12',previous12.map(([k,r])=>[k.slice(4),r]));
  const previous11=Object.entries(state.records).filter(([k,r])=>k.startsWith('v11-')&&Number.isFinite(r?.score));
  $('archive11').hidden=!previous11.length;
  fillArchive('list11',previous11.map(([k,r])=>[k.slice(4),r]));
  const previous10=Object.entries(state.records).filter(([k,r])=>k.startsWith('v10-')&&Number.isFinite(r?.score));
  $('archive10').hidden=!previous10.length;
  fillArchive('list10',previous10.map(([k,r])=>[k.slice(4),r]));
  const previous=Object.entries(state.records).filter(([k,r])=>!k.startsWith('v14-')&&!k.startsWith('v13-')&&!k.startsWith('v12-')&&!k.startsWith('v11-')&&!k.startsWith('v10-')&&Number.isFinite(r?.score));
  $('previous').hidden=!previous.length;
  fillArchive('previous-list',previous);
  const records=Object.entries(legacy?.records||{}).filter(([,r])=>r&&Number.isFinite(r.score));
  const total=legacy?.totals?.solved||0;
  $('legacy-records').hidden=!records.length&&!total;
  if($('legacy-records').hidden)return;
  $('legacy-totals').textContent=number(total)+' partidas resueltas · '+number(legacy?.totals?.perfect||0)+' perfectas';
  fillArchive('legacy-list',records);
}
function fillArchive(id,records){
  const rows=[];
  for(const [key,r] of records){
    const dt=document.createElement('dt');dt.textContent=recordName(key);
    const dd=document.createElement('dd');dd.textContent=number(r.score)+(Number.isFinite(r.elapsed)?' · '+formatTime(r.elapsed):'');
    rows.push(dt,dd);
  }
  $(id).replaceChildren(...rows);
}
const palettes=[
  ['Grafito','#f0ede4','#46545a',0],['Sumi','#e8e4da','#393d39',1],
  ['Índigo','#e8eaf0','#35466b',3],['Terracota','#f1e6da','#874d3f',5],
  ['Oliva','#e8e9dc','#48583d',8],['Nocturno','#202a30','#b9c9c7',12]
];
function paint(){
  const pick=palettes[state.palette]||palettes[0];
  const dark=state.dark||pick[0]==='Nocturno';
  root.classList.toggle('is-dark',dark);
  root.dataset.palette=state.dark?'Grafito':pick[0];
  $('contrast').setAttribute('aria-pressed',String(dark));
  $('palette-help').textContent=number(state.totals.solved)+' partidas resueltas. El fondo oscuro siempre está disponible en Accesibilidad.';
  $('palettes').replaceChildren(...palettes.map(([name,bg,ink,goal],i)=>{
    const b=document.createElement('button'),dot=document.createElement('i');
    b.type='button';b.disabled=state.totals.solved<goal;
    b.setAttribute('aria-pressed',String(!state.dark&&state.palette===i));
    dot.style.background='linear-gradient(135deg,'+bg+' 50%,'+ink+' 50%)';
    b.append(dot,name+(b.disabled?' · '+goal+' partidas':''));
    b.addEventListener('click',()=>{
      state.palette=i;state.dark=false;paint();save();
      $('palettes').children[i].focus({preventScroll:true});
    });
    return b;
  }));
}
async function shareResult(){
  if(!attempt.finished)return;
  const canvas=document.createElement('canvas');
  canvas.width=1080;canvas.height=1350;
  const ctx=canvas.getContext('2d'),style=getComputedStyle(root);
  const ink=style.getPropertyValue('--ink').trim();
  ctx.fillStyle=style.getPropertyValue('--board').trim();ctx.fillRect(0,0,1080,1350);
  ctx.fillStyle=ctx.strokeStyle=ink;
  ctx.font='bold 84px Arial';ctx.fillText('FUGA.',76,117);
  ctx.textAlign='right';ctx.font='38px Arial';ctx.fillText($('level-title').textContent,1004,110,620);
  ctx.save();ctx.translate(100,180);
  const scale=880/(64*board.n);ctx.scale(scale,scale);
  ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=state.large?10:7;
  ctx.globalAlpha=.25;
  for(let y=32;y<64*board.n;y+=64)for(let x=32;x<64*board.n;x+=64){
    ctx.beginPath();ctx.arc(x,y,2.2,0,2*Math.PI);ctx.fill();
  }
  ctx.globalAlpha=1;
  for(const p of board.pieces){
    const {path,head}=trajectory(p);
    ctx.stroke(new Path2D(path));ctx.save();ctx.translate(...head);
    ctx.rotate(DIRECTIONS.indexOf(direction(p))*Math.PI/2);ctx.fill(new Path2D(tipShape));ctx.restore();
  }
  ctx.restore();ctx.textAlign='left';
  ctx.fillRect(76,1110,928,2);ctx.font='bold 66px Arial';
  ctx.fillText(number(scoreNow())+' puntos',76,1196);
  ctx.font='34px Arial';ctx.textAlign='right';ctx.fillText(formatTime(attempt.elapsed),1004,1192);
  ctx.textAlign='left';ctx.font='30px Arial';
  ctx.fillText(board.pieces.length+' flechas  ·  '+attempt.errors+(attempt.errors===1?' error':' errores'),76,1274);
  ctx.textAlign='right';ctx.fillText('gutierrezvidal.com',1004,1274);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob)throw Error('PNG');
  const filename='FUGA-'+playKey+'.png';
  if(navigator.share&&navigator.canShare&&typeof File!=='undefined'){
    const files=[new File([blob],filename,{type:'image/png'})];
    try {
      if(navigator.canShare({files})){
        await navigator.share({files,title:'FUGA'});return;
      }
    }catch(e){if(e.name==='AbortError')return;}
  }
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);
  link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  say('Tarjeta de resultado en PNG. Descarga solicitada.');
}
$('share').addEventListener('click',()=>shareResult().catch(()=>say('No se pudo crear la tarjeta.')));

function syncClock(){
  const now=performance.now();
  if(clockStart!==null&&attempt)attempt.elapsed+=Math.max(0,now-clockStart);
  clockStart=null;
}
function resumeClock(){
  if(attempt&&!attempt.finished&&!document.hidden&&!flights.size&&clockStart===null)clockStart=performance.now();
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
  $('chain').hidden=!attempt.chain;
  $('chain').textContent='Serie '+attempt.chain+' · ×'+chainFactor(attempt.chain);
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
  if(!Array.isArray(attempt.factors)||attempt.factors.length!==removed.length){
    attempt.factors=removed.map(()=>1);attempt.chain=0;
  }
  lastStroke=null;
  const gaps=attempt.gaps;
  attempt.gaps=removed.map((_,i)=>Number.isFinite(gaps?.[i])?Math.max(100,Math.min(1800,gaps[i])):650);
  attempt.finished=active().length===0;
  // Only a newly completed attempt may update records.
  state.attempts[playKey]=attempt;
  const count=board.pieces.length;
  recordKey=state.mode==='classic'?playKey:state.mode==='daily'?'daily-'+count:'free-'+state.difficulty+'-'+count;
  recordLabel=state.mode==='classic'?levelName():state.mode==='daily'?'Diario · '+count+' flechas':state.difficulty+' · '+count+' flechas';
  if(state.mode==='forms'){recordKey=playKey;recordLabel=names[state.formIndex];}
  // Keep previous scores separate. Completed v9 attempts still show their original result.
  if(board.layout){
    attempt.layout=board.layout;
    recordKey='v'+board.layout+'-'+recordKey;
  }else if(!attempt.finished||attempt.v10)recordKey='v10-'+recordKey;
  newRecord=false;clockStart=null;resumeClock();
}
const flights=new Set();
let pendingFocus=false;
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
  const [x,y]=p?.cells.at(-1)||[0,0];
  return {...board?.profile,x,y,curve:!!p?.curve,length:p?trajectory(p).length/64+1:2,chain:attempt?.chain||0,turn:removed.length,level:state.mode==='classic'?state.level:state.mode==='free'?state.freeRound:12,orientation:DIRECTIONS.indexOf(d),bends};
}
let lastStroke=null,replayTimer=null;
const listen=$('listen');
function refreshListen(){
  listen.disabled=!state.sound||!state.volume;
  listen.textContent=listen.disabled?'Activa el sonido para escuchar':
    replayTimer===null?'Escuchar composición':'Detener composición';
}
function stopMusic(){
  clearTimeout(replayTimer);
  replayTimer=null;
  audio.clear();
  refreshListen();
}
function music(){
  const pieces=new Map(board.pieces.map(p=>[p.id,p]));
  return compose(removed.map((id,i)=>({
    ...context(pieces.get(id)),size:board.n,gap:attempt.gaps[i]
  })),pieces.size);
}
function play(event,p){
  if(event==='win'||event==='move')audio.play(music().at(-1).notes);
  else audio.play(event,context(p));
}
listen.addEventListener('click',()=>{
  if(replayTimer!==null)return stopMusic();
  if(listen.disabled||!attempt.finished||!removed.length)return;
  audio.clear();
  audio.prepare();
  const phrases=music();
  let index=0,due=performance.now(),end=due;
  function next(){
    const {notes}=phrases[index++];
    audio.play(notes);
    end=Math.max(end,performance.now()+Math.max(...notes.map(n=>n.at+n.decay*1.2))*1000+60);
    if(index<phrases.length){
      due+=phrases[index].gap;
      replayTimer=setTimeout(next,Math.max(0,due-performance.now()));
    }else replayTimer=setTimeout(()=>{replayTimer=null;refreshListen();},end-performance.now());
  }
  next();
  refreshListen();
});

function intro(){
  return board.pieces.some(p=>p.curve)?'Cada flecha sale en línea recta desde la punta.':'Retira las flechas con salida libre.';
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
  refreshListen();
  audio.setEnabled(state.sound);audio.setVolume(state.volume/100);
  $('sound').setAttribute('aria-pressed',String(state.sound));
  $('volume').value=state.volume;$('volume-label').textContent=state.volume+'%';
  $('volume').disabled=!state.sound;
  for(const [name,cls,prop] of [['contrast','is-dark','dark'],['large','is-large','large']]){
    root.classList.toggle(cls,!!state[prop]);$(name).setAttribute('aria-pressed',String(!!state[prop]));
  }
  paint();
}
function updateChoices(){
  const forms=state.mode==='forms';
  $('form-selector').hidden=!forms;
  $('form-choice').replaceChildren(...names.map((name,i)=>{
    const option=document.createElement('option');option.value=i;
    option.textContent=name+(state.attempts['form-'+i]?.finished?' · resuelto':'');return option;
  }));
  $('form-choice').value=state.formIndex;
  const select=$('level');
  select.replaceChildren(...Array.from({length:LEVEL_COUNT},(_,i)=>{
    const option=document.createElement('option');option.value=i+1;
    option.textContent='Nivel '+(i+1)+' · '+((i+1)*3)+' flechas'+(state.completed.includes(i+1)?' · resuelto':'');return option;
  }));
  select.value=state.level;
  const total=mixTotal();
  $('mix').hidden=total===1;
  $('mix').replaceChildren(...Array.from({length:total},(_,i)=>{
    const option=document.createElement('option');option.value=i;
    const key=levelKey(state.level,i);
    option.textContent=(i?'Tablero '+(i+1):'Original')+(state.attempts[key]?.finished?' · resuelto':'');
    return option;
  }));
  $('mix').value=mixNumber();
  $('difficulty').value=state.difficulty;
  for(const b of root.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode));
  $('level-selector').hidden=state.mode!=='classic';
  $('free-selector').hidden=state.mode!=='free';
  $('level-title').textContent=forms?names[state.formIndex]:state.mode==='classic'?levelName():state.mode==='daily'?new Intl.DateTimeFormat('es-MX',{dateStyle:'medium'}).format(new Date()):'Infinito '+state.freeRound;
  $('advance').textContent=forms?(state.formIndex===names.length-1?'Jugar niveles →':'Siguiente forma →'):state.mode==='classic'?(state.level<LEVEL_COUNT?'Siguiente nivel →':'Jugar infinito →'):state.mode==='daily'?'Jugar nivel clásico':'Siguiente tablero →';
}
function loadBoard(message){
  clearFlights();
  clearTimeout(feedbackTimer);
  if(attempt){syncClock();save();}
  const mode=state.mode;
  playKey=mode==='classic'?levelKey(state.level,mixNumber()):mode==='forms'?'form-'+state.formIndex:
    mode==='daily'?'daily-'+dateKey():'free-'+state.difficulty+'-'+state.freeSeed;
  let saved=state.plays[playKey];removed=[];
  const prior=state.attempts[playKey];
  const partial=Array.isArray(saved)&&saved.length&&!prior?.finished;
  const keep=!prior?.layout&&partial;
  if(keep||mode==='forms'&&names[state.formIndex]!=='Órbitas'){
    board=mode==='classic'?classic(state.level):mode==='forms'?form(state.formIndex):
      mode==='daily'?variant(playKey,'Normal'):variant(playKey,state.difficulty,state.freeCount);
    if(keep)message='Partida anterior. Reinicia para jugar el nuevo diseño.';
  }else{
    const count=mode==='classic'?state.level*3:mode==='forms'?9:mode==='daily'?14:state.freeCount;
    const circle=mode==='classic'?state.level===1||state.level%2===0:
      mode==='free'?state.freeRound%2===1:mode==='forms'||new Date().getDate()%2===1;
    const seed=mode==='classic'&&!mixNumber()?'level'+state.level:playKey;
    const resume11=prior?.layout===11&&partial;
    const resume12=prior?.layout===12&&partial;
    if(resume11||mode==='forms'||seed==='level1'){
      board=oldLayout(count,seed,circle);board.layout=11;
    }else if(resume12){
      board=layout12(count,seed,circle);board.layout=12;
    }else{
      const version=prior?.layout===13&&saved?.length?13:14;
      board=layout(count,seed,version);board.layout=version;
    }
    if((resume11||resume12)&&mode==='classic'&&state.level>1)
      message='Partida anterior. En Opciones puedes recombinar sin perderla.';
    if(prior?.layout!==board.layout){
      saved=[];
      state.attempts[playKey]=freshAttempt();
    }
  }
  if(Array.isArray(saved)){
    for(const id of saved){
      if(id===null)continue; // Skip obsolete pause entries from existing saved games.
      const p=active().find(p=>p.id===id);
      if(p&&obstruction(board,p,active())===null)removed.push(id);
      else break;
    }
  }
  board.profile=profile(playKey,board);
  clearMark();setupAttempt();
  updateChoices();render();
  afterMove(message||(!removed.length?intro():'Busca una salida libre.'));
  save();
}
function renderArt(){
  const guides=svg('g',{fill:'currentColor',opacity:'.19'});
  for(let y=0;y<board.n;y++)for(let x=0;x<board.n;x++)guides.append(svg('circle',{cx:x*64+32,cy:y*64+32,r:2.2}));
  art.replaceChildren(guides,...active().map(drawPiece),...flights);
}
// Each bend replaces two radii of the grid path with a quarter circle.
// A single moving dash follows this exact geometry all the way to the edge.
function trajectory(p){
  if(p.curve)return arcPath(p);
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
  if(p.curve)g.append(svg('path',{d:path,fill:'none',stroke:'transparent','stroke-width':54,'pointer-events':'stroke','data-piece':p.id,style:'cursor:pointer;touch-action:manipulation'}));
  return g;
}
function render(focus,reveal=false){
  $('win').classList.toggle('reveal',reveal&&!state.still);
  if(!reveal)$('unlocked').hidden=true;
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
  $('win').hidden=pieces.length!==0||flights.size>0;
  pendingFocus=!!focus&&!pieces.length;
  if(focus){
    const candidates=focus.kind==='list'?[...list.querySelectorAll('button')]:[...cells.querySelectorAll('button')];
    const next=candidates.find(b=>Number(b.dataset.id)===focus.id)||candidates.find(b=>Number(b.dataset.id)>focus.id)||candidates[0];
    if(next)next.focus({preventScroll:true});else if(!pieces.length&&!flights.size)$('advance').focus({preventScroll:true});
  }
}
function updateMark(id,problem=null){
  marked=id;markBlocked=!!problem;markProblem=problem;
  renderArt();
  for(const b of list.querySelectorAll('button'))b.classList.toggle('is-marked',Number(b.dataset.id)===id);
}
// Removal commits on input. Each outgoing stroke owns its own SVG path
// and cannot intercept a click or change the result after cancellation.
function clearFlights(){
  flights.clear();
  stopMusic();
}
function launch(p){
  if(state.still||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const d=direction(p),{path,length,head}=trajectory(p);
  const edge=d.x>0?board.n*64-head[0]:d.x<0?head[0]:d.y>0?board.n*64-head[1]:head[1];
  const travel=length+edge+10;
  const duration=Math.min(810,200+travel*.38+(p.curve?60:0));
  const g=svg('g',{'pointer-events':'none','data-flight':p.id});
  g.style.color='color-mix(in srgb,var(--accent) '+board.profile.tint+'%,var(--ink))';
  const shaft=svg('path',{class:'fuga-stroke',d:path+' l'+d.x*travel+' '+d.y*travel,
    'stroke-dasharray':length+' '+(travel+length+64)});
  const tip=svg('path',{d:tipShape,class:'fuga-tip',transform:tipTransform(head,d)});
  g.append(shaft,tip);flights.add(g);
  const start=performance.now();
  const frame=now=>{
    if(!flights.has(g))return;
    const t=Math.min(1,Math.max(0,(now-start)/duration));
    const offset=travel*t*(.62+.38*t);
    shaft.setAttribute('stroke-dashoffset',-offset);
    tip.setAttribute('transform',tipTransform(head,d,offset));
    g.setAttribute('opacity',1-t*t*.65);
    if(t<1){requestAnimationFrame(frame);return;}
    flights.delete(g);g.remove();
    if(!flights.size){
      resumeClock();
      if(attempt.finished){
        $('win').hidden=false;
        if(pendingFocus)$('advance').focus({preventScroll:true});
      }
    }
  };
  requestAnimationFrame(frame);
}
function remove(id,focus){
  const pieces=active(),p=pieces.find(p=>p.id===id);
  if(!p)return;
  audio.prepare();
  const blocked=obstruction(board,p,pieces);
  if(blocked){
    syncClock();attempt.chain=0;attempt.errors++;resumeClock();save();renderScore();
    updateMark(id,blocked);
    play('blocked',p);
    flashScore('Salida bloqueada. −'+number(penalty('error',board.pieces.length))+' puntos.',-1);
    return;
  }
  syncClock();
  launch(p);
  const before=scoreNow();
  const now=performance.now();
  attempt.gaps.push(lastStroke===null?650:Math.max(100,Math.min(1800,Math.round(now-lastStroke))));
  lastStroke=now;
  credit(attempt);attempt.v10=true;removed.push(id);clearMark();
  const win=active().length===0;
  attempt.finished=win;
  const priorSolved=state.totals.solved;
  if(win)newRecord=registerResult(state.records,state.totals,recordKey,attempt,board,removed);
  else resumeClock();
  if(win&&state.mode==='classic'&&!state.completed.includes(state.level))state.completed.push(state.level);
  save();render(focus,win);
  if(win){
    const unlocked=palettes.find(p=>p[3]>priorSolved&&p[3]===state.totals.solved);
    $('unlocked').hidden=!unlocked;
    if(unlocked)$('unlocked').textContent='Nueva paleta disponible · '+unlocked[0];
    paint();
    play('win',p);updateChoices();
    say('Tablero despejado. +'+number(Math.max(0,scoreNow()-before))+' puntos.');
    if(menu.open){closeMenu();pendingFocus=true;if(!flights.size)$('advance').focus({preventScroll:true});}
  }
  else {
    play('move',p);
    const gained=scoreNow()-before;
    flashScore('Flecha retirada. +'+number(gained)+' puntos.',gained);
  }
}
art.addEventListener('click',e=>{if(e.target.dataset.piece)remove(Number(e.target.dataset.piece),null);});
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
  syncClock();attempt.chain=0;attempt.hints++;resumeClock();save();renderScore();updateMark(p.id);
  flashScore('Pista: salida libre. −'+number(penalty('hint',board.pieces.length))+' puntos.',-1);
});
$('undo').addEventListener('click',()=>{
  if(!removed.length)return;
  clearFlights();
  syncClock();const before=scoreNow();attempt.chain=0;attempt.factors.pop();attempt.undos++;attempt.finished=false;newRecord=false;resumeClock();
  attempt.gaps.pop();lastStroke=null;
  removed.pop();clearMark();save();render();play('undo');
  flashScore('Flecha recuperada. −'+number(Math.max(0,before-scoreNow()))+' puntos.',-1);
});
$('reset').addEventListener('click',()=>{
  clearFlights();clearTimeout(feedbackTimer);syncClock();removed=[];clearMark();
  const pre11=!board.layout&&(state.mode!=='forms'||names[state.formIndex]==='Órbitas');
  const replaceOld=(board.layout===11||board.layout===12||board.layout===13)&&state.mode!=='forms'&&playKey!=='classic-1';
  if(pre11||replaceOld){
    save();loadBoard();return;
  }
  state.attempts[playKey]=freshAttempt();setupAttempt();
  save();render();
  say(intro());
});
$('sound').addEventListener('click',()=>{
  stopMusic();state.sound=!state.sound;applySettings();save();
  if(state.sound)play('preview');
});
$('volume').addEventListener('input',e=>{
  state.volume=Number(e.target.value);audio.setVolume(state.volume/100);
  if(!state.volume)stopMusic();else refreshListen();
  $('volume-label').textContent=state.volume+'%';save();
});
$('volume').addEventListener('change',()=>{if(replayTimer===null)play('preview');});
$('form-choice').addEventListener('change',e=>{state.formIndex=Number(e.target.value);loadBoard();closeMenu();});
$('remix').addEventListener('click',()=>{
  state.mixes[state.level]=mixTotal();
  loadBoard('Nuevo tablero con '+state.level*3+' flechas.');closeMenu();
});
$('mix').addEventListener('change',e=>{
  state.mixes[state.level]=Number(e.target.value);
  loadBoard();closeMenu();
});
$('level').addEventListener('change',e=>{state.level=Number(e.target.value);loadBoard();closeMenu();});
$('difficulty').addEventListener('change',e=>{state.difficulty=e.target.value;state.freeCount=initialCount(state.difficulty);state.freeRound=1;state.freeSeed++;loadBoard();closeMenu();});
function nextFree(adapt){
  if(adapt&&state.mode==='free'&&attempt.finished)
    state.freeCount=Math.min(MAX_PIECES,board.pieces.length+difficultyStep(attempt,board.pieces.length));
  state.mode='free';state.freeSeed++;state.freeRound++;
}
$('new-puzzle').addEventListener('click',()=>{nextFree(true);loadBoard('Nuevo laberinto.');closeMenu();});
for(const b of root.querySelectorAll('[data-mode]'))b.addEventListener('click',()=>{if(state.mode!==b.dataset.mode){state.mode=b.dataset.mode;loadBoard();closeMenu();}});
for(const [id,prop] of [['contrast','dark'],['large','large']])$(id).addEventListener('click',()=>{if(prop==='dark'&&state.palette===5){state.palette=0;state.dark=false;}else state[prop]=!state[prop];applySettings();save();});
$('advance').addEventListener('click',()=>{
  if(state.mode==='forms'){
    if(state.formIndex<names.length-1)state.formIndex++;
    else state.mode='classic';
  }else if(state.mode==='classic'&&state.level<LEVEL_COUNT)state.level++;
  else if(state.mode==='daily')state.mode='classic';
  else nextFree(true);
  loadBoard();
  const first=cells.querySelector('button');if(first)first.focus({preventScroll:true});
});
applySettings();showLegacyRecords();loadBoard();
// The clock is monotonic while visible. Save regularly and on leaving so
// reloading, changing modes or hiding the tab cannot erase elapsed play.
setInterval(()=>{if(clockStart!==null){checkpoint();renderScore();}},500);
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopMusic();lastStroke=null;}checkpoint();renderScore();});
window.addEventListener('pagehide',()=>{stopMusic();lastStroke=null;syncClock();save();});
window.addEventListener('pageshow',()=>resumeClock());




