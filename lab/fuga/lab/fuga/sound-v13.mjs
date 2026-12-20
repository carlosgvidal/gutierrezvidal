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
function phrase(stroke,degree){
  const {space=0,length=2,x,y,bends=0,orientation}=stroke;
  const unit=clamp(Math.round(2+space*2+length/16),2,5);
  const seed=17*x+31*y+orientation*11+Math.round(length);
  const shape=Array.from({length:unit},(_,bar)=>{
    if(bar===unit-1)return []; // breath at the end of the phrase
    const step=3+(seed+bar*5)%7;
    return (bends||stroke.curve||length>6)&&step<=8?[step,step+4+seed%3]:[step];
  });
  return {unit,shape,degree,sign:orientation===0||orientation===3?1:-1};
}
// Crossfade optional parts over a range of tempos.
const rise=(gap,lo,hi)=>clamp((gap-lo)/(hi-lo),0,1);
function arrange(notes,s,motif,index,total){
  const {family,turn,center,gap=650,space=0,pace=1,keyShift=0,density}=s;
  const {unit,shape,degree,sign}=motif;
  const {answer,bed,chord,cell}=parts[family]||parts.direccion;
  const bar=index%unit,repeat=Math.floor(index/unit);
  const pulse=family==='serie'||family==='fractura';
  const step=clamp(gap/16000,.029,.076)*pace;
  const root=52+keyShift+(voices[family]||voices.direccion).shift+pitch(center);
  const add=(role,timbre,midi,tick,amp,decay)=>notes.push({
    role,timbre,midi:clamp(midi,33,86),at:tick*step,amp,decay
  });
  // One sustained line follows the harmonic center. Move to the nearest
  // inversion of the next chord instead of striking the whole chord again.
  if(turn===total-1)return;
  const target=s.previous?.held??root-5;
  const tones=chord.map(interval=>root-12+interval);
  const held=tones.reduce((a,b)=>Math.abs(b-target)<Math.abs(a-target)?b:a);
  add('continuity',bed,held,0,.078,3.6);
  if(pulse&&bar===0&&density>.25)add('bass','bass',root-12,0,.098,.48);

  const rhythm=shape[bar];
  if(!rhythm.length){
    if(!pulse && (family==='suspension'||family==='deriva'))
      add('breath','air',root,5,.031*rise(gap,380,580),.38);
    return;
  }
  const direction=repeat%2?-sign:sign;
  rhythm.forEach((tick,k)=>{
    if(k && density<.35)return;
    const interval=direction*cell[(bar+k+1)%cell.length];
    add('answer',answer,root+pitch(degree+interval),tick,k?.046*rise(gap,350,550):.067,answer==='bar'?.3:.82);
  });
  if(pulse && density>.3){
    const offbeat=family==='serie'?10:7;
    add('percussion','clay',root-12,offbeat,.067*(1-rise(gap,720,920)),.21);
    if(bar%2===0)add('percussion','air',root,14,.026*rise(gap,320,520)*(1-rise(gap,720,920)),.103);
  }
}

// The opening contour returns after 10–15 moves in a different register.
// Let the second voice take over the answer slot, leaving rests intact.
function counterpoint(notes,context,opening,period,final){
  const {turn,family,gap=650}=context;
  const ensemble=parts[family]||parts.direccion;
  const cycle=Math.floor(turn/period),offset=turn%period;
  const answer=notes.find(n=>n.role==='answer');
  if(!final && cycle && offset<opening.length && answer){
    const inversion=cycle%2?-1:1;
    const tonic=opening[0].midi;
    answer.midi=clamp(tonic+inversion*(opening[offset].midi-tonic)+(cycle%2?0:-12),35,83);
    answer.at*=cycle%2?1.5:.75;
    answer.timbre=ensemble.answer;
    answer.role='return';
  }
  if(final)return notes;
  const medium=rise(gap,250,410),open=rise(gap,360,600);
  const compact=[];
  let leads=0;
  for(const n of notes){
    if(n.role==='continuity'){compact.push(n);continue;}
    const lead=!n.role;
    let amp=n.amp*(lead?1:.78+.22*open);
    if(lead && ++leads>2)amp*=leads===3?medium:open;

    if(n.role==='percussion')amp*=medium;
    if(amp<.001)continue;
    const limit=lead?.42+.26*medium:.24+.14*medium;
    // Reuse rendered buffers in 20 ms steps while keeping onset times exact.
    const decay=open===1?n.decay:Math.min(n.decay,Math.round(50*(limit+open*Math.max(0,n.decay-limit)))/50);
    const at=n.at-(1-open)*Math.max(0,n.at-gap*.00092);
    compact.push({...n,at,decay,amp});
  }
  return compact;
}

// Trade the player's first statement between two instruments. Use the
// existing answer slots so a rest stays a rest even in a fast passage.
const partners={
  direccion:'reed',inscripcion:'pluck',fractura:'tine',
  serie:'bar',suspension:'vibra',deriva:'bow'
};
function dialogue(notes,s,motif,index,history,final){
  const {family='direccion',x,size,gap=650}=s;
  const partner=partners[family]||partners.direccion;
  const pan=clamp(2*(x??0)/Math.max(1,(size??2)-1)-1,-1,1)*.32;
  const unit=motif.unit;
  const answer=notes.find(n=>n.role==='answer');
  if(!final && answer && index>=unit){
    const source=history[s.turn-unit];
    const pivot=history[s.turn-index].scaleDegree;
    // Mirror the played intervals around the first pitch of this phrase.
    const root=52+(s.keyShift??0)+(voices[family]||voices.direccion).shift;
    let midi=root+pitch(2*pivot-source.scaleDegree);
    while(midi<45)midi+=12;
    while(midi>76)midi-=12;
    answer.midi=midi;
    answer.timbre=partner;
    answer.amp*=1.12;
    answer.pan=-source.pan;
  }
  if(final && history.length>=2){
    // Let the first two or three gestures return in reverse, resolving
    // onto the original pitch. Keep the family's own closing chord.
    const last=notes.at(-1);
    const count=Math.min(history.length,3);
    const step=clamp(gap/3200,.115,.24);
    const end=last.at+step;
    const echo=history.slice(0,count).reverse().map((voice,k)=>({
      role:'return',midi:voice.midi,timbre:partner,pan:-voice.pan,
      at:end+k*step,amp:(k===count-1?.077:.058)*(.7+.3*rise(gap,200,580)),
      decay:k===count-1?1.12:.54
    }));
    notes.push(...echo);
  }
  for(const n of notes){
    if(n.pan!==undefined)continue;
    if(!n.role)n.pan=final?pan*.5:pan;
    else if(n.role==='answer'||n.role==='return')n.pan=-pan;
    else n.pan=0;
  }
  return pan;
}

// The new board supplies the exact arrows freed by each gesture. The
// melodic subject follows the path, the answer follows its consequences.
const exchange={
  direccion:['felt','pluck','reed'],serie:['tine','vibra','pluck'],
  deriva:['vibra','bow','felt'],inscripcion:['bow','reed','choir'],
  fractura:['metal','bar','tine'],suspension:['field','phase','vibra']
};
function degreeOf(s){
  return Math.round((s.x-2*s.y)*4/Math.max(1,s.size-1))+2+[0,-1,1,2][s.orientation];
}
function register(midi,low){
  return low+((midi-low)%24+24)%24;
}
function articulate(notes,s,history,parent,final){
  const {family,opened,center,degree,turns=[],length,gap,density}=s;
  const colors=exchange[family],partsForBoard=parts[family];
  const tonic=52+s.keyShift+voices[family].shift;
  const step=clamp(gap/5000,.064,.18)*s.pace;
  const subject=notes[0],section=density>.68?0:density>.32?1:2;
  const color=colors[(section+(turns.length?1:0)+(opened.length>=2?1:0))%3];
  if(final)return;
  // Longer lines read their corners as signed intervals instead of
  // transposing an identical arpeggio at every move.
  const line=notes.filter(n=>!n.role);
  let d=degree+center;
  for(const [i,n] of line.entries()){
    if(!s.curve)n.timbre=color;
    if(i&&turns.length){
      d+=turns[(i-1)%turns.length]*(i%2?2:1);
      n.midi=register(tonic+pitch(d),43);
    }
    n.amp*=opened.length?1:.88;
  }
  // A short move without a release needs no ornamental response.
  if(!opened.length){
    if(length<5){
      for(let i=notes.length-1;i>0;i--)if(notes[i].role!=='continuity')notes.splice(i,1);
    }
    return;
  }
  // Spread the chord across the positions of the released heads.
  const voicesOut=Math.min(3,opened.length);
  const used=new Set([subject.midi]);
  const reply=[];
  for(let k=0;k<voicesOut;k++){
    const q=opened[k];
    const low=voicesOut===1?50:[36,48,59][k];
    let midi=register(tonic+pitch(center+degreeOf(q)),low);
    if(used.has(midi)){
      const alternatives=[midi+12,midi-12,midi+7,midi-5];
      midi=alternatives.find(n=>n>=33&&n<=85&&!used.has(n))??midi;
    }
    used.add(midi);
    reply.push({role:'answer',midi,
      timbre:voicesOut===1?partsForBoard.answer:k===0?partsForBoard.bed:colors[(k+section)%3],
      at:step*(voicesOut===1?1.6:1+k*.46),
      pan:.32*(2*q.x/(q.size-1)-1),amp:voicesOut===1?.077:.058,
      decay:voicesOut===1?.58:k===0?1.24:.76});
  }
  // Replace ornamental attacks instead of piling chords on top of them.
  for(let i=notes.length-1;i>0;i--){
    if(notes[i].role==='answer'||notes[i].role==='breath'||
       (voicesOut>1&&notes[i].role==='bass'))notes.splice(i,1);
  }
  notes.push(...reply);
  // Recall the gesture that opened this path.
  if(parent&&history.length&&gap>300){
    const motif=history[Math.max(0,history.length-2)];
    notes.push({role:'echo',midi:register(parent.midi,45),timbre:parent.timbre,
      at:step*2.65,decay:.49,pan:-parent.pan,amp:.042*rise(gap,300,600)});
    if(voicesOut===1&&motif!==parent&&length>=7)
      notes.push({role:'echo',midi:register(motif.midi,48),timbre:motif.timbre,
        at:step*3.55,decay:.42,pan:-motif.pan,amp:.034*rise(gap,300,600)});
  }
}

export function compose(strokes,total){
  const unlockedBy=new Map();
  const history=[];
  const period=10+Math.round((strokes[0]?.space||0)*5);
  let center=0,previous,first,motif,origin=0;
  return strokes.map((s,i)=>{
    const density=(total-i)/total;
    const degree=degreeOf(s);
    // State depends only on the played prefix. The second pass inverts the
    // answer, then the next gesture supplies a new subject.
    if(!motif||i-origin===2*motif.unit){
      motif=phrase(s,degree);
      origin=i;
    }
    const index=i-origin;
    if(i && (index%motif.unit===0 || (s.bends>1 && density>.45 && s.space<.58))){
      const step=Math.sign(degree-previous.degree);
      center=clamp(center+(step||-Math.sign(center)),-2,3);
    }
    // Keep the performed intervals for playback. Only orchestration follows
    // the weighted mean of the last four intervals, ignoring the initial rest.
    let sum=0,weight=0;
    for(let j=i;j>0 && j>i-4;j--){
      const w=4-i+j;
      sum+=w*Math.min(1100,strokes[j].gap??650);
      weight+=w;
    }
    const parent=unlockedBy.get(s.id);
    if(s.opened?.length>=2&&i+1<total){
      const shift=Math.sign(degreeOf(s.opened[0])-degree)||1;
      center=clamp(center+shift,-2,3);
    }
    const context={keyShift:0,pace:1,...s,gap:weight?sum/weight:s.gap,turn:i,degree,center,density,previous,first};
    const notes=score(i+1===total?'win':'move',context);
    arrange(notes,context,motif,index,total);
    if(s.opened)articulate(notes,context,history,parent,i+1===total);
    const pan=dialogue(notes,context,motif,index,history,i+1===total);
    previous={held:notes.find(n=>n.role==='continuity')?.midi,degree,scaleDegree:degree+center,midi:notes[0].midi,timbre:notes[0].timbre,pan};
    history.push(previous);
    for(const q of s.opened||[])unlockedBy.set(q.id,previous);
    first??=previous;

    return {gap:s.gap,notes:counterpoint(notes,context,history.slice(0,5),period,i+1===total)};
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
  const continuous=['bow','choir','phase','organ','reed','field'].includes(t);
  let seed=(midi*65537+Math.round(decay*1000))|0,noise=0,phase=0,peak=0;
  const drive=continuous?.65:t==='metal'?.004:t==='pluck'?.012:.008;
  const strike=Math.ceil(sr*drive);
  const air=t==='air';
  const modes=air?[[690/hz,.3,.006],[1970/hz,.7,.003],[3690/hz,1,.002]]:materials[t]||materials.felt;
  const stiff=({felt:.00029,metal:.00045,bar:.00022})[t]||0;
  const poles=modes.map(([ratio,weight,length],j)=>{
    const freq=hz*ratio*Math.sqrt((1+stiff*(j+1)**2)/(1+stiff));
    const angle=2*Math.PI*freq/sr;
    const radius=Math.exp(-5/(sr*(air?length:decay*length)));
    return {freq,weight,a:2*radius*Math.cos(angle),b:radius*radius,
      scale:Math.sin(angle),z:0,last:0};
  }).filter(p=>p.freq<sr*.43);
  // Let the resonators reach playing strength before the sustained line
  // enters. Only its audible portion belongs to the 3.6 s buffer.
  const warmup=spec.role==='continuity'?sr:0;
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
    samples[i]=value*Math.min(1,time/attack,(1-x)*9);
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
    const key=[spec.timbre,spec.midi,spec.decay,spec.attack,spec.role==='continuity'].join('/');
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
      if(live.length<=12)continue;
      const tails=live.filter(v=>v!==held && v.fadeAt===undefined && time-v.onset>.09);
      function level(v){
        const left=(v.end-time)/(v.end-v.onset);
        const priority=!v.role||v.role==='answer'||v.role==='return'?3:1;
        return v.amp*left*priority;
      }
      tails.sort((a,b)=>level(a)-level(b));
      for(const v of tails.slice(0,live.length-12)){
        v.gain.gain.setTargetAtTime(.0001,time,.006);
        v.end=Math.min(v.end,time+.027);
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

