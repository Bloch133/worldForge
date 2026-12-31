// WorldForge 3.0.8 — Asset 101 authored LODs and trunk-only collision.
// 4 m source model mapped to the established 2.1 world-unit tree height.
export const OAK_SCALE=2.1/4;
export const OAK_RADIUS=.52*OAK_SCALE;
export const OAK_COLLISION_HEIGHT=1.85*OAK_SCALE;
export const OAK_TRIANGLES=[23518,9999,3000,600];
export function oakLevel(distance,scale=1,previous=0,{low=false,high=false,editor=false,disabled=false,factor=1}={}){
 if(editor||disabled||!Number.isFinite(distance))return 0;
 const f=Math.max(.65,Math.min(2.2,Math.sqrt(Math.max(.25,scale))))*(low?.8:high?1.25:1)*Math.max(.65,Math.min(1,factor));
 const a=[4.5,8,15].map(x=>x*f),h=.5*f;
 let level=Math.max(0,Math.min(3,previous||0));
 while(level<3&&distance>a[level]+h)level++;
 while(level>0&&distance<a[level-1]-h)level--;
 return level;
}
export function oakContains(o,x,z,pad=0){return Math.hypot(x-o.x,z-o.z)<=OAK_RADIUS*o.scale+pad;}
export function oakObjects(base,active=()=>globalThis.WF3OakActive===true){
 const dims={...base.dims};
 Object.defineProperty(dims,'tree',{enumerable:true,get:()=>active()?[OAK_RADIUS,OAK_RADIUS,OAK_COLLISION_HEIGHT]:base.dims.tree});
 return {...base,dims,contains(o,x,z,pad=0){return o.obj==='tree'&&active()?oakContains(o,x,z,pad):base.contains(o,x,z,pad);}};
}
