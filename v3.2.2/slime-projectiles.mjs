// WorldForge 3.2.2: bounded projectile simulation and cosmetic impact particles.
export const SPEED=4.2,LIFE=1.6,MAX_SHOTS=48,MAX_IMPACTS=24,IMPACT_LIFE=.68;
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export function create(){return {impacts:[],serial:0,launched:0,hits:0};}
export function launch(shots,source,target,scale,heroScale,damage){
 if(shots.length>=MAX_SHOTS)return null;
 const dx=target.x-source.x,dz=target.z-source.z,d=Math.hypot(dx,dz),nx=d>.001?dx/d:Math.sin(source.dir||0),nz=d>.001?dz/d:Math.cos(source.dir||0);
 const r=Math.max(.075,.12*scale),front=Math.min((source.mouthZ??.32)*scale,d*.45);
 const x=source.x+nx*front,z=source.z+nz*front,y=Math.max(source.y+r+.035,source.y+(source.mouthY??.15)*scale);
 const tx=target.x-x,tz=target.z-z,ty=target.y+.42*heroScale-y,len=Math.hypot(tx,tz,ty)||1;
 const q={x,y,z,vx:tx/len*SPEED,vy:ty/len*SPEED,vz:tz/len*SPEED,r,life:LIFE,damage:Math.max(0,damage),age:0};shots.push(q);return q;
}
export function impact(state,q,kind,time,ground){
 const seed=++state.serial,particles=[];
 const reverse=Math.atan2(-q.vz,-q.vx);
 for(let i=0;i<7;i++){
  const a=kind==='ground'?i*2*Math.PI/7+seed*1.79:reverse+(i-3)*.51+Math.sin(seed+i)*.18;
  const speed=.75+((i*3+seed)%7)*.14;
  particles.push({vx:Math.cos(a)*speed,vz:Math.sin(a)*speed,vy:.75+((i+seed)%4)*.26,size:q.r*(.22+(i%3)*.075)});
 }
 const p={x:q.x,y:kind==='ground'?ground+.055:q.y,z:q.z,r:q.r,kind,born:time,particles};
 state.impacts.push(p);if(state.impacts.length>MAX_IMPACTS)state.impacts.shift();return p;
}
export function prune(state,time){for(let i=state.impacts.length-1;i>=0;i--)if(time-state.impacts[i].born>=IMPACT_LIFE)state.impacts.splice(i,1);}
export function tick(shots,state,dt,time,player,heroScale,world){
 let damage=0;prune(state,time);
 for(let i=shots.length-1;i>=0;i--){
  const q=shots[i],stepTime=Math.min(Math.max(0,dt),q.life);let remove=false;
  const n=Math.max(1,Math.ceil(stepTime*SPEED/.055)),h=stepTime/n;
  for(let j=0;j<n&&!remove;j++){
   q.x+=q.vx*h;q.y+=q.vy*h;q.z+=q.vz*h;q.age+=h;
   if(!world.inBounds(q.x,q.z)){remove=true;break;}
   const ground=world.height(q.x,q.z);
   if(q.y-q.r<=ground){impact(state,q,'ground',time,ground);remove=true;break;}
   if(world.blocked(q.x,q.z,q.r,q.y)){impact(state,q,'obstacle',time,ground);remove=true;break;}
   if(Math.hypot(q.x-player.x,q.z-player.z)<=q.r+.23*heroScale&&q.y>=player.y-q.r&&q.y<=player.y+.94*heroScale+q.r){
    impact(state,q,'player',time,ground);state.hits++;damage=Math.max(damage,q.damage);remove=true;
   }
  }
  q.life-=stepTime;
  if(remove||q.life<=1e-8)shots.splice(i,1);
 }
 return damage;
}
export function particlePose(p,d,time,sample){
 const age=Math.max(0,time-p.born),x=p.x+d.vx*age,z=p.z+d.vz*age;
 const y=p.y+d.vy*age-3.1*age*age,r=d.size*clamp((IMPACT_LIFE-age)/.25,0,1);
 if(age>=IMPACT_LIFE||r<.008||y<sample(x,z)+.02)return null;
 return {x,y,z,r};
}
export function splatRadius(p,time){
 if(p.kind!=='ground')return 0;
 const a=clamp((time-p.born)/IMPACT_LIFE,0,1);
 return p.r*(.75+1.9*Math.min(1,a*5))*clamp((1-a)*2.6,0,1);
}
