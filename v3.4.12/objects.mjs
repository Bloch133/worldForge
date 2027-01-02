// WorldForge 1.6.2: independent object instances and local-space footprints.
import {config as lootTableConfig,refs as hasLootTable} from './loot-tables.mjs';
import {config as bossConfig} from './bosses.mjs';
import {config as spawnerConfig} from './spawners.mjs';
import {config as enemyConfig} from '../v3.2.0/enemies.mjs';
import {terrain,sizeOf} from '../v3.4.3/terrain.mjs';
import {attach} from './dynamic-properties.mjs';
import {config as npcConfig} from './npcs.mjs';
import {loot} from '../v2.1.13/inventory.mjs';
export const KINDS=['fence','portal','flower','torch','arch','chest','spring','tree','pine','rock','block','house','bridge','crystal','goal','checkpoint','spikes','enemy','spawner','switch','gate','platform','bush','mushroom','barrel','lantern','stall','ruin','npc','loot','log'];
export const LIMIT=529;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const angle=v=>((v%360)+360)%360;
export const bounds=(x,z,size=terrain.SIZE)=>Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<=size/2&&Math.abs(z)<=size/2;
export const dims={tree:[.42,.42,2.2],pine:[.48,.48,2.1],rock:[.49,.44,.7],house:[.57,.57,1.7],fence:[.49,.12,.8],portal:[.54,.32,1.45],bridge:[.48,.49,.5],block:[.47,.47,.89],gate:[.49,.38,1.55],platform:[.46,.46,1.5],crystal:[.26,.26,.7],goal:[.38,.38,1.4],checkpoint:[.38,.38,1.4],enemy:[.33,.33,.7],spawner:[.42,.42,.55],flower:[.38,.38,.35],torch:[.2,.2,1.1],arch:[.46,.23,1.4],chest:[.32,.25,.5],spring:[.42,.42,.3],switch:[.35,.35,.1],spikes:[.4,.4,.4],bush:[.43,.43,.65],mushroom:[.28,.31,.65],barrel:[.28,.28,.70],lantern:[.22,.22,1.35],stall:[.65,.53,1.55],ruin:[.47,.36,1.55],npc:[.23,.23,.90],loot:[.22,.22,.52],log:[1,.43,.72]};
export const FLOAT_KINDS=['crystal','loot','platform'];
export const canFloat=k=>FLOAT_KINDS.includes(k);
export const altitude=o=>canFloat(o.obj)&&Number.isFinite(o.heightOffset)?clamp(o.heightOffset,0,5):0;
export function terrainNormal(sample,x,z){const h=.16,dx=(sample(x+h,z)-sample(x-h,z))/(2*h),dz=(sample(x,z+h)-sample(x,z-h))/(2*h),n=Math.hypot(dx,1,dz)||1;return [-dx/n,1/n,-dz/n];}
// Upright mobile actors remain independent of terrain inclination; floating objects keep their orientation.
export const groundNormal=(o,sample)=>altitude(o)>0||['crystal','loot','platform','enemy','npc','bridge'].includes(o.obj)?[0,1,0]:terrainNormal(sample,o.x,o.z);
export function tilt(v,n){const x=v[0],y=v[1],z=v[2],a=n[0],b=n[1],c=n[2],k=1/(1+b);return [(1-a*a*k)*x+a*y-a*c*k*z,-a*x+b*y-c*z,-a*c*k*x+c*y+(1-c*c*k)*z];}
export function clean(o,size=terrain.SIZE){
 if(!o||typeof o.id!=='string'||!o.id||o.id.length>80||!KINDS.includes(o.obj)||!bounds(o.x,o.z,size)||!Number.isFinite(o.rotation)||!Number.isFinite(o.scale)||o.scale<.25||o.scale>3)throw Error('Ugyldigt objekt.');
 return attach({id:o.id,obj:o.obj,x:o.x,z:o.z,rotation:angle(o.rotation),scale:o.scale,heightOffset:altitude(o),channel:[1,2,3,4].includes(o.channel)?o.channel:1,...(hasLootTable(o)?{lootTable:lootTableConfig(o.lootTable)}:{}),...(o.obj==='enemy'?{enemy:enemyConfig(o.enemy),boss:bossConfig(o.boss)}:{}),...(o.obj==='spawner'?{spawner:spawnerConfig(o.spawner)}:{}),...(o.obj==='npc'?{npc:npcConfig(o.npc)}:{}),...(['chest','loot'].includes(o.obj)?{loot:loot(o.loot,o.obj==='chest'&&o.loot===undefined)}:{})},o);
}
export function migrate(w){
 let placed;
 if(w.placed!==undefined){
 if(!Array.isArray(w.placed)||w.placed.length>LIMIT)throw Error('Ugyldig objektliste.');
 placed=w.placed.map(o=>clean(o,sizeOf(w)));
 if(new Set(placed.map(o=>o.id)).size!==placed.length)throw Error('Dublerede objekt-ID’er.');
 }else{
 placed=[];w.cells.forEach((c,i)=>{if(c.obj)placed.push(clean({id:'legacy-'+i,obj:c.obj,x:i%23-11,z:Math.floor(i/23)-11,rotation:0,scale:1,channel:c.channel||1}));});
 // Old worlds could hold up to 529 objects. Preserve all legacy instances.
 }
 return {...w,placed,cells:w.cells.map(c=>({...c,obj:''}))};
}
export function local(o,x,z){const a=o.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),dx=(x-o.x)/o.scale,dz=(z-o.z)/o.scale;return {x:dx*c-dz*s,z:dx*s+dz*c};}
export function contains(o,x,z,pad=0){const p=local(o,x,z),d=dims[o.obj];return Math.abs(p.x)<=d[0]+pad/o.scale&&Math.abs(p.z)<=d[1]+pad/o.scale;}
export function nearest(list,x,z,pad=.18){let best=null,dist=Infinity;for(const o of list){if(!contains(o,x,z,pad))continue;const d=Math.hypot(x-o.x,z-o.z);if(d<dist){best=o;dist=d;}}return best;}
export function raySelect(list,eye,ray,height){
 let best=null,closest=Infinity;
 for(const o of list){const a=o.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),p=local(o,eye[0],eye[2]),d=dims[o.obj],base=height(o);
 const origin=[p.x,(eye[1]-base)/o.scale,p.z],v=[(ray[0]*c-ray[2]*s)/o.scale,ray[1]/o.scale,(ray[0]*s+ray[2]*c)/o.scale],lo=[-d[0],-.06,-d[1]],hi=[d[0],d[2]+(o.obj==='bridge'?Math.max(0,-base/o.scale):0),d[1]];
 let t0=0,t1=closest;for(let i=0;i<3;i++){if(Math.abs(v[i])<1e-8){if(origin[i]<lo[i]||origin[i]>hi[i]){t0=Infinity;break;}}else{let a=(lo[i]-origin[i])/v[i],b=(hi[i]-origin[i])/v[i];t0=Math.max(t0,Math.min(a,b));t1=Math.min(t1,Math.max(a,b));}}
 if(t0<=t1&&t0<closest){closest=t0;best=o;}
 }return best;
}
export function placement(w,o,height,water,ignore=null){
 const size=sizeOf(w);if(!bounds(o.x,o.z,size))return 'Uden for verden';
 const d=dims[o.obj],a=o.rotation*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),rx=o.scale*(c*d[0]+s*d[1]),rz=o.scale*(s*d[0]+c*d[1]);
 if(Math.abs(o.x)+rx>size/2||Math.abs(o.z)+rz>size/2)return 'Objektet rager uden for verden';
 if(o.obj!=='bridge'&&height(o.x,o.z)+altitude(o)<=water+.04)return 'Placér på land';
 if(altitude(o)<.9&&contains(o,w.spawn.x,w.spawn.z,.18))return 'Startpositionen skal være fri';
 if(w.placed.some(q=>q.id!==ignore&&Math.hypot(q.x-o.x,q.z-o.z)<.06&&Math.abs(altitude(q)-altitude(o))<.25))return 'Flyt objektet lidt';
 if(!ignore&&w.placed.length>=LIMIT)return 'Objektgrænse nået';
 return '';
}
export function snap(v,enabled){return enabled?Math.round(v*2)/2:Math.round(v*1000)/1000;}
export function newId(){return globalThis.crypto?.randomUUID?.()||'obj-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);}
