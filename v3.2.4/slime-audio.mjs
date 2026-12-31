// WorldForge 3.2.4 — procedural, spatially attenuated wet slime sounds.
export const RATE=24000,MAX_VOICES=8;
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
const TAU=Math.PI*2;
export const TYPES=Object.freeze({
 hop:{duration:.17,low:1250,high:100,f0:145,f1:69,gain:.38,body:.68,noise:.40,decay:5.7},
 charge:{duration:.27,low:850,high:95,f0:83,f1:184,gain:.32,body:.65,noise:.28,decay:1.9},
 shoot:{duration:.22,low:2600,high:280,f0:255,f1:82,gain:.58,body:.55,noise:.66,decay:4.7},
 impact:{duration:.24,low:1900,high:130,f0:128,f1:48,gain:.48,body:.58,noise:.78,decay:5.8},
 hurt:{duration:.24,low:1500,high:180,f0:250,f1:98,gain:.48,body:.75,noise:.37,decay:3.8},
 death:{duration:.67,low:2250,high:85,f0:150,f1:42,gain:.65,body:.60,noise:.69,decay:3.5}
});
export function distanceGain(distance){return !Number.isFinite(distance)||distance>=8?0:1/(1+(Math.max(0,distance)/2.4)**2)*clamp((8-distance)/2);}
export function hopCrossed(before,after,moving){return !!moving&&before!==after&&((before<.76&&after>=.76)||(after<before&&before<.76));}
export function synth(kind,variant=0,rate=RATE){
 const c=TYPES[kind];if(!c)return new Float32Array(0);
 let seed=(9321+variant*1847+kind.length*613)>>>0;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const arr=new Float32Array(Math.ceil(c.duration*rate)),lp=1-Math.exp(-TAU*c.low/rate),hp=1-Math.exp(-TAU*c.high/rate);
 let low=0,high=0,phase=0,bubble=0,bubblePhase=0,bubbleHz=200;
 for(let i=0;i<arr.length;i++){
  const t=i/rate,q=t/c.duration,n=rand()*2-1;
  low+=lp*(n-low);high+=hp*(low-high);
  if(rand()<(kind==='death'?28:kind==='charge'?17:35)/rate){bubble=.35+.65*rand();bubbleHz=150+rand()*380;bubblePhase=0;}
  bubble*=Math.exp(-1/(rate*.016));bubblePhase+=TAU*bubbleHz*(.7+.3*bubble)/rate;
  const f=(c.f1+(c.f0-c.f1)*(1-q)**1.6)*(1+variant*.045)*(1+.055*Math.sin(t*TAU*22));
  phase+=TAU*f/rate;
  const body=(Math.sin(phase)+.23*Math.sin(phase*2.03))*c.body,wet=(low-high)*c.noise*1.9+Math.sin(bubblePhase)*bubble*.24;
  const env=Math.min(1,t/.005)*Math.exp(-q*c.decay)*Math.min(1,(1-q)*12);
  let sample=(body+wet)*env*c.gain;
  if(kind==='death'){
   const pop=t-.18;if(pop>=0){const tail=Math.exp(-pop*8)*Math.min(1,pop/.004);sample+=((low-high)*1.25+Math.sin(TAU*(105*pop-36*pop*pop))*.55)*tail*.43*Math.min(1,(1-q)*12);}
  }
  arr[i]=clamp(sample,-.92,.92);
 }
 return arr;
}
export function createSlimeAudio(ctx){
 const cache=new Map(),voices=new Set(),recent=new Map();let serial=0,played=0;
 function stopVoice(v){try{v.source.stop();}catch{}voices.delete(v);}
 function play(kind,volume=1,{distance=0,pan=0,scale=1,key=kind}={}){
  if(ctx.state!=='running'||!TYPES[kind]||volume<=0)return false;
  const gainValue=clamp(volume)*distanceGain(distance)*.72;if(gainValue<.008)return false;
  const now=ctx.currentTime,tag=kind+':'+key,last=recent.get(tag);
  if(last!==undefined&&now-last<(kind==='hop'?.12:.045))return false;
  if(recent.size>256)for(const [k,t] of recent)if(now-t>2)recent.delete(k);
  if(recent.size>=512)recent.delete(recent.keys().next().value);
  if(voices.size>=MAX_VOICES){const low=[...voices].find(v=>v.kind==='hop'||v.kind==='charge');if(kind==='hop'&&!low)return false;stopVoice(low||voices.values().next().value);}
  const variant=serial++%3,id=kind+':'+variant;let buffer=cache.get(id);
  if(!buffer){const data=synth(kind,variant);buffer=ctx.createBuffer(1,data.length,RATE);buffer.getChannelData(0).set(data);cache.set(id,buffer);}
  const source=ctx.createBufferSource(),gain=ctx.createGain(),panner=typeof ctx.createStereoPanner==='function'?ctx.createStereoPanner():null;
  source.buffer=buffer;source.playbackRate.value=clamp(1/Math.sqrt(Math.max(.25,scale)),.72,1.42)*(.96+variant*.04);
  gain.gain.value=gainValue;source.connect(gain);if(panner){panner.pan.value=clamp(pan,-.85,.85);gain.connect(panner);panner.connect(ctx.destination);}else gain.connect(ctx.destination);
  const v={source,kind};voices.add(v);source.onended=()=>{voices.delete(v);source.disconnect();gain.disconnect();panner?.disconnect();};
  source.start();recent.set(tag,now);played++;return true;
 }
 function stop(){for(const v of voices)stopVoice(v);voices.clear();recent.clear();}
 return {play,stop,stats:()=>({voices:voices.size,cached:cache.size,played})};
}
