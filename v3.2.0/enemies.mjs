// WorldForge 1.7.1 — deterministic local enemy state machine.
export const TYPES={
 slime:{name:'Slimklat',hp:3,speed:.80,detect:3,patrol:1.0,range:2.2,windup:.50,recovery:.85,damage:1},
 hunter:{name:'Skovjæger',hp:2,speed:1.65,detect:4.2,patrol:1.5,range:.44,windup:.32,recovery:.65,damage:1},
 guardian:{name:'Stenvogter',hp:6,speed:.58,detect:3.4,patrol:.75,range:.70,windup:.85,recovery:1.45,damage:2}
};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const finite=(v,d,min,max)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,min,max):d;
export function config(v={}){
 if(!v||typeof v!=='object')v={};
 const type=Object.hasOwn(TYPES,v.type)?v.type:'slime',d=TYPES[type];
 return {type,behavior:['patrol','guard','passive'].includes(v.behavior)?v.behavior:'patrol',hp:Math.round(finite(v.hp,d.hp,1,100)),damage:finite(v.damage,d.damage,0,10),attackSpeed:finite(v.attackSpeed,1,.25,4),speed:finite(v.speed,d.speed,.2,3),detect:finite(v.detect,d.detect,1,7),patrol:finite(v.patrol,d.patrol,0,4)};
}
export function createEnemy(o){
 const cfg=config(o.enemy);
 return {hp:cfg.hp,max:cfg.hp,flashUntil:0,config:cfg,x:o.x,z:o.z,dir:o.rotation*Math.PI/180,state:'patrol',until:0,phase:0,target:null};
}
export function attackRange(o,e){return e.config.type==='slime'?Math.min(e.config.detect,Math.max(1.0,2.2*Math.sqrt(o.scale))):TYPES[e.config.type].range*o.scale+.10;}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const face=(e,p)=>{if(distance(e,p)>.005)e.dir=Math.atan2(p.x-e.x,p.z-e.z);};
function move(e,target,step,walkable,o){
 const d=distance(e,target);if(d<.015||step<=0)return false;
 const a=Math.atan2(target.x-e.x,target.z-e.z),len=Math.min(step,d);
 // Small local detours around obstacles; no teleportation or global pathfinding.
 for(const offset of [0,.62,-.62,1.18,-1.18]){
  const dir=a+offset,x=e.x+Math.sin(dir)*len,z=e.z+Math.cos(dir)*len;
  if(walkable(o,e.x,e.z,x,z)){e.x=x;e.z=z;e.dir=dir;return true;}
 }return false;
}
export function updateEnemy(o,e,player,dt,time,walkable,visible,hit){
 if(e.hp<=0){e.state='dead';return;}
 dt=clamp(dt,0,.05);
 if(e.knockback){const k=e.knockback,step=k.left*Math.min(1,dt/Math.max(.001,k.time)),x=e.x+k.x*step,z=e.z+k.z*step;if(walkable(o,e.x,e.z,x,z)){e.x=x;e.z=z;}else{k.left=0;}k.left-=step;k.time-=dt;if(k.time<=.0001||k.left<=.0001)e.knockback=null;return;}
 const cfg=e.config,stats=TYPES[cfg.type],range=attackRange(o,e),d=distance(e,player);
 const leash=Math.max(cfg.detect+1,cfg.patrol+1.5),fromHome=distance(e,o);
 const sees=cfg.behavior!=='passive'&&d<=cfg.detect&&(cfg.type==='slime'||distance(player,o)<=leash)&&visible(o,e,player);
 if(e.state==='windup'){
  if(cfg.type==='slime'){if(!sees||d>range){e.state='patrol';}else{face(e,player);if(time<e.until)return;hit(cfg.damage,o,e);e.state='recover';e.until=time+stats.recovery/cfg.attackSpeed;return;}}
  if(e.state==='windup'){
  if(time<e.until)return;
  // A telegraphed strike hits only if still close, in front and unobstructed.
  const a=Math.atan2(player.x-e.x,player.z-e.z),delta=Math.atan2(Math.sin(a-e.dir),Math.cos(a-e.dir));
  if(d<=range+.15&&(d<.10||Math.abs(delta)<1.15)&&visible(o,e,player))hit(cfg.damage,o,e);
  e.state='recover';e.until=time+stats.recovery/cfg.attackSpeed;return;
  }
 }
 if(e.state==='recover'){if(time<e.until){if(cfg.type==='slime'){if(sees){face(e,player);if(d>range)move(e,player,Math.min(cfg.speed*dt,d-range),walkable,o);}else if(fromHome>Math.max(.15,cfg.behavior==='guard'?0:cfg.patrol))move(e,o,cfg.speed*.8*dt,walkable,o);}return;}e.state='patrol';}
 if(sees&&(cfg.type==='slime'||fromHome<=leash)){
  if(d<=range){face(e,player);e.state='windup';e.until=time+stats.windup/cfg.attackSpeed;return;}
  e.state='chase';move(e,player,cfg.type==='slime'?Math.min(cfg.speed*dt,d-range):cfg.speed*dt,walkable,o);return;
 }
 if(fromHome>Math.max(.15,cfg.behavior==='guard'?0:cfg.patrol)){
  e.state='return';move(e,o,cfg.speed*.8*dt,walkable,o);return;
 }
 if(cfg.behavior==='guard'||cfg.patrol===0){e.state='idle';return;}
 e.state='patrol';e.phase+=dt*.75;
 const a=o.rotation*Math.PI/180;
 const p={x:o.x+Math.sin(e.phase)*cfg.patrol*Math.cos(a),z:o.z-Math.sin(e.phase)*cfg.patrol*Math.sin(a)};
 move(e,p,cfg.speed*.5*dt,walkable,o);
}
