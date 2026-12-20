import assert from 'node:assert/strict';
// DOM/event integration, with deterministic visibility and clock.
class El {
 remove(){const art=$("art");art.children=art.children.filter(node=>node!==this);}
 constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.events={};this.attrs={};this.style={setProperty(){}};this.classList={toggle(){},add(){},remove(){const art=$("art");art.children=art.children.filter(node=>node!==this);}};this.disabled=false;this.hidden=false;this.textContent='';}
 append(...x){this.children.push(...x);}
 replaceChildren(...x){this.children=x;}
 setAttribute(k,v){this.attrs[k]=String(v);}
 addEventListener(k,fn){this.events[k]=fn;}
 focus(){}
 showModal(){this.open=true;}
 close(){this.open=false;}
 querySelectorAll(selector){let all=this.children.flatMap(x=>[x,...x.querySelectorAll('*')]);return selector==='*'?all:all.filter(x=>selector==='button'?x.tagName==='button':selector==='[data-mode]'?x.dataset.mode:selector==='button,select,input'?['button','select','input'].includes(x.tagName):false);}
 querySelector(s){if(s.startsWith('[data-arrow=')){let id=s.match(/"([^"]+)"/)[1];return this.children.find(x=>x.attrs['data-arrow']===id);}return this.querySelectorAll(s)[0];}
}
const ids={};const $=id=>ids[id]??=new El();
const root=$('fuga');for(const id of ['cells','art','piece-list','options','menu','hint','undo','reset','advance','sound','contrast','large','level','difficulty','volume','new-puzzle','close-menu'])root.append($(id));
for(const id of ['menu','hint','undo','reset','advance','sound','contrast','large','new-puzzle','close-menu'])$(id).tagName='button';
const freeMode=new El('button');freeMode.dataset.mode='free';root.append(freeMode);
const formsMode=new El("button");formsMode.dataset.mode="forms";root.append(formsMode);
const dailyMode=new El('button');dailyMode.dataset.mode='daily';root.append(dailyMode);
const levelsMode=new El('button');levelsMode.dataset.mode='classic';root.append(levelsMode);
let now=0,tick;
Object.defineProperty(globalThis,'performance',{value:{now:()=>now}, configurable:true});
globalThis.document={getElementById:$,createElement:t=>new El(t),createElementNS:(ns,t)=>new El(t),hidden:false,events:{},addEventListener(k,fn){this.events[k]=fn;}};
globalThis.window={addEventListener(){}};
globalThis.matchMedia=()=>({matches:false});
globalThis.requestAnimationFrame=fn=>queueMicrotask(()=>{now+=100;fn(now)});
globalThis.setInterval=fn=>{tick=fn;};
let old={mode:'classic',level:1,freeRound:1,freeSeed:1,difficulty:'Normal',records:{'classic-1':{score:10000,elapsed:1000}},totals:{solved:1,perfect:1}};
let db={'gv-fuga-v3':JSON.stringify(old)};globalThis.localStorage={getItem:k=>db[k]??null,setItem:(k,v)=>{db[k]=v;}};
const tones=[],stops=[];
const param=()=>({value:0,setValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){},exponentialRampToValueAtTime(){}});
let audioClock=0;
globalThis.AudioContext=class {
  state='running';get currentTime(){return audioClock;}
  createGain(){return {gain:param(),connect(){}};}
  createDynamicsCompressor(){return {threshold:{},knee:{},ratio:{},attack:{},release:{},connect(){}};}
  createBuffer(_,count){const data=new Float32Array(count);return {duration:count/24000,getChannelData:()=>data};}
  createBufferSource(){return {connect(){},start(t){const data=this.buffer.getChannelData(0);tones.push([data.reduce((sum,v)=>sum+v*v,0),t]);},stop(t){stops.push(t);}};}
};
const {readFileSync}=await import('node:fs');
const markup=readFileSync(new URL('../fuga.html',import.meta.url),'utf8');
assert.doesNotMatch(markup,/fuga-back|sistema\.html|infinito|siguiente tablero/i);
assert.match(markup,/<summary>Detalles<span/);
assert.match(markup,/id="listen"[\s\S]*class="play"[\s\S]*id="listen-label">Escuchar/);
const nextLabel=markup.match(/id="advance">([^<]+)/)[1].trim();
assert.equal(nextLabel,'Siguiente');
$('advance').textContent=nextLabel;
await import('./game-v13.mjs');
const state=()=>JSON.parse(db['gv-fuga-v9']);
let queue=[];
globalThis.requestAnimationFrame=f=>queue.push(f);
const run=()=>{now+=1000;queue.splice(0).forEach(f=>f(now));};
const tap=id=>$('cells').events.click({target:{closest:()=>({dataset:{piece:String(id)}})},detail:1});
const flights=()=>$('art').children.filter(g=>g.attrs['data-flight']).length;
tap(2);tap(2);tap(1);assert.equal(flights(),2);
assert.deepEqual(state().plays['classic-1'],[2,1]);
$('undo').events.click();run();
assert.equal(flights(),0);assert.deepEqual(state().plays['classic-1'],[2]);assert.equal(state().attempts['classic-1'].gaps.length,1);
tap(1);$('reset').events.click();$('restart-yes').events.click();run();assert.equal(flights(),0);assert.equal($('score').textContent,'0');
const gaps=()=>state().attempts['classic-1'].gaps;
assert.deepEqual(gaps(),[]);
tap(1);
assert.deepEqual(gaps(),[]);
tones.length=0;
tap(2);now+=310;tap(1);
$('menu').events.click();now+=9000;$('close-menu').events.click();
now+=7600;tap(3);
assert.deepEqual(gaps(),[650,310,7600]);
assert.equal(flights(),3);assert.equal($('win').hidden,true);
assert.equal(state().totals.solved,1);
run();assert.equal($('win').hidden,false);assert.equal(flights(),0);
assert.equal($('result-more').open,false);
assert.ok($('result-controls').children.includes($('undo')));
assert.ok($('final-score').textContent.endsWith(' puntos'));
const live=tones.splice(0);
assert.ok(live.length>0 && live.every(([f,t])=>f>0 && t>=0));
await import('./game-v13.mjs?reloaded');
const originalTimeout=globalThis.setTimeout;
let scheduled;
globalThis.setTimeout=(fn,delay)=>scheduled={fn,delay};
$('listen').events.click();
assert.equal($('listen-label').textContent,'Detener');assert.equal($('listen').attrs['aria-pressed'],'true');
for(const delay of [310,7600]){
  assert.equal(scheduled.delay,delay);
  now+=delay;scheduled.fn();
}
globalThis.setTimeout=originalTimeout;
assert.deepEqual(tones,live);
document.hidden=true;document.events.visibilitychange();
assert.equal($('listen-label').textContent,'Escuchar');
document.hidden=false;document.events.visibilitychange();
$('listen').events.click();$('listen').events.click();
assert.equal($('listen-label').textContent,'Escuchar');
$('reset').events.click();tap(2);
$('level').events.change({target:{value:6}});run();
assert.equal($('remaining').textContent,'18 flechas');
assert.equal($('win').hidden,true);
globalThis.matchMedia=()=>({matches:true});
tap(1);assert.equal(flights(),0);
assert.equal($('remaining').textContent,'17 flechas');
console.log('Concurrent exits, duplicate, undo, restart, finish, board switch, reduced motion OK');

// A repeated request does not spend another hint or reset the clock.
const current=()=>state().attempts['classic-6'];
$('hint').events.click();$('hint').events.click();
assert.equal(current().hints,1);
$('menu').events.click();
const elapsed=current().elapsed;
now+=9000;tick();
$('close-menu').events.click();tick();
assert.equal(current().elapsed,elapsed);
$('reset').events.click();
assert.equal($('restart-choice').hidden,false);
$('restart-no').events.click();
assert.equal($('restart-choice').hidden,true);
assert.equal(current().hints,1);
assert.equal(state().plays['classic-6'].length,1);
$('reset').events.click();$('restart-yes').events.click();
assert.equal(current().hints,0);
assert.equal(state().plays['classic-6'].length,0);
const boardEvents=$('board').events;
$('art').getBoundingClientRect=()=>({left:0,top:0,width:350});
const touch={pointerType:'touch',pointerId:9,isPrimary:true,clientX:40,clientY:60};
boardEvents.pointerdown(touch);
boardEvents.pointermove({...touch,clientX:80});
boardEvents.pointerup(touch);
boardEvents.pointerdown(touch);boardEvents.pointercancel(touch);boardEvents.pointerup(touch);
assert.equal(current().errors,0);
assert.equal(state().plays['classic-6'].length,0);
let stopped=false;
boardEvents.click({detail:1,pointerType:'touch',stopPropagation(){stopped=true;}});
assert.ok(stopped);
console.log('Pause, single hint charge, restart, drag and synthetic click OK');
const {layout}=await import('./composition.mjs');
const {choices}=await import('./remix.mjs');
const example=layout(18,'level6'),done=[];
for(let i=0;i<2;i++){
  const piece=choices(example,done)[0];
  const [x,y]=piece.cells.at(-1);
  const event={...touch,clientX:(x+.5)*350/example.n,clientY:(y+.5)*350/example.n};
  boardEvents.pointerdown(event);
  boardEvents.pointerup({...event,clientY:event.clientY+2});
  done.push(piece.id);
  assert.deepEqual(state().plays['classic-6'],done);
  now+=5300;
}
assert.equal(current().gaps[1],5300);
console.log('Finger movement, successful taps and performed pauses OK');

// The primary action keeps its label even at the end of a sequence.
const checkNext=()=>assert.equal($('advance').textContent,'Siguiente');
checkNext();
$('level').events.change({target:{value:20}});checkNext();
function finishBoard(count,seed){
  const b=layout(count,seed),history=[];
  while(history.length<count){
    const id=choices(b,history)[0].id;
    tap(id);history.push(id);
  }
  assert.equal($('win').hidden,false);
}
$('sound').events.click();
for(const level of [20,21]){
  assert.equal($('remaining').textContent,level*3+' flechas');
  finishBoard(level*3,'level'+level);
  $('advance').events.click();checkNext();
  assert.equal(state().mode,'classic');
  assert.equal(state().level,level+1);
}
assert.equal($('remaining').textContent,'66 flechas');
const first22=choices(layout(66,'level22'),[])[0].id;
tap(first22);
await import('./game-v13.mjs?resume22');
assert.equal(state().level,22);
assert.deepEqual(state().plays['classic-22'],[first22]);
assert.equal($('remaining').textContent,'65 flechas');
assert.equal($('level').children.length,22);
freeMode.events.click();
assert.equal(state().mode,'free');
assert.match($('level-title').textContent,/^Ronda /);
const round=state().freeRound;
$('advance').events.click();checkNext();
assert.equal(state().freeRound,round+1);
dailyMode.events.click();checkNext();assert.equal(state().mode,'daily');
$('advance').events.click();checkNext();assert.equal(state().mode,'classic');
formsMode.events.click();checkNext();
$('advance').events.click();checkNext();assert.equal(state().formIndex,1);
$('form-choice').events.change({target:{value:5}});checkNext();
$('advance').events.click();checkNext();assert.equal(state().mode,'classic');
console.log('Four modes, final levels, playback and disclosure labels OK');

// Pending attacks must not exhaust the live voice budget.
const {createSound,compose}=await import('./sound-v13.mjs');
const synth=createSound();
stops.length=0;
const note={midi:60,amp:.1,decay:.2,timbre:'felt'};
synth.play(Array.from({length:15},(_,i)=>({...note,at:i*.3,role:'answer'})));
assert.equal(stops.length,0);
synth.clear();
assert.equal(stops.length,15);
const passage=gap=>compose(Array.from({length:30},(_,i)=>({
  x:1,y:2,size:8,length:16,bends:1,orientation:i%4,family:'suspension',
  gap:i?gap:650,space:.3
})),30);
const signature=gap=>passage(gap).map(p=>p.notes.map(n=>[n.role,n.midi]));
assert.deepEqual(signature(479),signature(480));
assert.equal(passage(479)[3].gap,479);
console.log('Pending voices and stable orchestration at 479–480 ms OK');

const saved60={...state(),mode:'free',difficulty:'Normal',freeCount:60,freeSeed:90,freeRound:26,sound:false};
db['gv-fuga-v9']=JSON.stringify(saved60);
await import('./game-v13.mjs?free60');
assert.equal($('remaining').textContent,'60 flechas');
finishBoard(60,'free-Normal-90');
const solved60=state();
for(const [errors,expected] of [[20,61],[1,63],[0,65]]){
  solved60.attempts['free-Normal-90'].errors=errors;
  db['gv-fuga-v9']=JSON.stringify(solved60);
  await import('./game-v13.mjs?step'+expected);
  $('advance').events.click();
  assert.equal(state().freeCount,expected);
  assert.equal(state().freeRound,27);
  await import('./game-v13.mjs?resume'+expected);
  assert.equal($('remaining').textContent,expected+' flechas');
  assert.deepEqual(state().plays['classic-22'],[first22]);
}
console.log('Levels 20–22, partial save, free 60 → 61/63/65 and reload OK');

// A saved v16 board must retain its paths; a fresh attempt uses the new tiling.
const resume=state(),oldBoard=layout(18,'level6',16);
const savedIds=[choices(oldBoard,[])[0].id];
resume.mode='classic';resume.level=6;resume.plays['classic-6']=savedIds;
resume.attempts['classic-6']={layout:16,gaps:[650]};
db['gv-fuga-v9']=JSON.stringify(resume);
await import('./game-v13.mjs?legacy16');
assert.deepEqual(state().plays['classic-6'],savedIds);
assert.equal(current().layout,16);
$('reset').events.click();$('restart-yes').events.click();
assert.equal(current().layout,25);
assert.equal($('remaining').textContent,'18 flechas');
console.log('Saved geometry and full restart OK');
for(const version of [22,23,24]){
  const legacy=layout(18,'level6',version);
  const moves=[choices(legacy,[])[0].id];
  moves.push(choices(legacy,moves)[0].id);
  resume.plays['classic-6']=moves;
  resume.attempts['classic-6']={layout:version,gaps:[650,800]};
  db['gv-fuga-v9']=JSON.stringify(resume);
  await import('./game-v13.mjs?legacy'+version);
  assert.deepEqual(state().plays['classic-6'],moves);
  assert.equal(current().layout,version);
  $('reset').events.click();$('restart-yes').events.click();
  assert.equal(current().layout,25);
}

// Repeated pitches tie. A change of pitch fades only the previous voice.
const legato=createSound();
const hold={role:'continuity',timbre:'organ',midi:48,decay:3.6,amp:.07,at:0};
tones.length=0;stops.length=0;
legato.play([hold]);legato.play([hold]);
assert.equal(tones.length,1);
legato.play('blocked');
assert.equal(stops.length,0);
legato.play([{...hold,midi:50}]);
assert.equal(stops.length,1);
assert.ok(stops[0]>.5&&stops[0]<.7);
legato.clear();
console.log('Ties, crossfades and blocked taps OK');

// 1.15 s at 110 Hz is 126.5 periods. The next sustain must not start
// in phase opposition, and the main attack must stay on the gesture.
tones.length=0;
const repeated={...hold,midi:45,timbre:'phase'};
legato.play([repeated]);
audioClock=1.15;
legato.play([{...note,at:0},repeated]);
assert.equal(tones.length,3);
assert.ok(Math.abs(tones[1][1]-tones[0][1]-audioClock)<1e-6);
assert.ok(Math.abs((tones[2][1]-tones[0][1])*110-127)<1e-6);
legato.clear();
console.log('Same-pitch sustain renewal and independent attacks OK');
