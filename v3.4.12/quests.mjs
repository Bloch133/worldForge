// WorldForge 3.4.9: prerequisite chains with concurrent multi-objective NPC quests.
import {capacity} from './spawners.mjs';
import {loot} from '../v2.1.13/inventory.mjs';
export const TYPES={collect:'Saml krystaller',defeat:'Besejr fjender',visit:'Besøg checkpoint',switch:'Aktivér kontakt',chest:'Åbn skattekister',talk:'Tal med NPC'};
export const TARGET_KINDS={visit:'checkpoint',switch:'switch',talk:'npc'};
const COUNT_KINDS={collect:'crystal',defeat:'enemy',chest:'chest'};
const txt=(v,d,m)=>typeof v==='string'&&v.trim()?v.trim().slice(0,m):d;
const num=(v,d,l,h)=>Number.isFinite(v)?Math.max(l,Math.min(h,Math.round(v))):d;
export function objective(v={}){v=v&&typeof v==='object'?v:{};return {type:Object.hasOwn(TYPES,v.type)?v.type:'collect',count:num(v.count,3,1,99),target:typeof v.target==='string'?v.target.slice(0,80):''};}
export function config(v={}){v=v&&typeof v==='object'?v:{};return {enabled:v.enabled===true,kind:v.kind==='main'?'main':'side',...objective(v),requires:[...new Set((Array.isArray(v.requires)?v.requires:[]).filter(x=>typeof x==='string'&&x.length>0&&x.length<=80))].slice(0,2),extra:Array.isArray(v.extra)?v.extra.slice(0,2).map(objective):[],title:txt(v.title,'Et nyt eventyr',60),description:txt(v.description,'Fuldfør opgaven og vend tilbage til mig.',500),xp:num(v.xp,25,0,500),loot:loot(v.loot)};}
export function objectives(q){return [objective(q),...(Array.isArray(q?.extra)?q.extra.slice(0,2).map(objective):[])];}
export function objectiveRequired(q){return Object.hasOwn(TARGET_KINDS,q.type)?1:q.count;}
export function required(q){return objectives(q).reduce((n,o)=>n+objectiveRequired(o),0);}
export function createQuests(objects){return new Map(objects.filter(o=>o.obj==='npc'&&o.npc?.quest?.enabled).map(o=>[o.id,{id:o.id,giver:o.npc.name,quest:config(o.npc.quest),state:config(o.npc.quest).requires.length?'locked':'available',progress:0,steps:objectives(o.npc.quest).map(()=>0)}]));}
export function issue(raw,objects){const q=config(raw);if(!q.enabled)return '';const chain=dependencyIssue(q,objects);if(chain)return chain;const seen=new Set();for(const [i,o] of objectives(q).entries()){const kind=TARGET_KINDS[o.type],key=kind?o.type+':'+o.target:o.type;if(seen.has(key))return 'Delmål '+(i+1)+' gentager et tidligere mål.';seen.add(key);if(kind){if(!objects.some(x=>x.obj===kind&&x.id===o.target))return 'Delmål '+(i+1)+': Vælg et eksisterende mål ('+TYPES[o.type]+').';}else{const total=objects.filter(x=>x.obj===COUNT_KINDS[o.type]).length+(o.type==='defeat'?objects.filter(x=>x.obj==='spawner').reduce((n,x)=>n+capacity(x),0):0);if(o.count>total)return 'Delmål '+(i+1)+': Målet kræver '+o.count+'; verden indeholder '+total+'.';}}return '';}
// Validate the full dependency graph, including missing or disabled mission givers.
export function dependencyIssue(raw,objects){
 const q=config(raw),byId=new Map(objects.filter(o=>o.obj==='npc'&&o.npc?.quest?.enabled).map(o=>[o.id,config(o.npc.quest)]));
 const checked=new Set(),path=new Set();
 function visit(id){
  if(path.has(id))return 'Missionskæden indeholder en cirkulær afhængighed.';
  if(checked.has(id))return '';
  const next=byId.get(id);if(!next)return 'En forudsætningsmission mangler eller er deaktiveret.';
  path.add(id);for(const dep of next.requires){const err=visit(dep);if(err)return err;}path.delete(id);checked.add(id);return '';
 }
 for(const id of q.requires){const err=visit(id);if(err)return err;}return '';
}
export function unmet(s,states){return (s.quest.requires||[]).filter(id=>states.get(id)?.state!=='complete');}
export function unlock(states){
 const unlocked=[];for(const s of states.values())if(s.state==='locked'&&!unmet(s,states).length){s.state='available';unlocked.push(s);}return unlocked;
}
export function references(raw,id){const q=config(raw);return q.requires.includes(id)||objectives(q).some(o=>TARGET_KINDS[o.type]&&o.target===id);}
export function accept(s,objects){if(!s||s.state!=='available'||issue(s.quest,objects))return false;s.state='active';return true;}
export function update(states,e={}){let changed=false;for(const s of states.values()){if(s.state!=='active')continue;const goals=objectives(s.quest),steps=goals.map(o=>{const v=o.type==='collect'?e.taken:o.type==='defeat'?e.defeated:o.type==='chest'?e.chests:o.type==='visit'?Number(!!e.visited?.has(o.target)):o.type==='switch'?Number(!!e.switches?.has(o.target)):Number(!!e.talked?.has(o.target));return Math.min(objectiveRequired(o),Math.max(0,Number.isFinite(v)?v:0));});const progress=steps.reduce((a,b)=>a+b,0);if(progress!==s.progress||steps.some((v,i)=>v!==s.steps?.[i])){s.steps=steps;s.progress=progress;changed=true;}if(steps.every((v,i)=>v>=objectiveRequired(goals[i]))){s.state='ready';changed=true;}}return changed;}
export function turnIn(s){if(!s||s.state!=='ready')return false;s.state='complete';return true;}
export function mainComplete(states){return [...states.values()].every(s=>s.quest.kind!=='main'||s.state==='complete');}
export function rewardKey(worldId,npcId){return JSON.stringify([worldId,npcId]);}
