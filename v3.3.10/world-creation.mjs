// WorldForge 3.3.10 — bounded path and area operations on the original heightfield.
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),mix=(a,b,t)=>a+(b-a)*t;
export const PRESETS={trail:{shape:'path',width:1,material:'dirt',heightMode:'keep',edge:.45},road:{shape:'path',width:2,material:'stone',heightMode:'level',edge:.3},meadow:{shape:'ellipse',width:2,material:'grass',heightMode:'keep',edge:.7},plateau:{shape:'rect',width:2,material:'grass',heightMode:'level',edge:.35},pond:{shape:'ellipse',width:2,material:'sand',heightMode:'water',edge:.6}};
export function settings(s={}){
 const n=(v,d,l,h)=>Number.isFinite(v)?clamp(v,l,h):d;
 return {shape:['path','rect','ellipse'].includes(s.shape)?s.shape:'path',width:n(s.width,1,.5,6),edge:n(s.edge,.4,0,1),material:['none','grass','dirt','sand','stone','snow','mud'].includes(s.material)?s.material:'dirt',heightMode:['keep','level','water'].includes(s.heightMode)?s.heightMode:'keep',height:n(s.height,0,-2.5,6)};
}
export function ready(points,s){return points.length>=2&&(s.shape==='path'?points.some((p,i)=>i>0&&Math.hypot(p.x-points[i-1].x,p.z-points[i-1].z)>.05):Math.abs(points[1].x-points[0].x)>=.25&&Math.abs(points[1].z-points[0].z)>=.25);}
export function addPoint(points,p,s,min=-11.5,max=11.5){
 if(!p||![p.x,p.z].every(Number.isFinite))return points;
 const q={x:clamp(p.x,min,max),z:clamp(p.z,min,max)};
 if(s.shape!=='path'&&points.length>=2)return [points[0],q];
 if(points.length>=32||points.length&&Math.hypot(q.x-points.at(-1).x,q.z-points.at(-1).z)<.05)return points;
 return [...points,q];
}
export function distanceToSegment(x,z,a,b){const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-a.x-t*dx,z-a.z-t*dz);}
export function weight(x,z,points,s){
 if(!ready(points,s))return 0;
 let d;
 if(s.shape==='path'){d=Infinity;for(let i=1;i<points.length;i++)d=Math.min(d,distanceToSegment(x,z,points[i-1],points[i]));d/=s.width/2;}
 else{const [a,b]=points,cx=(a.x+b.x)/2,cz=(a.z+b.z)/2,rx=Math.abs(a.x-b.x)/2,rz=Math.abs(a.z-b.z)/2,u=Math.abs(x-cx)/rx,v=Math.abs(z-cz)/rz;d=s.shape==='rect'?Math.max(u,v):Math.hypot(u,v);}
 if(d>=1)return 0;if(s.edge===0||d<=1-s.edge)return 1;
 const t=clamp((1-d)/s.edge,0,1);return t*t*(3-2*t);
}
export function bounds(points,s){const margin=s.shape==='path'?s.width/2:0;return {x0:Math.min(...points.map(p=>p.x))-margin,x1:Math.max(...points.map(p=>p.x))+margin,z0:Math.min(...points.map(p=>p.z))-margin,z1:Math.max(...points.map(p=>p.z))+margin};}
export function preview(points,s){
 if(!points.length)return [];
 if(s.shape==='path')return [{points:points.slice(),width:s.width,closed:false}];
 if(points.length<2)return [];
 const [a,b]=points,cx=(a.x+b.x)/2,cz=(a.z+b.z)/2,rx=Math.abs(a.x-b.x)/2,rz=Math.abs(a.z-b.z)/2;
 if(s.shape==='rect')return [{closed:true,points:[{x:a.x,z:a.z},{x:b.x,z:a.z},{x:b.x,z:b.z},{x:a.x,z:b.z}]}];
 return [{closed:true,points:Array.from({length:48},(_,i)=>({x:cx+rx*Math.cos(i*Math.PI/24),z:cz+rz*Math.sin(i*Math.PI/24)}))}];
}
export function apply(T,w,points,raw){
 const s=settings(raw);if(!ready(points,s))return {changed:false,heights:0,paint:0};
 const b=bounds(points,s),p=w.terrain.paint,h=w.terrain.heights;let hc=0,pc=0;
 function visit(res,fn){const step=T.SIZE/(res-1);for(let j=Math.max(0,Math.floor((b.z0-T.MIN)/step));j<=Math.min(res-1,Math.ceil((b.z1-T.MIN)/step));j++)for(let i=Math.max(0,Math.floor((b.x0-T.MIN)/step));i<=Math.min(res-1,Math.ceil((b.x1-T.MIN)/step));i++){const x=T.MIN+i*step,z=T.MIN+j*step,a=weight(x,z,points,s);if(a>0)fn(j*res+i,x,z,a);}}
 if(s.heightMode!=='keep')visit(T.RES,(k,x,z,a)=>{const old=h[k]/100,target=s.heightMode==='water'?Math.min(old,-1.35):s.height;let v=mix(old,target,a);if(Math.abs(x-w.spawn.x)<=T.STEP+.25&&Math.abs(z-w.spawn.z)<=T.STEP+.25)v=Math.max(v,T.WATER+.12);const q=Math.round(clamp(v,-2.5,6)*100);if(q!==h[k]){h[k]=q;hc++;}});
 const target=T.PAINT_KINDS.indexOf(s.material);
 if(target>=0)visit(T.PAINT_RES,(k,x,z,a)=>{const old=T.unpackWeights(p[k]),q=T.packWeights(old.map((v,i)=>v*(1-a)+(i===target?31*a:0)));if(q!==p[k]){p[k]=q;pc++;}});
 return {changed:hc+pc>0,heights:hc,paint:pc};
}
