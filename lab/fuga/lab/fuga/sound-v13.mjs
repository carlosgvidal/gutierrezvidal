// A shared pentatonic tuning keeps overlapping phrases consonant.
const voices={
  direccion:  {beat:.092,decay:.54,shift:0},
  inscripcion:{beat:.145,decay:1.24,shift:-5},
  fractura:   {beat:.077,decay:.32,shift:2},
  serie:      {beat:.122,decay:.58,shift:5},
  suspension: {beat:.21,decay:1.48,shift:0},
  deriva:     {beat:.154,decay:1.04,shift:-3}
};
// EVA 13.2, DMMS material spectra: frequency ratio, level, relative duration.
const materials={
  felt:[[1,.90,1.10],[2,.33,.70],[3,.17,.49],[4,.12,.33],[5,.07,.25],[6,.045,.19],[8,.018,.11]],
  tine:[[1,.86,1.05],[2.012,.22,.50],[3.93,.13,.30],[6.12,.045,.20],[8.23,.018,.11]],
  metal:[[1,.74,.80],[1.52,.18,.56],[2.02,.23,.45],[2.67,.13,.35],[4.13,.07,.20],[5.46,.025,.11]],
  bar:[[1,.87,1.08],[3.98,.17,.40],[9.84,.035,.18]],
  bow:[[1,.80,1.18],[2,.45,.96],[3,.28,.74],[4,.19,.53],[5,.12,.38],[6,.09,.25],[7,.06,.18]],
  field:[[1,.80,1.02],[1.013,.18,.87],[1.502,.13,.56],[2.017,.065,.36]]
};
const patterns={
  direccion:[0,7,12,19,12],inscripcion:[0,5,10,15,10],
  fractura:[0,3,10,7,12],serie:[0,3,7,10,7,3,12,10],
  suspension:[0,7,12,7,19],deriva:[0,7,14,17,14,7]
};
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const pitch=d=>12*Math.floor(d/5)+[0,2,4,7,9][(d%5+5)%5];

// Rebuild from successful strokes only. Reversing a move reverses its harmony.
export function compose(strokes,total){
  let center=0,previous,first;
  return strokes.map((s,i)=>{
    const density=(total-i)/total;
    const degree=Math.round((s.x-2*s.y)*4/Math.max(1,s.size-1))+2+[0,-1,1,2][s.orientation];
    if(i && (density>.25 || i%3===0)){
      const step=Math.sign(degree-previous.degree);
      center=clamp(center+(step||-Math.sign(center)),-2,3);
    }
    const context={...s,turn:i,degree,center,density,previous,first};
    const notes=score(i+1===total?'win':'move',context);
    previous={degree,midi:notes[0].midi,timbre:notes[0].timbre};
    first??=previous;
    return {gap:s.gap,notes};
  });
}

export function score(event,{family='direccion',keyShift=0,pace=1,space=0,turn=0,
  orientation=0,bends=0,length=2,curve=false,degree=0,center=0,density=1,
  previous,first,gap=650}={}){
  const v=voices[family]||voices.direccion;
  const root=52+keyShift+v.shift;
  if(event==='blocked'||event==='undo')return [2,0].map((d,i)=>({
    midi:root+pitch(d)-(event==='blocked'?12:5),amp:.095,at:.068*i,decay:.27,timbre:'bar'}));
  const base=root+pitch(degree+center);
  const pattern=patterns[family]||patterns.direccion;
  const sign=orientation===0||orientation===3?1:-1;
  const count=event==='preview'?3:Math.min(pattern.length,1+Math.floor(length/4)+(curve?1:0));
  const beat=v.beat*pace*(1+space*.45)*clamp(gap/650,.68,1.38);
  const decay=curve?1.65+v.decay*.35:bends?Math.min(.49,v.decay):v.decay;
  const instrument={direccion:'felt',inscripcion:'bow',fractura:'metal',serie:'tine',suspension:'field',deriva:'felt'};
  const timbre=curve?'tine':bends?'metal':instrument[family]||'felt';
  const notes=[];
  for(let i=0;i<count;i++){
    const rest=(family==='fractura'&&i>=2?1:0)+(i>=2?space:0);
    const accent=(i+turn*3)%8;
    notes.push({midi:base+sign*pattern[i],at:(i+rest+(accent===2?.18:0))*beat,
      amp:(accent===0||accent===3?.17:.13)/(1+i*.46),decay,timbre,
      attack:curve?.048:timbre==='bow'?.075:.008});
  }
  if(previous&&density>.25){
    notes.push({midi:previous.midi-12,at:beat*1.5,amp:.064*density,decay:.88,timbre:'field'});
    if((family==='serie'||family==='fractura')&&gap<800&&turn%4!==3)
      notes.push({midi:root-12+pitch(center),at:beat*3,amp:.07,decay:.24,timbre:'bar'});
  }
  if(event==='win'){
    const at=Math.max(...notes.map(n=>n.at))+beat;
    const home=first?.midi??base;
    for(const [i,midi] of [base-12,home+7,home+12,home].entries())
      notes.push({midi,at:at+i*.145,amp:.095,decay:1.5,timbre:i===3?first?.timbre||timbre:'field'});
  }
  return notes;
}
export function createSound() {
  let ctx,master,compressor,volume=.9,enabled=true;
  const active=new Set();
  let generation=0;
  function clear(){
    generation++;
    if(!ctx)return;
    const now=ctx.currentTime;
    for(const {osc,gain} of active){
      if(gain.gain.cancelAndHoldAtTime)gain.gain.cancelAndHoldAtTime(now);
      else{const value=gain.gain.value;gain.gain.cancelScheduledValues(now);gain.gain.setValueAtTime(value,now);}
      gain.gain.setTargetAtTime(.0001,now,.009);
      osc.stop(now+.04);
    }
    active.clear();
  }
  function init(){
    if(ctx)return ctx;
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Audio)return null;
    ctx=new Audio();
    master=ctx.createGain();master.gain.value=enabled?volume:0;
    compressor=ctx.createDynamicsCompressor();
    compressor.threshold.value=-11;compressor.knee.value=12;compressor.ratio.value=5;
    compressor.attack.value=.003;compressor.release.value=.16;
    compressor.connect(master);master.connect(ctx.destination);
    return ctx;
  }
  function setEnabled(value){
    enabled=!!value;
    if(!enabled)clear();
    if(ctx&&master)master.gain.setTargetAtTime(enabled?volume:0,ctx.currentTime,.02);
  }
  function setVolume(value){
    volume=Math.max(0,Math.min(1,Number(value)||0));
    if(ctx&&master)master.gain.setTargetAtTime(enabled?volume:0,ctx.currentTime,.02);
  }
  function note(spec,start){
    const time=start+spec.at,hz=440*2**((spec.midi-69)/12);
    for(const [ratio,weight,length] of materials[spec.timbre]||materials.felt){
      const osc=ctx.createOscillator(),gain=ctx.createGain(),end=time+Math.max(.04,spec.decay*length);
      osc.type="sine";osc.frequency.value=hz*ratio;
      gain.gain.value=.0001;
      gain.gain.setValueAtTime(.0001,time);
      gain.gain.exponentialRampToValueAtTime(Math.max(.0002,spec.amp*weight),time+Math.min(spec.attack||.011,(end-time)*.5));
      gain.gain.exponentialRampToValueAtTime(.0001,end);
      osc.connect(gain);gain.connect(compressor);osc.start(time);osc.stop(end+.015);
      const voice={osc,gain};active.add(voice);
      osc.onended=()=>{active.delete(voice);osc.disconnect();gain.disconnect();};
    }
  }
  function play(event,context={}){
    if(!enabled||volume===0)return;
    try{
      if(!init())return;
      const ticket=generation;
      const schedule=()=>{if(ticket===generation&&enabled&&ctx.state==='running'){
        const start=ctx.currentTime+.012;
        for(const spec of Array.isArray(event)?event:score(event,context))note(spec,start);
      }};
      if(ctx.state==='running')schedule();
      else ctx.resume().then(schedule).catch(()=>{});
    }catch{/* Audio should never interrupt a puzzle. */}
  }
  function prepare(){
    try {if(enabled&&volume>0&&init()&&ctx.state==='suspended')ctx.resume().catch(()=>{});} catch {}
  }
  return {play,clear,prepare,setEnabled,setVolume};
}

