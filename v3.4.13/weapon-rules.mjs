// WorldForge 3.4.12 — world/adventure-specific weapon rules; legacy profile remains readable.
export const SLOTS=['sword','hammer'];
const defaults={sword:{name:'Eventyrsværd',damage:1,range:.85,cooldown:.48,duration:.46},hammer:{name:'Forgehammer',damage:2,range:.75,cooldown:.85,duration:.76}};
const num=(v,d,l,h)=>Number.isFinite(v)?Math.round(Math.max(l,Math.min(h,v))*100)/100:d;
export function config(raw={},fallback='legacy'){
 raw=raw&&typeof raw==='object'?raw:{};
 const mode=['legacy','local','inherit'].includes(raw.mode)?raw.mode:fallback;
 const result={mode,start:['fists','sword','hammer','both'].includes(raw.start)?raw.start:'fists'};
 for(const k of SLOTS){const v=raw[k]||{},d=defaults[k];result[k]={enabled:v.enabled!==false,name:typeof v.name==='string'&&v.name.trim()?v.name.trim().slice(0,40):d.name,damage:num(v.damage,d.damage,.25,12),range:num(v.range,d.range,.3,2.5),cooldown:num(v.cooldown,d.cooldown,.25,3)};}
 return result;
}
export function effective(world,adventure){
 const a=config(adventure,'inherit');return a.mode!=='inherit'?a:config(world,'legacy');
}
export function allowed(c,key){return !SLOTS.includes(key)||c.mode!=='local'||c[key].enabled;}
export function start(c,legacy){
 if(c.mode!=='local')return legacy;
 const owned=SLOTS.filter(k=>allowed(c,k)&&(c.start===k||c.start==='both'));
 return {weapon:owned[0]||'fists',permanent:['fists'],bag:{gold:0,potion:0,shield:0,fists:1,sword:+owned.includes('sword'),hammer:+owned.includes('hammer')}};
}
export function stats(c,k,original){
 const d=defaults[k];if(!d||c.mode!=='local')return {...original};
 const v=c[k];return {...original,name:v.name,damage:v.damage,range:v.range,cooldown:v.cooldown,duration:Math.min(d.duration,v.cooldown)};
}
