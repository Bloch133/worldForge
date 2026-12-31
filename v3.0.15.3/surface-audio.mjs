// WorldForge: lightweight procedural surface audio, no external samples or requests.
import {WALK,RUN} from '../v3.0.3/motion-001.mjs';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
// duration, low-pass Hz, high-pass Hz, body Hz, noise gain, body gain, grain rate
export const SURFACES=Object.freeze({
 grass:[.145,3600,650,115,.36,.15,36],
 dirt:[.125,1800,190,108,.40,.25,47],
 sand:[.19,4900,1100,95,.43,.09,68],
 stone:[.105,5800,420,205,.27,.39,0],
 snow:[.19,2700,850,135,.39,.11,88],
 mud:[.20,1000,90,72,.43,.32,20],
 water:[.23,5400,450,125,.52,.11,80],
 wood:[.14,2500,140,165,.23,.49,0]
});
export const surfaceKey=k=>Object.hasOwn(SURFACES,k)?k:'dirt';
export function createGait(){return {phase:0,speed:0,run:0,active:false};}
export function stepGait(s,{distance=0,speed=0,grounded=true,dt=0,scale=.5}={}){
 const safeDt=clamp(dt,0,.1);s.speed+=(clamp(speed)-s.speed)*(1-Math.exp(-safeDt/.09));
 s.run+=(smooth((s.speed-.42)/.38)-s.run)*(1-Math.exp(-safeDt/.18));
 if(!grounded||speed<.025||distance<=0){s.active=false;return null;}
 if(!s.active){s.active=true;}
 const cycle=(WALK.cycle+(RUN.cycle-WALK.cycle)*s.run)*Math.max(.15,scale*1.55/1.8);
 const before=Math.floor(s.phase*2);
 s.phase=(s.phase+Math.min(distance,.4)/cycle);
 const crossed=Math.floor(s.phase*2)>before;
 s.phase%=1;
 return crossed?(s.run>.5?'run':'walk'):null;
}
function rng(seed){let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
export function synth(kind,surface,variant=0,rate=24000){
 const [base,lowHz,highHz,bodyHz,noiseGain,bodyGain,grain]=SURFACES[surfaceKey(surface)];
 const jump=kind==='jump'||kind==='spring',land=kind==='land',run=kind==='run',hammer=kind==='hammer';
 const length=hammer?.43:base*(land?1.5:jump?.78:run?.83:1);
 const data=new Float32Array(Math.ceil(rate*length));
 const random=rng(9287+variant*1543+surfaceKey(surface).split('').reduce((n,c)=>n+c.charCodeAt(0)*173,0)+kind.length*349);
 const lp=1-Math.exp(-2*Math.PI*lowHz/rate),hp=1-Math.exp(-2*Math.PI*highHz/rate);
 let low=0,high=0,phase=0,grainEnv=0;
 for(let i=0;i<data.length;i++){
  const t=i/rate,q=t/length,n=random()*2-1;
  low+=lp*(n-low);high+=hp*(low-high);
  const band=low-high;
  if(grain&&random()<grain/rate)grainEnv=.55+random()*.45;
  grainEnv*=Math.exp(-1/(rate*.012));
  const env=Math.min(1,t/.003)*Math.exp(-q*(land?4.8:5.7))*Math.min(1,(1-q)*12);
  const hz=bodyHz*(1+variant*.045)*(jump?1+.55*q:1-.24*q);
  phase+=2*Math.PI*hz/rate;
  const body=(Math.sin(phase)+.28*Math.sin(phase*2.15))*Math.exp(-t/(surface==='wood'?.047:.026));
  const texture=band*noiseGain*(grain?.55+grainEnv*1.3:1.0)*2.1;
  const extra=surface==='water'?Math.sin(2*Math.PI*(420*t+850*t*t))*grainEnv*.07:surface==='mud'?Math.sin(2*Math.PI*(90*t-90*t*t))*.10:0;
  let v=(texture+body*bodyGain+extra)*env*(land?1.5:run?1.15:jump?.78:.8);
  if(jump)v+=band*Math.sin(Math.PI*q)*.06;
  if(hammer){const boom=Math.sin(2*Math.PI*(84*t-65*t*t))*Math.exp(-t*13);const crack=band*Math.exp(-t*52);const ring=Math.sin(2*Math.PI*310*t)*Math.exp(-t*25);v=(boom*.55+crack*.62+ring*.13+texture*Math.exp(-t*14)*.45)*Math.min(1,t/.003)*Math.min(1,(1-q)*8);}
  data[i]=clamp(v,-.95,.95);
 }
 return data;
}
export function createSurfaceAudio(context){
 const cache=new Map(),voices=new Set();let serial=0;
 function play(kind,surface,volume=1,strength=1){
  if(context.state!=='running'||volume<=0)return false;
  const keySurface=surfaceKey(surface),variant=serial++%3,key=kind+':'+keySurface+':'+variant;
  let buffer=cache.get(key);
  if(!buffer){const data=synth(kind,keySurface,variant);buffer=context.createBuffer(1,data.length,24000);buffer.getChannelData(0).set(data);cache.set(key,buffer);}
  if(voices.size>=6){const first=voices.values().next().value;try{first.stop();}catch{}voices.delete(first);}
  const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;
  source.playbackRate.value=.94+variant*.055;gain.gain.value=clamp(volume)*clamp(strength,.25,1.5)*.8;
  source.connect(gain);gain.connect(context.destination);voices.add(source);source.onended=()=>{voices.delete(source);source.disconnect();gain.disconnect();};source.start();
  return true;
 }
 function stop(){for(const source of voices)try{source.stop();}catch{}voices.clear();}
 return {play,stop};
}
export function hammerHaptic(nav,enabled,visible=true){
 if(!enabled||!visible||typeof nav?.vibrate!=='function')return false;
 try{return nav.vibrate([85,35,45])!==false;}catch{return false;}
}
