// Original generative score for FUGA. No recordings, samples or quotations.
// A compact modal pitch set, shifting pulses and resonant, struck tones.
const pitches=[0,2,4,7,9,12,14,16];
export function score(event,{turn=0,level=1,orientation=0,bends=0,x=0,y=0,length=2,chain=0}={}) {
  const root=53+[0,2,5,7][Math.floor((level-1)/5)%4];
  const tone=(degree,offset=0)=>root+pitches[((degree%pitches.length)+pitches.length)%pitches.length]+offset;
  const pulse=(turn*3+orientation)%5;
  if(event==='blocked')return [{midi:root-5,at:0,amp:.22,decay:.32},{midi:root+2,at:.085,amp:.15,decay:.4}];
  if(event==='undo')return [{midi:tone(pulse+2),at:0,amp:.26,decay:.48},{midi:tone(pulse),at:.09,amp:.23,decay:.52}];
  if(event==='preview')return [0,2,4].map((v,i)=>({midi:tone(v),at:i*.09,amp:.29-i*.03,decay:.68}));
  // Read the head's column as pitch and its row as a countervoice.
  const degree=(x+orientation*2+turn)%8, step=orientation<2?1:-1;
  const beat=.09+Math.min(length,10)*.008;
  const notes=[{midi:tone(degree),at:0,amp:.31,decay:.48+length*.045},
    {midi:tone(y+turn,-12),at:beat,amp:.18,decay:.72}];
  for(let i=0;i<Math.min(bends,3);i++)
    notes.push({midi:tone(degree+step*(i+1)),at:beat*(i+2),amp:.16,decay:.49});
  if(chain>=3)notes.push({midi:tone(degree+2,chain>=8?12:0),at:.038,amp:.095,decay:.7});
  if(event==='win'){
    const start=beat*(2+Math.min(bends,3));
    for(const [i,interval] of [-12,7,16,12,0].entries())
      notes.push({midi:root+interval,at:start+i*.116,amp:.21,decay:1.25});
  }
  return notes;
}
export function createSound() {
  let ctx,master,compressor,volume=.9,enabled=true;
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
    for(const [ratio,weight,length,type] of [[1,1,1,'sine'],[2,.19,.58,'triangle'],[3.02,.08,.22,'sine']]){
      const osc=ctx.createOscillator(),gain=ctx.createGain(),end=time+Math.max(.04,spec.decay*length);
      osc.type=type;osc.frequency.value=hz*ratio;
      gain.gain.setValueAtTime(.0001,time);
      gain.gain.exponentialRampToValueAtTime(Math.max(.0002,spec.amp*weight),time+.011);
      gain.gain.exponentialRampToValueAtTime(.0001,end);
      osc.connect(gain);gain.connect(compressor);osc.start(time);osc.stop(end+.015);
      osc.onended=()=>{osc.disconnect();gain.disconnect();};
    }
  }
  function play(event,context={}){
    if(!enabled||volume===0)return;
    try{
      if(!init())return;
      const schedule=()=>{if(enabled&&ctx.state==='running')for(const spec of score(event,context))note(spec,ctx.currentTime+.012);};
      if(ctx.state==='running')schedule();
      else ctx.resume().then(schedule).catch(()=>{});
    }catch{/* Audio should never interrupt a puzzle. */}
  }
  function prepare(){
    try {if(enabled&&volume>0&&init()&&ctx.state==='suspended')ctx.resume().catch(()=>{});} catch {}
  }
  return {play,prepare,setEnabled,setVolume};
}

