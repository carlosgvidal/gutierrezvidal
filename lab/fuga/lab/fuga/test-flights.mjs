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
let now=0,tick;
Object.defineProperty(globalThis,'performance',{value:{now:()=>now}, configurable:true});
globalThis.document={getElementById:$,createElement:t=>new El(t),createElementNS:(ns,t)=>new El(t),hidden:false,events:{},addEventListener(k,fn){this.events[k]=fn;}};
globalThis.window={addEventListener(){}};
globalThis.matchMedia=()=>({matches:false});
globalThis.requestAnimationFrame=fn=>queueMicrotask(()=>{now+=100;fn(now)});
globalThis.setInterval=fn=>{tick=fn;};
let old={mode:'classic',level:1,freeRound:1,freeSeed:1,difficulty:'Normal',records:{'classic-1':{score:10000,elapsed:1000}},totals:{solved:1,perfect:1}};
let db={'gv-fuga-v3':JSON.stringify(old)};globalThis.localStorage={getItem:k=>db[k]??null,setItem:(k,v)=>{db[k]=v;}};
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
assert.equal(flights(),0);assert.deepEqual(state().plays['classic-1'],[2]);
tap(1);$('reset').events.click();run();assert.equal(flights(),0);assert.equal($('score').textContent,'0');
tap(2);tap(1);tap(3);
assert.equal(flights(),3);assert.equal($('win').hidden,true);
assert.equal(state().totals.solved,1);
run();assert.equal($('win').hidden,false);assert.equal(flights(),0);
$('reset').events.click();tap(2);
$('level').events.change({target:{value:6}});run();
assert.equal($('remaining').textContent,'18 flechas');
assert.equal($('win').hidden,true);
globalThis.matchMedia=()=>({matches:true});
tap(1);assert.equal(flights(),0);
assert.equal($('remaining').textContent,'17 flechas');
console.log('Concurrent exits, duplicate, undo, restart, finish, board switch, reduced motion OK');
