import {normalizeLinks} from './portal-connections.mjs';
import {normalizeLinks as normalizeMissionLinks} from './progression.mjs';
import {config as weaponRules} from './weapon-rules.mjs';
// WorldForge 3.4.0 — locally authored adventures referencing saved worlds.
export const LIMIT=20,LEVEL_LIMIT=20;
export const DIFFICULTIES=['easy','normal','hard'];
const text=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
const copy=v=>JSON.parse(JSON.stringify(v));
export function normalize(raw={},id=''){
 raw=raw&&typeof raw==='object'?raw:{};
 const worlds=[...new Set((Array.isArray(raw.worlds)?raw.worlds:[]).filter(v=>typeof v==='string'&&v.length>0&&v.length<=80))].slice(0,LEVEL_LIMIT);
 const start=worlds.includes(raw.start)?raw.start:worlds[0]||'';
 if(start&&worlds[0]!==start){worlds.splice(worlds.indexOf(start),1);worlds.unshift(start);}
 return {id:text(raw.id,80)||id,title:text(raw.title,60),description:text(raw.description,600),difficulty:DIFFICULTIES.includes(raw.difficulty)?raw.difficulty:'normal',worlds,start:worlds[0]||'',weaponRules:weaponRules(raw.weaponRules,'inherit'),links:normalizeLinks(raw.links,worlds),missionLinks:normalizeMissionLinks(raw.missionLinks,worlds),updated:Number.isFinite(raw.updated)?raw.updated:0};
}
export function normalizeList(raw){
 const out=[],seen=new Set();for(const v of Array.isArray(raw)?raw:[]){const a=normalize(v);if(!a.id||seen.has(a.id))continue;seen.add(a.id);out.push(a);if(out.length>=LIMIT)break;}return out;
}
export function add(a,id){if(!id||a.worlds.includes(id)||a.worlds.length>=LEVEL_LIMIT)return a;return normalize({...a,worlds:[...a.worlds,id]});}
export function remove(a,id){const worlds=a.worlds.filter(v=>v!==id);return normalize({...a,worlds,start:worlds[0]||''});}
export function move(a,id,direction){const worlds=a.worlds.slice(),i=worlds.indexOf(id),j=i+direction;if(i<0||j<0||j>=worlds.length||![-1,1].includes(direction))return a;[worlds[i],worlds[j]]=[worlds[j],worlds[i]];return normalize({...a,worlds,start:worlds[0]});}
export function startAt(a,id){return a.worlds.includes(id)?normalize({...a,start:id}):a;}
export function issue(a,library,requireLevels=true){
 if(!a.title)return 'Giv eventyret en titel.';
 if(requireLevels&&!a.worlds.length)return 'Tilføj mindst én gemt verden.';
 if(a.worlds.some(id=>!library.some(w=>w.id===id)))return 'En eller flere verdener mangler i biblioteket.';
 return '';
}
export function upsert(raw,a){const rows=normalizeList(raw);if(!a.id||(!rows.some(r=>r.id===a.id)&&rows.length>=LIMIT))return null;return [normalize(a),...rows.filter(r=>r.id!==a.id)];}
export function createRun(a,library,validate){
 const err=issue(a,library);if(err)throw Error(err);
 return {adventure:copy(a),index:0,levels:a.worlds.map(id=>({id,world:copy(validate(library.find(w=>w.id===id).world))})),completed:[]};
}
export function current(run){return run?.levels[run.index]||null;}
export function markComplete(run,seconds){if(!current(run))return false;if(!run.completed.some(c=>c.index===run.index))run.completed.push({index:run.index,seconds:Math.max(0,Number(seconds)||0)});return true;}
export function next(run){return run&&run.completed.some(c=>c.index===run.index)?run.levels[run.index+1]||null:null;}
export function advance(run){if(!next(run))return false;run.index++;return true;}
export function finished(run){return !!run&&run.completed.length===run.levels.length;}
export function totalTime(run){return run.completed.reduce((n,r)=>n+r.seconds,0);}
