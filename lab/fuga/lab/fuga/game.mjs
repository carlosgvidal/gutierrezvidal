import {classic,variant,direction,obstruction,traces,activePieces,available,canDefer,inRoom,isClosed,DIRECTIONS,LEVEL_COUNT} from './engine.mjs?v=3';
import {createSound} from './sound.mjs?v=3';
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
let board,removed=[],playKey,marked=null,markRay=false,markBlocked=false,markProblem=null;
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
const echoes=()=>traces(board,removed);
function clearMark(){marked=null;markRay=false;markBlocked=false;markProblem=null;}
function context(p){
  const d=p?direction(p):DIRECTIONS[0];
  const bends=p?p.cells.slice(2).filter((v,i)=>v[0]!==p.cells[i][0]&&v[1]!==p.cells[i][1]).length:0;
  return {turn:removed.length,level:state.mode==='classic'?state.level:state.mode==='free'?state.freeRound:12,orientation:DIRECTIONS.indexOf(d),bends};
}
function play(event,p){audio.play(event,context(p));}
function intro(){
  if(board.traceDepth&&board.rooms?.length)return 'El recinto sólo se atraviesa desde fuera cuando queda vacío.';
  if(board.traceDepth)return 'La huella bloquea el paso durante la siguiente jugada.';
  return 'Retira las flechas con salida libre.';
}
function afterMove(message){
  if(!active().length)say('Tablero despejado.');
  else if(canDefer(board,removed))say('No queda salida. Disipa las huellas o deshaz.');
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
  for(const [name,cls,prop] of [['contrast','is-dark','dark'],['large','is-large','large'],['motion','is-still','still']]){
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
  if(state.mode==='classic'){playKey='classic-'+state.level;board=classic(state.level);}
  else if(state.mode==='daily'){playKey='daily-'+dateKey();board=variant(playKey,'Normal');}
  else {playKey='free-'+state.difficulty+'-'+state.freeSeed;board=variant(playKey,state.difficulty,state.freeRound);}
  const saved=state.plays[playKey];removed=[];
  if(Array.isArray(saved)){
    for(const id of saved){
      if(id===null&&canDefer(board,removed)){removed.push(null);continue;}
      const p=active().find(p=>p.id===id);
      if(p&&obstruction(board,p,active(),echoes())===null)removed.push(id);
      else break;
    }
  }
  clearMark();
  updateChoices();render();
  afterMove(message||(!removed.length?intro():'Busca una salida libre.'));
  save();
}
function drawRoom(room,pieces){
  const closed=isClosed(room,pieces),blocked=markProblem?.kind==='room'&&markProblem.room===room;
  return svg('rect',{x:room.x*64+4,y:room.y*64+4,width:room.w*64-8,height:room.h*64-8,rx:2,
    class:'fuga-room'+(closed?' is-closed':'')+(blocked?' is-blocked':'')});
}
function drawTrace(p){
  const blocked=markProblem?.kind==='trace'&&markProblem.id===p.id;
  return svg('path',{d:line(p.cells.map(point)),class:'fuga-trace'+(blocked?' is-blocked':'')});
}
function renderArt(){
  const pieces=active();
  art.replaceChildren(...(board.rooms||[]).map(room=>drawRoom(room,pieces)),...echoes().map(drawTrace),...pieces.map(drawPiece));
}
function drawPiece(p){
  const d=direction(p),points=p.cells.map(point),head=points.at(-1);
  const end=[head[0]+d.x*22,head[1]+d.y*22];
  const g=svg('g',{'data-arrow':p.id,class:'fuga-piece'+(marked===p.id?' is-marked'+(markBlocked?' is-blocked':''):'')});
  if(marked===p.id&&markRay){
    const length=64*board.n;
    const rayEnd=[end[0]+d.x*length,end[1]+d.y*length];
    g.append(svg('path',{d:line([end,rayEnd]),class:'fuga-ray'}));
  }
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
  $('undo').disabled=!removed.length;$('hint').disabled=!pieces.length;$('reset').disabled=!removed.length;
  $('win').hidden=pieces.length!==0;
  $('defer').hidden=!canDefer(board,removed);
  const pauses=removed.filter(id=>id===null).length;
  $('win-summary').hidden=!board.traceDepth;
  $('win-summary').textContent=pauses===0?'Sin disipar huellas.':pauses+(pauses===1?' disipación de huellas.':' disipaciones de huellas.');
  if(focus){
    const candidates=focus.kind==='list'?[...list.querySelectorAll('button')]:[...cells.querySelectorAll('button')];
    const next=candidates.find(b=>Number(b.dataset.id)===focus.id)||candidates.find(b=>Number(b.dataset.id)>focus.id)||candidates[0];
    if(next)next.focus({preventScroll:true});else if(!pieces.length)$('advance').focus({preventScroll:true});
  }
}
function updateMark(id,showRay,problem=null){
  marked=id;markRay=showRay;markBlocked=!!problem;markProblem=problem;
  renderArt();
  for(const b of list.querySelectorAll('button'))b.classList.toggle('is-marked',Number(b.dataset.id)===id);
}
function remove(id,focus){
  const pieces=active(),p=pieces.find(p=>p.id===id);
  if(!p)return;
  const blocked=obstruction(board,p,pieces,echoes());
  if(blocked){
    updateMark(id,true,blocked);
    play('blocked',p);
    say(blocked.kind==='trace'?'La huella aún ocupa esa trayectoria.':blocked.kind==='room'?'Vacía el recinto antes de atravesarlo desde fuera.':'Salida bloqueada. Despeja su trayectoria.');
    return;
  }
  const opened=(board.rooms||[]).some(room=>inRoom(p.cells.at(-1),room)&&isClosed(room,pieces)&&!isClosed(room,pieces.filter(q=>q.id!==id)));
  removed.push(id);clearMark();
  const win=active().length===0;
  if(win&&state.mode==='classic'&&!state.completed.includes(state.level))state.completed.push(state.level);
  save();render(focus);
  if(!state.still&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const ghost=drawPiece(p),d=direction(p);
    art.append(ghost);
    if(typeof ghost.animate==='function'){
    const animation=ghost.animate([{opacity:.8,transform:'translate(0,0)'},{opacity:0,transform:'translate('+d.x*22+'px,'+d.y*22+'px)'}],{duration:190,easing:'ease-out'});
    animation.onfinish=()=>ghost.remove();
    }else ghost.remove();
  }
  if(win){
    play('win',p);updateChoices();
    say('Tablero despejado.');
    if(menu.open){closeMenu();$('advance').focus({preventScroll:true});}
  }
  else {play(opened?'room':'move',p);afterMove(opened?'Recinto abierto.':board.traceDepth?'Huella activa.':'Flecha retirada.');}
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
  if(!p){if(canDefer(board,removed))say('Disipa las huellas o deshaz.');return;}updateMark(p.id,true);
  say('La flecha resaltada tiene salida libre.');
});
$('undo').addEventListener('click',()=>{
  if(!removed.length)return;
  const id=removed.pop();clearMark();save();render();play('undo');
  afterMove(id===null?'Disipación deshecha.':'Flecha recuperada.');
});
$('reset').addEventListener('click',()=>{
  removed=[];clearMark();save();render();
  say(intro());
});
$('defer').addEventListener('click',()=>{
  if(!canDefer(board,removed))return;
  removed.push(null);clearMark();save();render();play('defer');
  afterMove('Las huellas se han disipado.');
  const first=cells.querySelector('button');if(first)first.focus({preventScroll:true});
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
for(const [id,prop] of [['contrast','dark'],['large','large'],['motion','still']])$(id).addEventListener('click',()=>{state[prop]=!state[prop];applySettings();save();});
$('advance').addEventListener('click',()=>{
  if(state.mode==='classic'&&state.level<LEVEL_COUNT)state.level++;
  else if(state.mode==='daily')state.mode='classic';
  else {if(state.mode==='free')state.freeRound++;state.mode='free';state.freeSeed++;}
  loadBoard();
  const first=cells.querySelector('button');if(first)first.focus({preventScroll:true});
});
applySettings();loadBoard();

