import {createEnemy} from '../v3.2.0/enemies.mjs';
// WorldForge fantasy melee combat, independent of renderer.
export const WEAPONS={fists:{name:'Håndkraft',damage:.75,range:.46,arc:.92,cooldown:.40,duration:.36},sword:{name:'Sværd',damage:1,range:.85,arc:1.04,cooldown:.48,duration:.46},hammer:{name:'Hammer',damage:2,range:.75,arc:1.30,cooldown:.85,duration:.76}};
export const AIR_IMPACT=.42; // Animation timing only; damage is landing-triggered.
export const weaponKey=v=>v==='hammer'||v==='sword'?v:'fists';
export function createCombat(objects){return {enemies:new Map(objects.filter(o=>o.obj==='enemy').map(o=>[o.id,createEnemy(o)])),nextAttack:0,nextAirAttack:0,projectiles:[],swing:null,defeated:0,attackCount:0};}
export function enemyPosition(o,time){const d=Math.sin(time*1.6+o.z)*.32*o.scale,a=o.rotation*Math.PI/180;return {x:o.x+d*Math.cos(a),z:o.z-d*Math.sin(a)};}
export function canAttack(state,player,time){return time>=state.nextAttack&&!(state.swing?.air&&!state.swing.resolved)&&!(player.grounded===false&&(player.airAttackUsed||time<state.nextAirAttack));}
function hit(state,player,objects,time,scale,height,blocked){
 const a=state.swing;
 if(!a||a.resolved)return {hits:0,kills:0};
 a.resolved=true;
 let hits=0,kills=0;const hitIds=[];
 for(const o of objects){
  const e=state.enemies.get(o.id);if(!e||e.hp<=0)continue;
  const dx=e.x-player.x,dz=e.z-player.z,d=Math.hypot(dx,dz),angle=Math.atan2(dx,dz),delta=Math.atan2(Math.sin(angle-a.dir),Math.cos(angle-a.dir));
  const vertical=player.y-height({...o,x:e.x,z:e.z}),normalHeight=.65*o.scale+.35*scale;
  const inHeight=a.air?vertical>=-normalHeight&&vertical<=Math.max(normalHeight,1.7+.35*scale):Math.abs(vertical)<=normalHeight;
  const radial=a.weapon==='sword'||(a.air&&a.weapon==='hammer');
  if(d>a.reach+.25*o.scale||(!radial&&d>.15&&Math.abs(delta)>a.arc)||!inHeight||blocked(player,e,o))continue;
  e.hp=Math.max(0,e.hp-a.damage);e.flashUntil=time+.20;if(e.hp>0&&e.config.type==='slime'){const nx=d>.001?dx/d:Math.sin(a.dir),nz=d>.001?dz/d:Math.cos(a.dir);e.knockback={x:nx,z:nz,left:.34*o.scale,time:.18};e.state='recover';e.until=time+.18;}hits++;hitIds.push(o.id);if(!e.hp){kills++;state.defeated++;}
 }
 return {hits,kills,hitIds};
}
export function swing(state,player,objects,time,weapon,scale,height,blocked=()=>false){
 if(!canAttack(state,player,time))return {started:false,hits:0,kills:0};
 const w=WEAPONS[weaponKey(weapon)],air=player.grounded===false,reach=(air&&weaponKey(weapon)==='hammer'?1.15:w.range)*(.75+.5*scale),dir=player.dir;
 const duration=air?Math.max(.44,w.duration):w.duration;
 state.nextAttack=time+Math.max(w.cooldown,duration);
 state.swing={start:time,end:time+duration,impact:time+(air?duration*AIR_IMPACT:0),dir,weapon:weaponKey(weapon),reach,arc:w.arc,air,damage:w.damage*(air&&weaponKey(weapon)!=='fists'?2:1),resolved:false,animationIndex:(state.attackCount||0)%3};
 if(air){state.nextAirAttack=time+1.5;player.airAttackUsed=true;return {started:true,air:true,pending:true,hits:0,kills:0};}
 state.attackCount=(state.attackCount||0)+1;
 return {started:true,air:false,...hit(state,player,objects,time,scale,height,blocked)};
}
export function tickAttack(state,player,objects,time,scale,height,blocked=()=>false){
 const a=state.swing;
 if(!a?.air||a.resolved||player.grounded!==true)return null;
 a.landedAt=time;a.impact=time;a.end=time+.34;a.impactX=player.x;a.impactY=player.y;a.impactZ=player.z;
 state.nextAttack=Math.max(state.nextAttack,a.end);
 return {air:true,weapon:a.weapon,...hit(state,player,objects,time,scale,height,blocked)};
}
export function progress(state,time){const a=state.swing;if(!a||time<a.start)return -1;if(a.air&&!a.resolved)return Math.min(.62,(time-a.start)/Math.max(.001,a.end-a.start));if(time>=a.end)return -1;if(a.air)return .62+.38*Math.max(0,(time-a.landedAt)/Math.max(.001,a.end-a.landedAt));return (time-a.start)/(a.end-a.start);}
