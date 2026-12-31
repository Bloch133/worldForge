// Cosmetic death animation; no new enemies, no damage, no movement penalties.
export const SQUASH=.18,LIFE=1.65,MAX_BURSTS=16,CHUNKS=9;
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export function create(){return {bursts:[],serial:0,total:0};}
export function spawn(state,o,e,time,y){
 if(e.deathFX||e.hp>0||e.config?.type!=='slime')return null;
 e.deathFX=true;e.deathAt=time;
 const seed=++state.serial,scale=o.scale,parts=[];
 for(let i=0;i<CHUNKS;i++){
  const a=i*Math.PI*2/CHUNKS+seed*1.73+Math.sin(seed+i)*.16;
  const speed=(.70+((i*3+seed)%7)*.15)*Math.sqrt(scale);
  parts.push({vx:Math.cos(a)*speed,vz:Math.sin(a)*speed,vy:(1.10+((i+seed)%5)*.24)*Math.sqrt(scale),r:scale*(.065+(i%4)*.025),angle:a});
 }
 const burst={id:o.id,x:e.x,y,z:e.z,scale,born:time,parts};
 state.bursts.push(burst);state.total++;
 if(state.bursts.length>MAX_BURSTS)state.bursts.shift();
 return burst;
}
export function prune(s,time){for(let i=s.bursts.length-1;i>=0;i--)if(time-s.bursts[i].born>=LIFE)s.bursts.splice(i,1);}
export function squash(time,born){const t=clamp((time-born)/SQUASH,0,1);return {x:1+.45*t,y:1-.66*t,z:1+.45*t};}
export function fragment(b,p,time,sample,inBounds=()=>true){
 const age=time-b.born-SQUASH;if(age<0||time-b.born>=LIFE)return null;
 const flight=.50+((p.angle%1+1)%1)*.12,t=Math.min(age,flight);
 const x=b.x+p.vx*t,z=b.z+p.vz*t;if(!inBounds(x,z))return null;
 const ground=sample(x,z),fade=clamp((LIFE-(time-b.born))/.55,0,1),r=p.r*fade;
 if(!Number.isFinite(ground)||r<.008)return null;
 const raw=b.y+b.scale*.17+p.vy*t-4.8*t*t;
 const landed=age>=flight||raw<ground+r*.65;
 const wobble=landed?.50+.12*Math.sin(age*20)*Math.exp(-age*3):1+.18*Math.sin(age*22);
 return {x,z,y:Math.max(ground+r*.40,landed?ground+r*.40:raw),r,ry:r*wobble,rx:r*(landed?1.32:1),landed};
}
export function poolRadius(b,time){const age=time-b.born-SQUASH;if(age<0||time-b.born>=LIFE)return 0;return b.scale*(.22+.25*clamp(age/.22,0,1))*clamp((LIFE-(time-b.born))/.50,0,1);}
