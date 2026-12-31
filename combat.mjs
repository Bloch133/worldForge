import {createEnemy} from './enemies.mjs';
// Original WorldForge fantasy melee combat, independent of renderer.
export const WEAPONS={sword:{name:'Sværd',damage:1,range:.85,arc:1.04,cooldown:.48,duration:.32},hammer:{name:'Hammer',damage:2,range:.75,arc:1.30,cooldown:.85,duration:.55}};
export const weaponKey=v=>v==='hammer'?'hammer':'sword';
export function createCombat(objects){return {enemies:new Map(objects.filter(o=>o.obj==='enemy').map(o=>[o.id,createEnemy(o)])),nextAttack:0,swing:null,defeated:0,attackCount:0};}
export function enemyPosition(o,time){const d=Math.sin(time*1.6+o.z)*.32*o.scale,a=o.rotation*Math.PI/180;return {x:o.x+d*Math.cos(a),z:o.z-d*Math.sin(a)};}
export function swing(state,player,objects,time,weapon,scale,height,blocked=()=>false){
 if(time<state.nextAttack)return {started:false,hits:0,kills:0};
 const w=WEAPONS[weaponKey(weapon)],reach=w.range*(.75+.5*scale),dir=player.dir;
 state.nextAttack=time+w.cooldown;state.swing={start:time,end:time+w.duration,dir,weapon:weaponKey(weapon),reach,arc:w.arc,animationIndex:(state.attackCount||0)%3};state.attackCount=(state.attackCount||0)+1;
 let hits=0,kills=0;
 for(const o of objects){const e=state.enemies.get(o.id);if(!e||e.hp<=0)continue;const p=e,dx=p.x-player.x,dz=p.z-player.z,d=Math.hypot(dx,dz),a=Math.atan2(dx,dz),delta=Math.atan2(Math.sin(a-dir),Math.cos(a-dir));
 if(d>reach+.25*o.scale||(d>.15&&Math.abs(delta)>w.arc)||Math.abs(player.y-height({...o,x:p.x,z:p.z}))>.65*o.scale+.35*scale||blocked(player,p,o))continue;
 e.hp=Math.max(0,e.hp-w.damage);e.flashUntil=time+.20;hits++;if(!e.hp){kills++;state.defeated++;}
 }
 return {started:true,hits,kills};
}
export function progress(state,time){const a=state.swing;return a&&time>=a.start&&time<a.end?(time-a.start)/(a.end-a.start):-1;}
