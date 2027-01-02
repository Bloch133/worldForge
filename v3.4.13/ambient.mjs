// WorldForge 3.4.7: procedural environmental sound, no external audio assets.
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v)), num=(v,d)=>Number.isFinite(v)?v:d;
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
const BIOMES={grassland:[.43,.75,.48,.06],forest:[.34,1,.66,.12],desert:[.8,.1,.15,0],snow:[.64,.13,0,0],swamp:[.22,.45,.84,.95]};
export function preferences(v={}){return {ambient:v?.ambient!==false,ambientVolume:Math.round(clamp(num(v?.ambientVolume,55),0,100))};}
export function mixProfile(biome,weather={},minute=720){
 const [w,b,i,f]=Object.hasOwn(BIOMES,biome)?BIOMES[biome]:BIOMES.grassland;
 weather=weather||{};const m=((num(minute,720)%1440)+1440)%1440,daylight=smooth((m-300)/150)*(1-smooth((m-1020)/180));
 const n=clamp(num(weather.intensity,65)/100),gust=clamp(Math.abs(num(weather.wind,20))/100);
 const rain=weather.type==='rain'?n:0,snow=weather.type==='snow'?n:0,fog=weather.type==='fog'?n:0,shelter=1-rain*.88-snow*.62-fog*.12;
 return {wind:clamp(w*(.32+.68*gust)+rain*.27+snow*.20),rain,insects:clamp(i*(1-daylight*.84)*shelter),birds:clamp(b*daylight*shelter),frogs:clamp(f*(.20+.80*(1-daylight))*(1-snow)),daylight};
}
export function createAmbientAudio(ctx,random=Math.random){
 let buffer=null,bed=null,voices=new Set(),next=0,profile=null;
 function target(p,v,t,tc=.24){p.cancelScheduledValues(t);p.setTargetAtTime(v,t,tc);}
 function createBed(){
  if(!buffer){const n=Math.floor(ctx.sampleRate*3);buffer=ctx.createBuffer(1,n,ctx.sampleRate);const a=buffer.getChannelData(0);for(let i=0;i<n;i++)a[i]=random()*2-1;}
  const source=ctx.createBufferSource(),master=ctx.createGain(),channels={};source.buffer=buffer;source.loop=true;master.gain.value=0;master.connect(ctx.destination);
  for(const [name,type,hz,q] of [['wind','lowpass',380,.55],['rain','highpass',1150,.55],['insects','bandpass',3800,5]]){
   const filter=ctx.createBiquadFilter(),gain=ctx.createGain();filter.type=type;filter.frequency.value=hz;filter.Q.value=q;gain.gain.value=0;source.connect(filter);filter.connect(gain);gain.connect(master);channels[name]={filter,gain};
  }
  source.onended=()=>{source.disconnect();for(const {filter,gain} of Object.values(channels)){filter.disconnect();gain.disconnect();}master.disconnect();};source.start();return {source,master,channels};
 }
 function call(frog,amount,level){
  if(voices.size>=2||amount<.02)return;
  const t=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain(),hz=frog?130+random()*120:1700+random()*1250,d=frog?.30:.23+random()*.18;
  osc.type=frog?'triangle':'sine';osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(hz*(frog?.75:1.35),t+d*.32);osc.frequency.exponentialRampToValueAtTime(hz*(frog?.6:.82),t+d);
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,level*amount*(frog?.055:.035)),t+.035);gain.gain.exponentialRampToValueAtTime(.0001,t+d);
  osc.connect(gain);gain.connect(ctx.destination);const voice={osc,gain};voices.add(voice);osc.onended=()=>{voices.delete(voice);osc.disconnect();gain.disconnect();};osc.start(t);osc.stop(t+d+.01);
 }
 function stop(){
  next=0;profile=null;const t=ctx.currentTime;if(bed){const old=bed;bed=null;try{target(old.master.gain,0,t,.035);old.source.stop(t+.16);}catch{}}
  for(const v of voices){if(v.stopping)continue;v.stopping=true;try{target(v.gain.gain,0,t,.02);v.osc.stop(t+.09);}catch{}}
 }
 function update(p,volume,on=true){
  if(!on||ctx.state!=='running'||!(volume>0)){if(bed||voices.size)stop();return;}
  const t=ctx.currentTime,level=clamp(volume);if(!bed)bed=createBed();profile=p;
  target(bed.master.gain,level,t);for(const [name,scale] of [['wind',.34],['rain',.32],['insects',.17]])target(bed.channels[name].gain.gain,clamp(num(p[name],0))*scale,t);
  target(bed.channels.wind.filter.frequency,240+p.wind*380,t);
  if(!next)next=t+2+random()*3;
  if(t>=next){const total=p.birds+p.frogs;if(total>.04&&random()<Math.min(1,total)){const frog=random()*total<p.frogs;call(frog,frog?p.frogs:p.birds,level);}next=t+3+random()*8;}
 }
 return {update,stop,stats:()=>({active:!!bed,voices:voices.size,layers:bed?3:0,profile})};
}
