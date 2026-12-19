import {classic,variant,direction,blocker,LEVEL_COUNT} from './engine.mjs';
const $=id=>document.getElementById(id);
const root=$('fuga'), cells=$('cells'), art=$('art'), status=$('status'), list=$('piece-list');
const KEY='gv-fuga-v1';
const defaults={mode:'classic',level:1,difficulty:'Normal',freeSeed:1,dark:false,large:false,still:false,plays:{},completed:[]};
function load(){
  try {const s=JSON.parse(localStorage.getItem(KEY)||'null');return s&&typeof s==='object'?{...defaults,...s}:JSON.parse(JSON.stringify(defaults));}
  catch {return JSON.parse(JSON.stringify(defaults));}
}
let state=load();
if(!['classic','daily','free'].includes(state.mode))state.mode='classic';
if(!Number.isInteger(state.level)||state.level<1||state.level>LEVEL_COUNT)state.level=1;
if(!['Fácil','Normal','Difícil'].includes(state.difficulty))state.difficulty='Normal';
if(!Number.isInteger(state.freeSeed)||state.freeSeed<1)state.freeSeed=1;
if(!state.plays||typeof state.plays!=='object')state.plays={};
if(!Array.isArray(state.completed))state.completed=[];
let board,removed=[],playKey,marked=null,markRay=false;
function save(){
  state.plays[playKey]=removed.slice();
  try {localStorage.setItem(KEY,JSON.stringify(state));} catch {}
}
const dateKey=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const active=()=>board.pieces.filter(p=>!removed.includes(p.id));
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
  return 'Flecha '+p.id+', hacia '+d.name+'. Punta: fila '+(y+1)+', columna '+(x+1)+'. Trayectoria desde el inicio: '+p.cells.map(([cx,cy])=>'fila '+(cy+1)+', columna '+(cx+1)).join('; ')+'.';
}
function applySettings(){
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
  $('mode-label').textContent=({classic:'Niveles',daily:'Reto diario',free:'Infinito'})[state.mode];
  $('level-title').textContent=state.mode==='classic'?'Nivel '+state.level:state.mode==='daily'?new Intl.DateTimeFormat('es-MX',{dateStyle:'medium'}).format(new Date()):'Laberinto '+state.freeSeed;
  $('advance').textContent=state.mode==='classic'&&state.level<LEVEL_COUNT?'Siguiente nivel →':state.mode==='daily'?'Jugar nivel clásico': 'Nuevo laberinto →';
}
function loadBoard(message){
  if(state.mode==='classic'){playKey='classic-'+state.level;board=classic(state.level);}
  else if(state.mode==='daily'){playKey='daily-'+dateKey();board=variant(playKey,'Normal');}
  else {playKey='free-'+state.difficulty+'-'+state.freeSeed;board=variant(playKey,state.difficulty);}
  const saved=state.plays[playKey];removed=[];
  if(Array.isArray(saved)){
    for(const id of saved){
      const p=active().find(p=>p.id===id);
      if(p&&blocker(p,active(),board.n)===null)removed.push(id);
      else break;
    }
  }
  marked=null;markRay=false;
  updateChoices();render();
  status.textContent=message||(!active().length?'Tablero despejado.':'Busca una flecha con la salida libre.');
  save();
}
function drawPiece(p){
  const d=direction(p),points=p.cells.map(point),head=points.at(-1),tail=points[0];
  const end=[head[0]+d.x*12,head[1]+d.y*12];
  const g=svg('g',{'data-arrow':p.id,class:'fuga-piece'+(marked===p.id?' is-marked':'')});
  if(marked===p.id&&markRay){
    const length=64*board.n;
    const rayEnd=[end[0]+d.x*length,end[1]+d.y*length];
    g.append(svg('path',{d:line([end,rayEnd]),class:'fuga-ray'}));
  }
  g.append(svg('path',{d:line([...points.slice(0,-1),end]),class:'fuga-stroke'}));
  const back=[end[0]-d.x*14,end[1]-d.y*14],a=[back[0]+d.y*12,back[1]-d.x*12],b=[back[0]-d.y*12,back[1]+d.x*12];
  g.append(svg('path',{d:line([a,end,b]),class:'fuga-tip'}));
  g.append(svg('circle',{cx:tail[0],cy:tail[1],r:16,class:'fuga-tail'}));
  g.append(svg('text',{x:tail[0],y:tail[1],class:'fuga-id'},p.id));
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
    art.append(drawPiece(p));
    const b=document.createElement('button');b.type='button';b.dataset.id=p.id;
    b.textContent=p.id+' '+direction(p).symbol+' · '+direction(p).name+' · fila '+(p.cells.at(-1)[1]+1)+', columna '+(p.cells.at(-1)[0]+1);
    b.setAttribute('aria-label',describe(p));
    if(marked===p.id)b.classList.add('is-marked');
    list.append(b);
  }
  $('remaining').textContent=pieces.length+' '+(pieces.length===1?'flecha':'flechas');
  $('progress').max=board.pieces.length;$('progress').value=removed.length;
  $('undo').disabled=!removed.length;$('hint').disabled=!pieces.length;$('reset').disabled=!removed.length;
  $('win').hidden=pieces.length!==0;
  if(focus){
    const candidates=focus.kind==='list'?[...list.querySelectorAll('button')]:[...cells.querySelectorAll('button')];
    const next=candidates.find(b=>Number(b.dataset.id)===focus.id)||candidates.find(b=>Number(b.dataset.id)>focus.id)||candidates[0];
    if(next)next.focus({preventScroll:true});else if(!pieces.length)$('advance').focus({preventScroll:true});
  }
}
function updateMark(id,showRay){
  marked=id;markRay=showRay;
  art.replaceChildren(...active().map(drawPiece));
  for(const b of list.querySelectorAll('button'))b.classList.toggle('is-marked',Number(b.dataset.id)===id);
}
function remove(id,focus){
  const pieces=active(),p=pieces.find(p=>p.id===id);
  if(!p)return;
  const blocked=blocker(p,pieces,board.n);
  if(blocked!==null){
    updateMark(id,true);
    status.textContent='La flecha '+id+' está bloqueada por la '+blocked+'. Prueba con otra.';
    return;
  }
  removed.push(id);marked=null;markRay=false;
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
  if(win){updateChoices();status.textContent='¡Tablero despejado!';}
  else status.textContent='Flecha '+id+' retirada. '+active().length+' por retirar.';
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
  const pieces=active(),p=pieces.find(p=>blocker(p,pieces,board.n)===null);
  if(!p)return;updateMark(p.id,true);
  status.textContent='Pista: la flecha '+p.id+' tiene libre su salida hacia '+direction(p).name+'.';
});
$('undo').addEventListener('click',()=>{
  if(!removed.length)return;
  const id=removed.pop();marked=null;markRay=false;save();render();
  status.textContent='Flecha '+id+' recuperada.';
});
$('reset').addEventListener('click',()=>{
  removed=[];marked=null;markRay=false;save();render();
  status.textContent='Laberinto reiniciado.';
});
$('level').addEventListener('change',e=>{state.level=Number(e.target.value);loadBoard();});
$('difficulty').addEventListener('change',e=>{state.difficulty=e.target.value;loadBoard();});
$('new-puzzle').addEventListener('click',()=>{state.freeSeed++;loadBoard('Nuevo laberinto.');});
for(const b of root.querySelectorAll('[data-mode]'))b.addEventListener('click',()=>{if(state.mode!==b.dataset.mode){state.mode=b.dataset.mode;loadBoard();}});
for(const [id,prop] of [['contrast','dark'],['large','large'],['motion','still']])$(id).addEventListener('click',()=>{state[prop]=!state[prop];applySettings();save();});
$('advance').addEventListener('click',()=>{
  if(state.mode==='classic'&&state.level<LEVEL_COUNT)state.level++;
  else if(state.mode==='daily')state.mode='classic';
  else {state.mode='free';state.freeSeed++;}
  loadBoard('Nuevo tablero. Busca una salida libre.');
  const first=cells.querySelector('button');if(first)first.focus({preventScroll:true});
});
applySettings();loadBoard();
