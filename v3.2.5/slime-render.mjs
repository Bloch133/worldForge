// WorldForge 3.2.5: cache terrain geometry, retain all gameplay and close effects.
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export function quality({mode='auto',scale=1,mobile=false,battery=false}={}){return mode==='performance'||battery||scale<=.75?0:mode==='quality'?2:mobile?1:2;}
export function radiusStep(r,base){return base>0?clamp(Math.round(r/base*16),0,16):0;}
const colors={main:[66/255,238/255,105/255],edge:[19/255,125/255,71/255],shine:[195/255,1,188/255]};
function tri(v,a,b,c,color){for(const p of [a,b,c])v.push(...p,...color);}
export function patchGeometry(p,step,detail,sample){
 const v=[],r=p.r*step/16;if(r<.025)return v;
 const n=detail===0?8:detail===1?10:12,phase=p.seed*6.28,center=[p.x,p.y+.075,p.z];
 const ring=(k,offset)=>Array.from({length:n},(_,i)=>{const a=i*2*Math.PI/n+phase,rr=r*k*(1+.10*Math.sin(i*2.7+phase)),x=p.x+Math.cos(a)*rr,z=p.z+Math.sin(a)*rr;return [x,sample(x,z)+offset,z];});
 const inner=ring(.74,.075),outer=ring(1,.06);
 for(let i=0;i<n;i++){const j=(i+1)%n;tri(v,center,inner[j],inner[i],colors.main);tri(v,inner[i],outer[i],outer[j],colors.edge);tri(v,inner[i],outer[j],inner[j],colors.edge);}
 const x=p.x-r*.22,z=p.z-r*.20,h=r*.16,m=detail===0?5:8,c=[x,sample(x,z)+.09,z];
 const ringH=Array.from({length:m},(_,j)=>{const a=j*Math.PI*2/m,xx=x+Math.cos(a)*h,zz=z+Math.sin(a)*h;return [xx,sample(xx,zz)+.09,zz];});
 for(let i=0;i<m;i++)tri(v,c,ringH[(i+1)%m],ringH[i],colors.shine);
 return v;
}
export function createTrailCache(){return {geometry:new WeakMap(),previous:[],detail:-1,world:null,data:[],builds:0,uploads:0};}
export function trailBatch(cache,patches,time,detail,sample,radius,world){
 const active=[];for(const p of patches){const r=radius(p,time),step=radiusStep(r,p.r);if(r>=.025&&step>0)active.push({p,step});}
 if(cache.world!==world){cache.world=world;cache.geometry=new WeakMap();cache.previous=[];cache.detail=-1;}
 if(cache.detail===detail&&active.length===cache.previous.length&&active.every((a,i)=>a.p===cache.previous[i].p&&a.step===cache.previous[i].step))return {changed:false,data:cache.data};
 const data=[];for(const a of active){let g=cache.geometry.get(a.p);if(!g||g.step!==a.step||g.detail!==detail){g={step:a.step,detail,vertices:patchGeometry(a.p,a.step,detail,sample)};cache.geometry.set(a.p,g);cache.builds++;}for(const v of g.vertices)data.push(v);}
 cache.previous=active;cache.detail=detail;cache.data=data;cache.uploads++;return {changed:true,data};
}
export function effectDetail(detail,distance){return distance>8?0:distance>4?Math.min(detail,1):detail;}
export function sphereSegments(detail,primary=false){return primary?(detail===2?[12,8]:[9,6]):detail===2?[8,5]:detail===1?[7,4]:[6,3];}
