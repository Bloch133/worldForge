// WorldForge 3.2.1 — deterministic, distance-based slime patches, simulation time only.
export const LIFE=5, SLOW=.60, MAX_PATCHES=96;
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export function create(){return {patches:[],sources:new Map()};}
export function prune(s,time){for(let i=s.patches.length-1;i>=0;i--)if(time-s.patches[i].born>=LIFE)s.patches.splice(i,1);}
export function forget(s,id){s.sources.delete(id);}
export function radius(p,time){const age=Math.max(0,time-p.born);return p.r*clamp((LIFE-age)/1.4,0,1);}
export function deposit(s,id,ax,az,bx,bz,scale,time,sample,allowed){
 const distance=Math.hypot(bx-ax,bz-az);
 if(distance<1e-6)return;
 const spacing=clamp(.24*scale,.14,.60),r=clamp(.25*scale,.14,.68);
 let source=s.sources.get(id);
 if(!source){source={carry:0};s.sources.set(id,source);}
 const emit=(x,z)=>{if(!allowed(x,z))return;const y=sample(x,z);if(!Number.isFinite(y))return;
  s.patches.push({x,y,z,r,born:time,seed:Math.sin(x*37.2+z*19.7)*43758.5%1});if(s.patches.length>MAX_PATCHES)s.patches.shift();};
 if(!source.started){emit(ax,az);source.started=true;}
 let offset=spacing-source.carry;
 while(offset<=distance+1e-8){const t=clamp(offset/distance,0,1);emit(ax+(bx-ax)*t,az+(bz-az)*t);offset+=spacing;}
 source.carry=(source.carry+distance)%spacing;
}
export function speedFactor(s,p,time,heroScale=1){
 if(!p.grounded)return 1;
 for(const q of s.patches){const r=radius(q,time);if(r<.025||Math.abs(p.y-q.y)>.16)continue;
  const reach=r+heroScale*.12;if((p.x-q.x)**2+(p.z-q.z)**2<=reach*reach)return SLOW;}
 return 1;
}
