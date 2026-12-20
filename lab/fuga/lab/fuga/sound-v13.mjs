// A shared pentatonic tuning keeps overlapping phrases consonant.
const voices={
  direccion:  {step:1,beat:.092,decay:.54,shift:0},
  inscripcion:{step:2,beat:.145,decay:1.24,shift:-5},
  fractura:   {step:3,beat:.077,decay:.32,shift:2},
  serie:      {step:1,beat:.122,decay:.58,shift:5},
  suspension: {step:2,beat:.21,decay:1.48,shift:0},
  deriva:     {step:1,beat:.154,decay:1.04,shift:-3}
};
export function score(event,{family='direccion',keyShift=0,pace=1,space=0,turn=0,orientation=0,bends=0,x=0,y=0,length=2,chain=0,curve=false}={}){
  const v=voices[family]||voices.direccion;
  const root=52+keyShift+v.shift;
  const pitch=d=>root+12*Math.floor(d/5)+[0,2,4,7,9][(d%5+5)%5];
  if(event==='blocked'||event==='undo')return [2,0].map((d,i)=>({
    midi:pitch(d)-(event==='blocked'?12:5),amp:.145,at:.068*i,decay:.27}));
  const base=family==='serie'?turn%3:(x+2*y+orientation)%5;
  const count=event==='preview'?3:Math.min(5,1+Math.floor(length/5)+(curve?1:0));
  const beat=v.beat*pace*(1+space*.6);
  const decay=curve?1.65+v.decay*.35:bends?Math.min(.49,v.decay):v.decay;
  const notes=[];
  const timbre=({direccion:'felt',inscripcion:'tape',fractura:'ceramic',serie:'glass',suspension:'harmonic',deriva:'felt'})[family]||'felt';
  for(let i=0;i<count;i++){
    const step=family==='serie'?[0,2,0,1,2][i]:i*v.step;
    const degree=base+(orientation<2?1:-1)*(step%6);
    const pause=(family==='fractura'&&i>=2?1:0)+(i>=2?space:0)+((i+turn)%3===2?.18:0);
    notes.push({midi:pitch(degree),at:(i+pause)*beat,amp:.22/(1+i*.52),decay,
      timbre:curve?'glass':timbre, attack:curve ? .048 : bends ? .006 : .014});
  }
  if(chain>=3)notes.push({midi:pitch(base+2)+(chain>=8?12:0),at:.04,amp:.075,decay:.81,timbre:'harmonic'});
  if(event==='win'){
    const at=Math.max(...notes.map(a=>a.at))+.14;
    for(const [i,d] of [-5,3,7,5,0].entries())
      notes.push({midi:pitch(d),at:at+i*.112,amp:.12,decay:1.41,timbre:i===0?'drone':'glass'});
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
    // A warm fundamental, a quiet octave and a fleeting inharmonic partial
    // make each pulse feel struck rather than an electronic alert.
    const materials={
      felt:[[1,.82,1,'sine'],[2,.14,.35,'triangle'],[3.01,.045,.15,'sine']],
      tape:[[1,.78,1,'sine'],[2.003,.13,.7,'triangle'],[.998,.09,.85,'sine']],
      ceramic:[[1,.66,.65,'sine'],[2.76,.16,.25,'sine'],[5.4,.04,.1,'sine']],
      glass:[[1,.73,1.25,'sine'],[2.02,.12,.72,'sine'],[2.78,.055,.46,'sine'],[5.11,.014,.25,'sine']],
      harmonic:[[1,.65,1,'sine'],[2,.18,.9,'sine'],[3,.09,.75,'sine']],
      drone:[[.5,.55,1.5,'sine'],[1,.2,1.2,'sine'],[1.5,.08,1,'sine']]
    };
    for(const [ratio,weight,length,type] of materials[spec.timbre]||materials.felt){
      const osc=ctx.createOscillator(),gain=ctx.createGain(),end=time+Math.max(.04,spec.decay*length);
      osc.type=type;osc.frequency.value=hz*ratio;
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
      const schedule=()=>{if(ticket===generation&&enabled&&ctx.state==='running')for(const spec of score(event,context))note(spec,ctx.currentTime+.012);};
      if(ctx.state==='running')schedule();
      else ctx.resume().then(schedule).catch(()=>{});
    }catch{/* Audio should never interrupt a puzzle. */}
  }
  function prepare(){
    try {if(enabled&&volume>0&&init()&&ctx.state==='suspended')ctx.resume().catch(()=>{});} catch {}
  }
  return {play,clear,prepare,setEnabled,setVolume};
}

