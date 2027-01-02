// WorldForge 3.4.5: bounded, visual-only world weather.
export const TYPES={
 clear:{label:'Solskin',sky:null,light:1,fog:0,particles:0,tint:'#ffffff'},
 cloudy:{label:'Overskyet',sky:'#a7bac7',light:.68,fog:.10,particles:0,tint:'#b4c5d5'},
 rain:{label:'Regn',sky:'#788d9c',light:.55,fog:.34,particles:120,tint:'#778da9'},
 snow:{label:'Sne',sky:'#d9e3ed',light:.80,fog:.43,particles:100,tint:'#dce9f5'},
 fog:{label:'Tåge',sky:'#bac6c8',light:.78,fog:.85,particles:0,tint:'#c5d1d1'}
};
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
export function normalize(raw){
 raw=raw&&typeof raw==='object'?raw:{};return {type:Object.hasOwn(TYPES,raw.type)?raw.type:'clear',intensity:Number.isFinite(raw.intensity)?Math.round(clamp(raw.intensity,0,100)):65,wind:Number.isFinite(raw.wind)?Math.round(clamp(raw.wind,-100,100)):20};
}
export function profile(raw){const w=normalize(raw),p=TYPES[w.type],f=w.intensity/100;return {...w,label:p.label,sky:p.sky,tint:p.tint,blend:w.type==='clear'?0:f,light:1+(p.light-1)*f,fog:p.fog*f,particles:Math.round(p.particles*f)};}
export function fogRange(near,far,raw){const p=profile(raw),end=Math.max(2,far*(1-p.fog*.82));return {near:Math.min(near*(1-p.fog*.93),end-.5),far:end};}
export function budget(raw,mobile=false,low=false,reduced=false){const n=profile(raw).particles;return reduced?0:Math.min(n,low?36:mobile?64:120);}
export function canvasSize(w,h){if(w<=0||h<=0)return {width:1,height:1};const scale=Math.min(1,640/Math.max(w,h),Math.sqrt(230400/(w*h)));return {width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale))};}
const fract=x=>x-Math.floor(x);
const hash=(n,s)=>fract(Math.sin(n*127.1+s*311.7)*43758.5453123);
export function particle(i,time,raw){
 const w=normalize(raw),snow=w.type==='snow',speed=(snow?.10:.86)*(0.65+hash(i,3)*.65),wind=w.wind/100*(snow?.13:.32),t=Number.isFinite(time)?time:0;
 const x=fract(hash(i,1)+wind*t+(snow?Math.sin(t*1.6+i)*.017:0)),y=fract(hash(i,2)+speed*t);
 return {x,y,dx:wind*.045,dy:snow?0:.025+hash(i,4)*.025,r:snow?1+hash(i,5)*1.8:0,alpha:.35+hash(i,6)*.5};
}
