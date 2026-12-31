// WorldForge 3.0.10 — Asset 103.1, four authored LODs and a compact core collider.
import {natureObjects} from '../v3.0.9/pine-102.mjs';
import {oakLevel} from '../v3.0.8/oak-101.mjs';
export const BUSH_HEIGHT=1.2;
export const BUSH_SCALE=.65/BUSH_HEIGHT;
export const BUSH_TRIANGLES=[9732,3999,1200,599];
export const BUSH_CORE=[.29,.33,.52]; // world units, multiplied by object scale
export function bushLevel(distance,scale,previous,options){return oakLevel(distance/.75,scale,previous,options);}
export function bushContains(base,o,x,z,pad=0){
 const p=base.local(o,x,z),r=Math.max(0,pad)/o.scale;
 return (p.x/(BUSH_CORE[0]+r))**2+(p.z/(BUSH_CORE[1]+r))**2<=1;
}
export function worldObjects(base,active=()=>globalThis.WF3BushActive===true){
 const nature=natureObjects(base),dims=nature.dims;
 Object.defineProperty(dims,'bush',{enumerable:true,get:()=>active()?BUSH_CORE:base.dims.bush});
 return {...nature,dims,contains(o,x,z,pad=0){return o.obj==='bush'&&active()?bushContains(base,o,x,z,pad):nature.contains(o,x,z,pad);}};
}
