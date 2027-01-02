import {terrain} from './terrain.mjs';
// WorldForge 3.3.7: precise, bounded editor transforms.
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export const STEPS=[.1,.25,.5,1,2],ANGLES=[1,5,15,30,45,90];
export function step(v,allowed,fallback){const n=Number(v);return allowed.includes(n)?n:fallback;}
export function round(v){return Math.round(v*1000)/1000;}
export function snap(v,enabled,grid=.5){if(!Number.isFinite(v))return 0;const g=step(grid,STEPS,.5);return round(enabled?Math.round(v/g)*g:v);}
export function normalize(prop,v){if(typeof v!=='number'||!Number.isFinite(v))return null;switch(prop){case 'x':case 'z':return round(clamp(v,terrain.MIN+.5,terrain.MAX-.5));case 'rotation':return round(((v%360)+360)%360)%360;case 'scale':return round(clamp(v,.25,3));case 'heightOffset':return round(clamp(v,0,5));default:return null;}}
export function offset(prop,v,d){return normalize(prop,v+d);}
export function align(o,grid){return {...o,x:normalize('x',snap(o.x,true,grid)),z:normalize('z',snap(o.z,true,grid))};}
