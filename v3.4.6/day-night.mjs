// WorldForge 3.4.6 — world-owned time of day, independent of fixed weather.
export const DURATIONS=[2,5,10,15,20,30,60];
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
export function wrap(n){return ((n%1440)+1440)%1440;}
export function normalize(raw){raw=raw&&typeof raw==='object'?raw:{};return {mode:raw.mode==='cycle'?'cycle':'fixed',minute:Number.isFinite(raw.minute)?Math.round(clamp(raw.minute,0,1439)):720,duration:DURATIONS.includes(Number(raw.duration))?Number(raw.duration):10};}
export function format(minute){const n=Math.floor(wrap(Number.isFinite(minute)?minute:720));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
export function parse(value){if(typeof value!=='string'||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value))return 720;const [h,m]=value.split(':').map(Number);return h*60+m;}
export function advance(minute,raw,seconds,active=true){const d=normalize(raw);if(d.mode!=='cycle'||!active)return wrap(minute);return wrap(minute+Math.max(0,Number.isFinite(seconds)?seconds:0)*1440/(d.duration*60));}
export function phase(minute){const n=wrap(minute);return n<300||n>=1200?'Nat':n<420?'Solopgang':n<1020?'Dag':'Solnedgang';}
// Keyframes in sRGB. Light strengths are relative to the single adventure renderer profile.
const frames=[
 [0,'#10213b','#6d91c4','#a6c5ef',.22,.025,.86],
 [270,'#162a46','#7793bc','#a3c6ef',.26,.045,.88],
 [330,'#986d87','#c1a6c9','#ffb18e',.52,.40,.96],
 [420,'#a5daf4','#e5f1ff','#ffe4b9',.90,.92,1],
 [720,'#a5daf4','#e5f1ff','#ffe4b9',1,1,1],
 [990,'#a9d8ee','#e5e9f9','#ffdaa5',.94,.97,1],
 [1110,'#d68d76','#c5b8d8','#ffb278',.61,.48,.96],
 [1200,'#243452','#819dc8','#b4c9f1',.29,.08,.88],
 [1440,'#10213b','#6d91c4','#a6c5ef',.22,.025,.86]
];
function color(a,b,t){const aa=parseInt(a.slice(1),16),bb=parseInt(b.slice(1),16);return '#'+[16,8,0].map(k=>Math.round(mix((aa>>k)&255,(bb>>k)&255,t)).toString(16).padStart(2,'0')).join('');}
export function profile(minute){
 const n=wrap(Number.isFinite(minute)?minute:720);let i=0;while(i<frames.length-2&&n>=frames[i+1][0])i++;
 const a=frames[i],b=frames[i+1],f=smooth((n-a[0])/(b[0]-a[0])),angle=(n-360)*Math.PI/720,alt=Math.max(.12,Math.sin(angle)),night=Math.sin(angle)<0;
 return {minute:n,phase:phase(n),sky:color(a[1],b[1],f),hemiColor:color(a[2],b[2],f),sunColor:color(a[3],b[3],f),hemi:mix(a[4],b[4],f),sun:mix(a[5],b[5],f),exposure:mix(a[6],b[6],f),position:night?[15,22,-18]:[-Math.cos(angle)*32,10+alt*22,17]};
}
