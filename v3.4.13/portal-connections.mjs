// 3.4.2 — connections are per adventure, not per shared world.
export const LINK_LIMIT=80;
const ref=v=>typeof v==='string'&&v.length<=80?v:'';
export function normalizeLinks(raw,worlds){
 const out=[],seen=new Set();for(const v of Array.isArray(raw)?raw:[]){
  if(!v||typeof v!=='object')continue;const from=ref(v.from),portal=ref(v.portal),to=ref(v.to),checkpoint=ref(v.checkpoint),key=JSON.stringify([from,portal]);
  if(!from||!portal||!to||from===to||!worlds.includes(from)||!worlds.includes(to)||seen.has(key))continue;
  seen.add(key);out.push({from,portal,to,checkpoint,requiresMain:v.requiresMain===true});if(out.length>=LINK_LIMIT)break;
 }return out;
}
export function linkIssue(l,levels,safe=()=>true){
 const from=levels.find(w=>w.id===l.from),to=levels.find(w=>w.id===l.to);
 if(!from||!to)return 'Verden mangler.';
 if(!from.world.placed.some(o=>o.obj==='portal'&&o.id===l.portal))return 'Kildeportal mangler.';
 const cp=l.checkpoint?to.world.placed.find(o=>o.obj==='checkpoint'&&o.id===l.checkpoint):to.world.spawn;
 if(!cp)return 'Ankomstpunkt mangler.';
 if(!safe(to.world,cp))return 'Ankomstpunkt er blokeret eller under vand.';
 return '';
}
export function upsert(links,l,worlds){return normalizeLinks([l,...links.filter(x=>x.from!==l.from||x.portal!==l.portal)],worlds);}
export function target(run,link){const index=run.levels.findIndex(l=>l.id===link.to);if(index<0||index===run.index)return null;const w=run.levels[index].world,point=link.checkpoint?w.placed.find(o=>o.obj==='checkpoint'&&o.id===link.checkpoint):w.spawn;return point?{index,point:{x:point.x,z:point.z},name:w.name}:null;}
export function nearby(portals,links,from,player,height,contains){let best=null,dist=Infinity;for(const o of portals){const link=links.find(l=>l.from===from&&l.portal===o.id);if(!link||!contains(o,player.x,player.z,.85)||Math.abs(player.y-height(o))>1.3)continue;const d=Math.hypot(player.x-o.x,player.z-o.z);if(d<dist){dist=d;best={portal:o,link};}}return best;}
export function reachable(levels,links){const end=levels.length-1,edges=levels.map((l,i)=>[...links.filter(x=>x.from===l.id).map(x=>levels.findIndex(d=>d.id===x.to)).filter(j=>j>=0),...(i<end&&l.world.placed.some(o=>o.obj==='goal')?[i+1]:[])]);const walk=(start)=>{const seen=new Set(),q=[start];while(q.length){const i=q.pop();if(seen.has(i))continue;seen.add(i);q.push(...(edges[i]||[]));}return seen;};const fromStart=walk(0);return {end:fromStart.has(end),dead:[...fromStart].filter(i=>!walk(i).has(end))};}
export function portalTravel(run,dest,seconds){if(!dest||!run.levels[dest.index])return false;run.travelTime=(run.travelTime||0)+Math.max(0,Number(seconds)||0);run.index=dest.index;run.visited.add(dest.index);return true;}
export function finalGoal(run){return run.index===run.levels.length-1;}
