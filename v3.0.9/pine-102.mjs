import {oakObjects} from '../v3.0.8/oak-101.mjs';
export const PINE_SCALE=2.18/4;
export const PINE_RADIUS=.48*PINE_SCALE;
export const PINE_COLLISION_HEIGHT=1.15*PINE_SCALE;
export const PINE_TRIANGLES=[23999,9999,2999,600];
export function pineContains(o,x,z,pad=0){return Math.hypot(x-o.x,z-o.z)<=PINE_RADIUS*o.scale+pad;}
export function natureObjects(base,active=()=>globalThis.WF3PineActive===true){
 const oak=oakObjects(base),dims=oak.dims;
 Object.defineProperty(dims,'pine',{enumerable:true,get:()=>active()?[PINE_RADIUS,PINE_RADIUS,PINE_COLLISION_HEIGHT]:base.dims.pine});
 return {...oak,dims,contains(o,x,z,pad=0){return o.obj==='pine'&&active()?pineContains(o,x,z,pad):oak.contains(o,x,z,pad);}};
}
