// 3.3.13: bounded local restore points and isolated editor test snapshots.
const clone=v=>JSON.parse(JSON.stringify(v));
export const LIMIT=4;
export function normalize(raw){return (Array.isArray(raw)?raw:[]).filter(r=>r&&typeof r.key==='string'&&Number.isFinite(r.updated)&&r.world&&typeof r.world==='object').slice(0,LIMIT).map(r=>({key:r.key,id:typeof r.id==='string'?r.id:'',updated:r.updated,reason:typeof r.reason==='string'?r.reason.slice(0,50):'Backup',world:r.world}));}
export function record(world,id,reason,key,now=Date.now()){return {key,id:id||'',updated:now,reason,world:clone(world)};}
export function add(raw,entry){return [entry,...normalize(raw).filter(r=>r.key!==entry.key)].slice(0,LIMIT);}
export function delay(first,now){return Math.max(0,Math.min(1000,8000-(now-first)));}
export function capture(world,id,dirty,view,selection,tool,category){return {world:clone(world),id,dirty:!!dirty,view:{...view},selection:selection||null,tool,category};}
export function testWorld(session){return clone(session.world);}
export function recovery(world,id,session,now=Date.now()){return {world:clone(session?session.world:world),id:session?session.id:id,updated:now};}
export function savedRevision(rev,current){return rev===current;}
