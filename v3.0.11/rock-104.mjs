// WorldForge 3.0.11 — Rock 104.1, four authored LODs and local-space collision.
import {worldObjects} from '../v3.0.10/bush-103.mjs';
import {oakLevel} from '../v3.0.8/oak-101.mjs';
export const ROCK_HEIGHT=1.2;
export const ROCK_SCALE=.65/ROCK_HEIGHT;
export const ROCK_TRIANGLES=[5996,2400,800,240];
export const ROCK_CORE=[.45,.49,.65];
export function rockLevel(distance,scale,previous,options){return oakLevel(distance/.75,scale,previous,options);}
export function rockContains(base,o,x,z,pad=0){
 const p=base.local(o,x,z),r=Math.max(0,pad)/o.scale;
 return (p.x/(ROCK_CORE[0]+r))**2+(p.z/(ROCK_CORE[1]+r))**2<=1;
}
export function allObjects(base,active=()=>globalThis.WF3RockActive===true){
 const previous=worldObjects(base),dims=previous.dims;
 Object.defineProperty(dims,'rock',{enumerable:true,get:()=>active()?ROCK_CORE:base.dims.rock});
 return {...previous,dims,contains(o,x,z,pad=0){return o.obj==='rock'&&active()?rockContains(base,o,x,z,pad):previous.contains(o,x,z,pad);}};
}
