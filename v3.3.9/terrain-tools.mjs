// WorldForge 3.3.9 — brush algorithms using the existing terrain schema.
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),mix=(a,b,t)=>a+(b-a)*t;
export const PRESETS={fine:{radius:.5,strength:.3,soft:.8,profile:'smooth'},natural:{radius:1.5,strength:.55,soft:.9,profile:'smooth'},broad:{radius:3.5,strength:.65,soft:1,profile:'smooth'},hard:{radius:1,strength:.8,soft:.15,profile:'linear'}};
export function falloff(d,soft=.75,profile='smooth'){
 if(!Number.isFinite(d)||d>=1)return 0;
 const inner=1-clamp(soft,.05,1);
 if(d<=inner)return 1;
 const t=clamp((1-d)/(1-inner),0,1);
 return profile==='linear'?t:profile==='hard'?1:t*t*(3-2*t);
}
export function normalize(s={}){
 const num=(v,d,l,h)=>Number.isFinite(v)?clamp(v,l,h):d;
 return {radius:num(s.radius,1.5,.25,6),strength:num(s.strength,.65,.05,1),soft:num(s.soft,.75,.05,1),profile:['smooth','linear','hard'].includes(s.profile)?s.profile:'smooth',mode:s.mode==='stamp'?'stamp':'continuous',heightMode:s.heightMode==='fixed'?'fixed':'sample',height:num(s.height,0,-2.5,6),spacing:num(s.spacing,.20,.12,.5)};
}
export function paintKind(T,kind){return T.PAINT_KINDS.includes(kind)||kind==='paintblend';}
export function points(from,to,radius,spacing=.20){
 if(!to)return [];if(!from)return [{x:to.x,z:to.z}];
 const d=Math.hypot(to.x-from.x,to.z-from.z),step=Math.max(.06,radius*spacing);
 if(d<step)return [];
 const n=Math.min(128,Math.ceil(d/step));
 return Array.from({length:n},(_,i)=>({x:mix(from.x,to.x,(i+1)/n),z:mix(from.z,to.z,(i+1)/n)}));
}
function visit(T,x,z,r,res,fn){
 const step=T.SIZE/(res-1);
 for(let j=Math.max(0,Math.floor((z-r-T.MIN)/step));j<=Math.min(res-1,Math.ceil((z+r-T.MIN)/step));j++)for(let i=Math.max(0,Math.floor((x-r-T.MIN)/step));i<=Math.min(res-1,Math.ceil((x+r-T.MIN)/step));i++){
  const px=T.MIN+i*step,pz=T.MIN+j*step,d=Math.hypot(px-x,pz-z)/r;
  if(d<1)fn(i,j,px,pz,d);
 }
}
export function apply(T,w,hit,raw){
 if(!hit||!T.inBounds(hit.x,hit.z))return false;
 const s=normalize(raw),kind=raw.kind,x=hit.x,z=hit.z,r=s.radius;
 let changed=false;
 if(paintKind(T,kind)){
  const res=T.PAINT_RES,p=w.terrain.paint,blend=kind==='paintblend',old=blend?p.slice():p,target=T.PAINT_KINDS.indexOf(kind);
  visit(T,x,z,r,res,(i,j,px,pz,d)=>{
   const a=clamp((blend?.55:.48)*s.strength*falloff(d,s.soft,s.profile),0,1);if(a<.012)return;
   const k=j*res+i,v=T.unpackWeights(old[k]);let next;
   if(blend){const sum=v.map(()=>0);let n=0;for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
    const xx=i+dx,zz=j+dz;if(xx<0||zz<0||xx>=res||zz>=res)continue;
    const q=T.unpackWeights(old[zz*res+xx]);for(let l=0;l<sum.length;l++)sum[l]+=q[l];n++;
   }next=T.packWeights(v.map((q,l)=>mix(q,sum[l]/n,a)));}
   else{if(v[target]===31)return;next=T.packWeights(v.map((q,l)=>q*(1-a)+(l===target?31*a:0)));
    if(next===p[k]&&a>=.035){let donor=-1;for(let l=0;l<v.length;l++)if(l!==target&&v[l]>0&&(donor<0||v[l]>v[donor]))donor=l;if(donor>=0){v[donor]--;v[target]++;next=T.packWeights(v);}}
   }
   if(next!==p[k]){p[k]=next;changed=true;}
  });return changed;
 }
 if(!['raise','lower','flatten','smooth','water','land'].includes(kind))return false;
 const res=T.RES,h=w.terrain.heights,old=kind==='smooth'?h.slice():h,target=Number.isFinite(raw.flatten)?clamp(raw.flatten,-2.5,6):T.heightAt(w,x,z);
 visit(T,x,z,r,res,(i,j,px,pz,d)=>{
  const k=j*res+i,v=old[k]/100,weight=falloff(d,s.soft,s.profile),f=s.strength*weight;let next=v;
  if(kind==='raise')next=v+.18*f;
  else if(kind==='lower')next=v-.18*f;
  else if(kind==='flatten')next=mix(v,target,.36*f);
  else if(kind==='water')next=mix(v,Math.min(v,-1.35),.36*f);
  else if(kind==='land'&&v<T.WATER+.12)next=mix(v,.12,.40*f);
  else if(kind==='smooth'){
   const span=Math.max(1,Math.min(4,Math.round(r*.9))),sum={n:0,v:0};
   for(let dz=-span;dz<=span;dz++)for(let dx=-span;dx<=span;dx++){
    const xx=i+dx,zz=j+dz;if(xx<0||zz<0||xx>=res||zz>=res)continue;
    const k2=1/(1+dx*dx+dz*dz);sum.v+=old[zz*res+xx]*k2;sum.n+=k2;
   }next=mix(v,sum.v/(sum.n*100),.48*f);
  }
  // Protect the complete heightfield cell around the player's spawn.
  if(Math.abs(px-w.spawn.x)<=T.STEP+.25&&Math.abs(pz-w.spawn.z)<=T.STEP+.25)next=Math.max(next,T.WATER+.12);
  const q=Math.round(clamp(next,-2.5,6)*100);if(q!==h[k]){h[k]=q;changed=true;}
 });return changed;
}
