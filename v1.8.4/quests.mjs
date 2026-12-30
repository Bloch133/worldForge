// WorldForge 1.7.3: optional per-NPC quests, independent of renderer.
import {loot} from './inventory.mjs';
export const TYPES={collect:'Saml krystaller',defeat:'Besejr fjender',visit:'Besøg checkpoint'};
const txt=(v,d,max)=>typeof v==='string'&&v.trim()?v.trim().slice(0,max):d;
const num=(v,d,min,max)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,Math.round(v))):d;
export function config(v={}){
 if(!v||typeof v!=='object')v={};
 return {enabled:v.enabled===true,kind:v.kind==='main'?'main':'side',type:Object.hasOwn(TYPES,v.type)?v.type:'collect',title:txt(v.title,'Et nyt eventyr',60),description:txt(v.description,'Fuldfør opgaven og vend tilbage til mig.',500),count:num(v.count,3,1,99),target:typeof v.target==='string'?v.target.slice(0,80):'',xp:num(v.xp,25,0,500),loot:loot(v.loot)};
}
export function createQuests(objects){
 return new Map(objects.filter(o=>o.obj==='npc'&&o.npc?.quest?.enabled).map(o=>[o.id,{id:o.id,giver:o.npc.name,quest:config(o.npc.quest),state:'available',progress:0}]));
}
export function required(q){return q.type==='visit'?1:q.count;}
export function issue(q,objects){
 if(!q.enabled)return '';
 if(q.type==='visit')return objects.some(o=>o.obj==='checkpoint'&&o.id===q.target)?'':'Vælg et eksisterende checkpoint.';
 const total=objects.filter(o=>o.obj===(q.type==='collect'?'crystal':'enemy')).length;
 return q.count>total?'Målet kræver '+q.count+'; verden indeholder '+total+'.':'';
}
export function accept(s,objects){
 if(!s||s.state!=='available'||issue(s.quest,objects))return false;
 s.state='active';return true;
}
export function update(states,{taken,defeated,visited}){
 let changed=false;
 for(const s of states.values()){
 if(s.state!=='active')continue;
 const q=s.quest,p=Math.min(required(q),q.type==='collect'?taken:q.type==='defeat'?defeated:visited.has(q.target)?1:0);
 if(p!==s.progress){s.progress=p;changed=true;}
 if(p>=required(q)){s.state='ready';changed=true;}
 }return changed;
}
export function turnIn(s){if(!s||s.state!=='ready')return false;s.state='complete';return true;}
export function mainComplete(states){return [...states.values()].every(s=>s.quest.kind!=='main'||s.state==='complete');}
export function rewardKey(worldId,npcId){return JSON.stringify([worldId,npcId]);}
