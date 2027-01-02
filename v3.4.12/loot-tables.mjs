// WorldForge 3.4.12 — one weighted bonus roll per loot source, optional physical drops.
import {loot} from '../v2.1.13/inventory.mjs';
export const RARITIES=['common','rare','legendary'];
export const LABELS={common:'Almindelig',rare:'Sjælden',legendary:'Legendarisk'};
export const COLORS={common:'c5d4dc',rare:'66a8f5',legendary:'ffd16b'};
const num=(v,d,l,h)=>Number.isFinite(v)?Math.max(l,Math.min(h,Math.round(v))):d;
const KINDS=['gold','potion','shield','sword','hammer','heal'];
export function config(v={}){
 v=v&&typeof v==='object'?v:{};
 const defaults=[{kind:'gold',amount:10,weight:70},{kind:'potion',amount:2,weight:25},{kind:'sword',amount:1,weight:5}];
 return {enabled:v.enabled===true,chance:num(v.chance,100,0,100),rows:RARITIES.map((rarity,i)=>{
  const raw=Array.isArray(v.rows)?v.rows[i]:null,def=defaults[i],kind=KINDS.includes(raw?.kind)?raw.kind:def.kind;
  return {rarity,kind,amount:num(raw?.amount,def.amount,1,kind==='gold'?500:kind==='heal'?3:kind==='sword'||kind==='hammer'?1:10),weight:num(raw?.weight,def.weight,0,100)};
 })};
}
export function roll(raw,random=Math.random,allowed=()=>true){
 const c=config(raw);if(!c.enabled||!c.chance||random()*100>=c.chance)return null;
 const rows=c.rows.filter(r=>r.weight>0&&allowed(r.kind)),total=rows.reduce((n,r)=>n+r.weight,0);if(!total)return null;
 let ticket=Math.max(0,Math.min(.999999999,random()))*total;let pick=rows[rows.length-1];for(const row of rows){ticket-=row.weight;if(ticket<0){pick=row;break;}}
 return {rarity:pick.rarity,reward:loot(['sword','hammer'].includes(pick.kind)?{weapon:pick.kind}:{[pick.kind]:pick.amount})};
}
export function drop(id,point,rolled){return {id,obj:'loot',x:point.x,z:point.z,rotation:0,scale:.85,heightOffset:0,channel:1,loot:rolled.reward,rarity:rolled.rarity,properties:{name:LABELS[rolled.rarity]}};}
export function refs(o){return ['enemy','spawner','chest','loot'].includes(o?.obj);}
