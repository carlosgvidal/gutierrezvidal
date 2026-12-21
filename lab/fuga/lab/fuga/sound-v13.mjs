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
  pluck:[[1,.76,1.20],[2,.39,.75],[3,.23,.52],[4,.14,.36],[5,.10,.24],[6,.055,.18]],
  organ:[[1,.65,1.15],[2,.45,1],[3,.27,.85],[4,.14,.75],[6,.10,.60]],
  reed:[[1,.76,1.16],[2,.42,.81],[3,.30,.60],[4,.17,.45],[5,.095,.27],[6,.04,.16]],
  phase:[[1,.66,.82],[1.012,.21,.66],[2.018,.29,.59],[3.03,.15,.41],[4.14,.065,.25]],
  choir:[[1,.52,1.2],[1.006,.29,1.16],[2.002,.19,.85],[2.018,.15,.71],[3.01,.10,.48]],
  vibra:[[1,.65,1.25],[3.996,.44,.76],[9.84,.22,.36],[15.96,.075,.18]],
  bass:[[1,.85,.88],[2,.23,.41],[3,.12,.28]],
  clay:[[1,.81,.66],[1.53,.32,.45],[2.44,.22,.24]],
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

// One stroke opens a short bar. Only the player advances the form.
// The answering part has its own 16-step rhythm and melodic cell.
const parts={
  direccion:{answer:'pluck',bed:'organ',chord:[0,7,12],cell:[0,2,1,-1]},
  inscripcion:{answer:'reed',bed:'choir',chord:[0,5,10],cell:[0,-1,2,1]},
  fractura:{answer:'bar',bed:'phase',chord:[0,3,7],cell:[0,3,-2,1]},
  serie:{answer:'vibra',bed:'organ',chord:[0,7,10],cell:[0,1,3,2]},
  suspension:{answer:'phase',bed:'choir',chord:[0,7,12],cell:[0,-2,1,0]},
  deriva:{answer:'vibra',bed:'bow',chord:[0,5,10],cell:[0,2,-1,1]}
};
// A section takes its theme from moves already heard. No transport runs
// between gestures. The same prefix always yields the same score.
const modes={
  direccion:[0,2,4,7,9],inscripcion:[0,2,3,5,7,8,10],
  fractura:[0,1,5,7,8],serie:[0,2,3,5,7,9,10],
  suspension:[0,2,5,7,10],deriva:[0,2,3,7,9]
};
const chairs={
  direccion:['felt','reed','pluck','organ','tine'],
  inscripcion:['bow','felt','reed','choir','pluck'],
  fractura:['metal','phase','bar','reed','tine'],
  serie:['tine','pluck','vibra','organ','felt'],
  suspension:['field','vibra','phase','choir','bow'],
  deriva:['vibra','bow','felt','reed','field']
};
const sustained=new Set(['bow','choir','phase','organ','reed','field']);
function near(midi,target,lo,hi){
  while(midi<lo)midi+=12;
  while(midi>hi)midi-=12;
  if(midi+12<=hi&&midi<target-6)midi+=12;
  if(midi-12>=lo&&midi>target+6)midi-=12;
  return midi;
}
function degreeOf(s){
  return Math.round((s.x-2*s.y)*4/Math.max(1,s.size-1))+2+[0,-1,1,2][s.orientation];
}
const meters=[[0,4,8,12,16],[0,3,7,10,12],[0,5,9,13,15],[0,4,6,11,14],[0,7,16,23,32]];
export function compose(strokes,total){
  if(!strokes.length)return [];
  const first=strokes[0],family=first.family||'direccion',scale=modes[family],colors=chairs[family];
  const tonic=52+(first.keyShift||0)+voices[family].shift;
  const pitchAt=d=>tonic+12*Math.floor(d/scale.length)+scale[(d%scale.length+scale.length)%scale.length];
  const seed=17*first.x+31*first.y+first.orientation*11+Math.round(first.length);
  const meter=meters[seed%meters.length];
  const span=clamp(Math.round(2+(first.space||0)*2+first.length/16),2,5);
  const themeSize=Math.min(span+1,Math.max(2,Math.floor(total/3)));
  const period=10+Math.round((first.space||0)*5);
  const history=[],parent=new Map();
  let center=0,held,replyPitch=58;
  return strokes.map((s,i)=>{
    const {x,size=10,orientation,length=2,turns=[],opened=[],curve=false,diagonal=false}=s;
    const final=i===total-1,progress=i/Math.max(1,total-1);
    const part=progress<.25?0:progress<.55?1:progress<.8?2:3;
    const bar=i%span,phrase=Math.floor(i/span),phase=i%themeSize;
    const attack=meter[i%4],weight=(meter[i%4+1]-attack)/meter[4];
    const pan=.32*clamp(2*x/Math.max(1,size-1)-1,-1,1);
    const previous=history.at(-1),degree=degreeOf(s),sign=orientation===0||orientation===3?1:-1;
    const gap=s.gap??650,speed=clamp((620-gap)/430,0,1);
    const beat=clamp(gap/1000,.18,.86)*(s.pace||1);
    if(i&&(bar===0||opened.length>=2)){
      const direction=Math.sign((opened.length>=2?degreeOf(opened[0]):degree)-previous.degree);
      center=clamp(center+(direction||-Math.sign(center)),-2,3);
    }
    if(part===3&&bar===0)center-=Math.sign(center);
    const source=history[phase],anchor=history[0];
    // A first statement, its inversion, interval expansion, then recall.
    const delta=source?source.degree-anchor.degree:0;
    const subject=source?anchor.degree+[Math.round(delta*.55),-delta,Math.round(1.26*delta),delta][part]:degree;
    const d=degree+center;
    const lead=near(pitchAt(d),previous?.midi||tonic+8,48,78);
    const focus=colors[([0,1,2,0][part]+(opened.length>1?1:0))%3];
    const timbre=curve?'vibra':diagonal?'pluck':focus;
    const notes=[];
    const add=(role,timbre,midi,at,amp,decay,pan=0,color=0)=>{
      notes.push({role,timbre,midi:clamp(midi,33,86),at,amp,decay,pan,color});
    };
    const dynamic=(.88+.24*Math.sin(progress*Math.PI))*(.86+weight*.6)*(1-.22*speed);
    const color=curve?-1:diagonal||turns.length>2?1:0;
    add(undefined,timbre,lead,0,.16*dynamic,curve?2.1:sustained.has(timbre)?1.44:1.08,pan,color);
    // A change of bearing is an interval. Short gestures still carry a
    // complete note. Fast playing reduces secondary dynamics, not gates.
    let contour=d,last=lead;
    const count=Math.min(4,Math.floor(length/4)+(curve?1:0));
    for(let j=0;j<count;j++){
      contour+=turns.length?turns[j%turns.length]*(j%2?1:2):sign*(j%2?1:2);
      last=near(pitchAt(contour),last,47,81);
      const tick=meter[j+1]/meter[4];
      add(undefined,timbre,last,beat*tick*.91,.087*dynamic*(1-.48*speed)/(1+j*.42),curve?1.65:.88,pan*.75,color);
    }
    if(final){
      const start=(notes.at(-1)?.at||0)+.16;
      const home=anchor?.midi??lead;
      [home-12,home+7,home].forEach((m,k)=>add('cadence',['bow','field','felt'][k],m,start+k*.115,.074,2.25,(k-1)*.18));
      const closing=history.slice(0,3).reverse();
      closing.forEach((n,k)=>add('return',colors[1],n.midi,start+.35+.225*k,k===closing.length-1?.11:.071,k===closing.length-1?2.1:1.16,-n.pan));
      return {gap,notes};
    }
    // Common tones bind consecutive moves. Changes of carrier only occur
    // at formal boundaries and retain the pitch when possible.
    const chord=[0,Math.round(scale.length*.57),scale.length].map(k=>near(pitchAt(center+k),held??tonic-4,40,58));
    const target=held??tonic-4;
    held=chord.reduce((a,b)=>Math.abs(a-target)<Math.abs(b-target)?a:b);
    const bed=part===2?colors[3]:parts[family].bed;
    add('continuity',bed,held,0,.065,3.6);
    // Play the original cell in another register, transformed one degree
    // at a time. Released heads carry their own pitches and spatial positions.
    const answer=phrase%2?colors[1]:parts[family].answer;
    const offset=beat*(.27+.34*weight);
    const answerCount=opened.length?Math.min(3,opened.length):bar===span-1?0:1;
    for(let k=0;k<answerCount;k++){
      const q=opened[k],many=answerCount>1;
      const low=many?[39,52,62][k]:49;
      const response=q?degreeOf(q):subject+sign*(1+bar%2);
      let midi=near(pitchAt(response+center),many?low+8:replyPitch,low,low+21);
      if(midi===lead)midi+=midi<60?12:-12;
      if(!k)replyPitch=midi;
      const stereo=q?.size>1 ? .32*(2*q.x/(q.size-1)-1):-(history[i-span]?.pan??pan);
      add('answer',many&&k===0?'bow':k?colors[4]:answer,midi,offset+beat*k*.19,
        (many?.056:.074)*(1-.31*speed),many?1.37:1.12,stereo);
    }
    const prior=parent.get(s.id);
    const recall=i%period;
    if(i>=period&&recall<themeSize){
      const voice=history[recall];
      add('return',colors[part===3?0:1],near(pitchAt(subject),voice.midi+5,53,77),beat*.61,.077,1.55,-voice.pan);
    }else if(prior&&(!opened.length||bar%2===0)){
      add('echo',prior.timbre,near(prior.midi,lead-7,42,70),beat*.58,.058*(1-.3*speed),1.27,-prior.pan);
    }else if(i>=themeSize&&bar!==span-1&&opened.length){
      add('canon',colors[4],near(pitchAt(subject),lead+7,54,80),beat*.69,.058*(1-.32*speed),1.42,-source.pan);
    }
    if(bar===0&&part!==3)add('bass','bass',pitchAt(center)-12,0,.076,1.04);
    if(family==='fractura'||family==='serie'){
      if(bar===0||turns.length>1)add('percussion','clay',tonic-9,beat*.66,.05*(1-.34*speed),.32,pan*.5);
    }
    if(bar===span-1&&(family==='deriva'||family==='suspension'))add('breath','air',tonic,beat*.42,.031,.42,-pan);
    const gesture={degree,midi:lead,timbre,pan};
    history.push(gesture);
    for(const q of opened)parent.set(q.id,gesture);
    return {gap,notes};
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
  const leap=previous?Math.min(5,Math.abs(degree-previous.degree)):0;
  const beat=v.beat*(1+.035*leap)*pace*(1+space*.45)*clamp(gap/650,.68,1.38);
  const decay=curve?1.65+v.decay*.35:bends?Math.min(.49,v.decay):v.decay;
  const instrument={direccion:'felt',inscripcion:'bow',fractura:'metal',serie:'tine',suspension:'field',deriva:'felt'};
  const corner={direccion:'pluck',inscripcion:'reed',suspension:'phase',deriva:'bar',serie:'pluck',fractura:'metal'};
  const timbre=curve?(family==='deriva'?'vibra':'tine'):bends?corner[family]||'metal':instrument[family]||'felt';
  const notes=[];
  for(let i=0;i<count;i++){
    const rest=(family==='fractura'&&i>=2?1:0)+(i>=2?space:0);
    const accent=(i+turn*3)%8;
    notes.push({midi:base+sign*pattern[i],at:(i+rest+(i>0&&accent===2?.18:0))*beat,
      amp:(1+.045*leap)*(accent===0||accent===3?.17:.13)/(1+i*.46),decay,timbre,
      attack:curve?.048:timbre==='bow'?.075:.008});
  }
  if(event==='win'){
    const at=Math.max(...notes.map(n=>n.at))+beat;
    const home=first?.midi??base;
    const open=family==='direccion'||family==='fractura';
    const suspended=family==='suspension'||family==='inscripcion';
    const close=open?[home-12,home,home+7]:suspended?[home-12,home+7,home+14]:
      [base-12,home+7,home+12,home];
    for(const [i,midi] of close.entries())
      notes.push({midi,at:at+i*(suspended?.23:.145),amp:.095,decay:suspended?2:1.5,
        timbre:i===close.length-1?first?.timbre||timbre:'field'});
  }
  return notes;
}
// Short mono buffers keep the number of live audio nodes independent of
// the number of resonances. Excitation is seeded for identical replays.
export function renderTone(spec,sr=24000){
  const {timbre:t='felt',midi,decay}=spec;
  const hz=clamp(440*2**((midi-69)/12),35,2100);
  const samples=new Float32Array(Math.ceil(sr*decay));
  const continuous=sustained.has(t);
  let seed=(midi*65537+Math.round(decay*1000))|0,noise=0,phase=0,peak=0;
  const drive=continuous?.65:t==='metal'?.004:t==='pluck'?.012:.008;
  const strike=Math.ceil(sr*drive);
  const air=t==='air';
  const modes=air?[[690/hz,.3,.006],[1970/hz,.7,.003],[3690/hz,1,.002]]:materials[t]||materials.felt;
  const stiff=({felt:.00029,metal:.00045,bar:.00022})[t]||0;
  const poles=modes.map(([ratio,weight,length],j)=>{
    const shade=spec.color||0;
    const freq=hz*ratio*Math.sqrt((1+stiff*(j+1)**2)/(1+stiff));
    const angle=2*Math.PI*freq/sr;
    const radius=Math.exp(-5/(sr*(air?length:decay*length)));
    return {freq,weight:weight*(j?1+shade*.32:1),a:2*radius*Math.cos(angle),b:radius*radius,
      scale:Math.sin(angle),z:0,last:0};
  }).filter(p=>p.freq<sr*.43);
  // Let the resonators reach playing strength before the sustained line
  // enters. Only its audible portion belongs to the 3.6 s buffer.
  const warmup=spec.role==='continuity'?sr:continuous&&spec.role!=='percussion'?Math.round(.12*sr):0;
  for(let i=-warmup;i<samples.length;i++){
    const x=i/samples.length,time=(i+warmup)/sr;
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
    const white=seed/2147483648;
    noise=.67*noise+.33*white;
    let input=0;
    if(air){
      const syllable=x*(decay>.2?2:1)%1;
      input=(white-noise)*Math.sin(Math.PI*Math.min(1,syllable/.8));
    }else if(continuous){
      phase=(phase+hz/sr)%1;
      const slip=Math.max(0,1-phase/.093);
      input=(slip+(t==='bow'?.19:.034)*noise)*Math.min(1,time/.048,(1-x)*2);
    }else if(i<strike){
      input=Math.sin(Math.PI*i/strike)*(.4+.5*noise)+(i===1?1:0);
    }
    let value=0;
    for(const p of poles){
      const y=p.a*p.z-p.b*p.last+input*p.scale;
      p.last=p.z;p.z=y;
      value+=y*p.weight;
    }
    if(i<0)continue;
    if(t==='vibra'||t==='phase')value*=.83+.17*Math.cos(2*Math.PI*5.2*time);
    if(t==='clay'||t==='bass')
      value+=6*Math.sin(2*Math.PI*hz*(time+.009*(1-Math.exp(-75*time))))*Math.exp(-5*x);
    const attack=continuous?(t==='organ'?.026:.067):Math.min(.012,spec.attack||.002);
    samples[i]=value*Math.min(1,i/(sr*attack),(1-x)*9);
    peak=Math.max(peak,Math.abs(samples[i]));
  }
  if(peak>0)for(let i=0;i<samples.length;i++)samples[i]/=peak;
  return samples;
}
export function createSound() {
  let ctx,master,compressor,volume=.9,enabled=true;
  const active=new Set();
  let generation=0,held;
  function clear(){
    generation++;held=null;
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
  const cache=new Map();
  function buffer(spec){
    const key=[spec.timbre,spec.midi,spec.decay,spec.attack,spec.color,spec.role==='continuity'].join('/');
    if(cache.has(key))return cache.get(key);
    const samples=renderTone(spec);
    const data=ctx.createBuffer(1,samples.length,24000);
    data.getChannelData(0).set(samples);
    if(cache.size>=48)cache.delete(cache.keys().next().value);
    cache.set(key,data);
    return data;
  }
  function note(spec,start,data){
    const osc=ctx.createBufferSource(),gain=ctx.createGain();
    osc.buffer=data;
    gain.gain.value=spec.amp;
    osc.connect(gain);
    const stereo=spec.pan && ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if(stereo){
      stereo.pan.value=spec.pan;
      gain.connect(stereo);
      stereo.connect(compressor);
    }else gain.connect(compressor);
    const onset=start+spec.at;
    const voice={osc,gain,onset,end:onset+data.duration,role:spec.role,amp:spec.amp};
    if(spec.role==='continuity'){
      held=voice;held.midi=spec.midi;held.timbre=spec.timbre;
      gain.gain.value=0;
      gain.gain.setTargetAtTime(spec.amp,onset,.045);
    }
    active.add(voice);
    osc.onended=()=>{active.delete(voice);if(held===voice)held=null;osc.disconnect();gain.disconnect();stereo?.disconnect();};
    osc.start(start+spec.at);
  }
  // Merge pending attacks from overlapping phrases. A future voice is never
  // a candidate for release, even when the player moves faster than the beat.
  function balance(start){
    const attacks=[...new Set([...active].filter(v=>v.onset>=start).map(v=>v.onset))].sort((a,b)=>a-b);
    for(const time of attacks){
      const live=[...active].filter(v=>v.onset<=time && v.end>time && (v.fadeAt??Infinity)>time);
      if(live.length<=24)continue;
      const tails=live.filter(v=>v!==held && v.fadeAt===undefined && time-v.onset>.14);
      function level(v){
        const left=(v.end-time)/(v.end-v.onset);
        const priority=!v.role||v.role==='answer'||v.role==='return'?3:1;
        return v.amp*left*priority;
      }
      tails.sort((a,b)=>level(a)-level(b));
      for(const v of tails.slice(0,live.length-24)){
        v.gain.gain.setTargetAtTime(.0001,time,.025);
        v.end=Math.min(v.end,time+.13);
        v.osc.stop(v.end);
        v.fadeAt=time;
      }
    }
  }
  function play(event,context={}){
    if(!enabled||volume===0)return;
    try{
      if(!init())return;
      const ticket=generation;
      const schedule=()=>{if(ticket===generation&&enabled&&ctx.state==='running'){
        const notes=Array.isArray(event)?event:score(event,context);
        const buffers=notes.map(buffer);
        const start=ctx.currentTime+.008;
        // Crossfade only on a played gesture. A blocked tap must not cut
        // the line. A long pause lets the finite buffer die away naturally.
        const next=notes.find(n=>n.role==='continuity');
        const same=next&&held&&held.end>start&&held.midi===next.midi&&held.timbre===next.timbre;
        const tied=same&&held.end-start>2.5;
        // Renew a repeated pitch on the next whole cycle. Opposite phases
        // can cancel during the overlap. Other attacks stay on the tap.
        let entry=start;
        if(same&&!tied){
          const hz=440*2**((next.midi-69)/12);
          entry=held.onset+Math.ceil((start-held.onset)*hz)/hz;
        }
        if(Array.isArray(event)&&held&&held.end>start&&!tied){
          held.gain.gain.setTargetAtTime(0,entry,.105);
          held.fadeAt=entry;
          held.osc.stop(Math.min(held.end,entry+.58));
          held=null;
        }
        notes.forEach((spec,i)=>{
          if(!tied||spec!==next)note(spec,spec===next?entry:start,buffers[i]);
        });
        balance(start);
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

