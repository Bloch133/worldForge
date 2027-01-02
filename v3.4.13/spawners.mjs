// WorldForge 3.4.10 — finite wave spawners; runtime never mutates authored objects.
import {config as enemyConfig} from '../v3.2.0/enemies.mjs';
const number=(v,f,min,max)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):f;
export const ACTIVE_LIMIT=18;
export function config(v={}){
 v=v&&typeof v==='object'?v:{};
 return {enemy:enemyConfig(v.enemy),count:Math.round(number(v.count,3,1,6)),waves:Math.round(number(v.waves,2,1,5)),interval:number(v.interval,1.5,.5,20),delay:number(v.delay,4,0,60),radius:number(v.radius,1.5,.6,4),trigger:['auto','near','logic'].includes(v.trigger)?v.trigger:'near',distance:number(v.distance,4,1,10)};
}
export function capacity(o){const c=config(o.spawner);return c.count*c.waves;}
export function create(objects){
 return new Map(objects.filter(o=>o.obj==='spawner').map(o=>[o.id,{object:o,c:config(o.spawner),wave:1,issued:0,serial:0,live:new Set(),next:0,started:false,cleared:false}]));
}
export function tick(states,time,player,api){
 const born=[],cleared=[];let active=api.active();
 for(const s of states.values()){
  if(s.cleared)continue;
  for(const id of s.live)if(!api.alive(id))s.live.delete(id);
  if(s.issued===s.c.count&&!s.live.size){
   if(s.wave>=s.c.waves){s.cleared=true;cleared.push(s.object.id);continue;}
   s.wave++;s.issued=0;s.next=time+s.c.delay;
  }
  if(api.inactive(s.object.id))continue;
  if(!s.started){
   if(s.c.trigger==='near'&&Math.hypot(player.x-s.object.x,player.z-s.object.z)>s.c.distance)continue;
   s.started=true;s.next=time;
  }
  if(s.issued>=s.c.count||active>=ACTIVE_LIMIT||time<s.next)continue;
  const serial=s.serial+1;let child=null;
  for(let i=0;i<16;i++){
   const angle=(serial*2.399963+i*Math.PI/8),r=s.c.radius*(i<8?1:.6);
   const x=s.object.x+Math.cos(angle)*r,z=s.object.z+Math.sin(angle)*r;
   if(!api.safe(x,z,s.object))continue;
   child={id:api.id(s.object.id,serial),obj:'enemy',x,z,rotation:Math.round(angle*180/Math.PI)%360,scale:s.object.scale,heightOffset:0,channel:s.object.channel,enemy:{...s.c.enemy},lootTable:s.object.lootTable,properties:{name:''}};break;
  }
  if(!child){s.next=time+.75;continue;}
  api.spawn(child);s.serial=serial;s.issued++;s.live.add(child.id);active++;born.push(child);s.next=time+s.c.interval;
 }
 return {born,cleared};
}
export function preload(objects){return objects.concat(objects.filter(o=>o.obj==='spawner').map(o=>({...o,obj:'enemy',enemy:config(o.spawner).enemy})));}
