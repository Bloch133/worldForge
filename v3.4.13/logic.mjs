// WorldForge 1.7.5: bounded event -> condition -> delay -> action chains.
// Authored rules are immutable at runtime. All chains fire once per run.
export const LIMIT=64;
export const EVENTS={start:'Eventyret starter',timer:'Tid siden start',switch:'Kontakt berøres',checkpoint:'Checkpoint besøges',loot:'Skat / genstand indsamles',quest:'Mission afleveres',enemy:'Fjende / spawner besejres',crystals:'Krystaller indsamlet',talk:'Tal med NPC',choiceA:'NPC svar A vælges',choiceB:'NPC svar B vælges',questAccept:'Mission modtages',questReady:'Mission klar til aflevering',afterRule:'Forbindelse udført'};
export const CONDITIONS={always:'Ingen betingelse',crystals:'Mindst antal krystaller',gold:'Mindst antal guld',channel:'Kanal aktiv',quest:'Mission afleveret',defeated:'Mindst antal besejrede fjender',healthLow:'Livspoint højst',channelOff:'Kanal ikke aktiv',questActive:'Mission i gang'};
export const ACTIONS={openGate:'Åbn port',closeGate:'Luk port',channel:'Aktivér kanal',startPlatform:'Start platform',stopPlatform:'Stop platform',activateEnemy:'Aktivér fjende / spawner',message:'Vis besked',channelOff:'Deaktivér kanal',enableTrap:'Aktivér fælde',disableTrap:'Deaktivér fælde'};
export const EVENT_KINDS={switch:['switch'],checkpoint:['checkpoint'],loot:['chest','loot'],quest:['npc'],enemy:['enemy','spawner'],talk:['npc'],choiceA:['npc'],choiceB:['npc'],questAccept:['npc'],questReady:['npc']};
export const ACTION_KINDS={openGate:['gate'],closeGate:['gate'],startPlatform:['platform'],stopPlatform:['platform'],activateEnemy:['enemy','spawner'],enableTrap:['spikes'],disableTrap:['spikes']};
const choice=(obj,v,d)=>typeof v==='string'&&Object.hasOwn(obj,v)?v:d;
const num=(v,d,min,max)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):d;
const txt=(v,d,n)=>typeof v==='string'?v.slice(0,n):d;
const ref=v=>txt(v,'',80);
export function rule(v={},id='rule'){
 if(!v||typeof v!=='object')v={};
 return {id:txt(v.id,id,80)||id,title:txt(v.title,'Ny forbindelse',60)||'Ny forbindelse',enabled:v.enabled!==false,event:choice(EVENTS,v.event,'start'),source:ref(v.source),seconds:num(v.seconds,3,0,600),amount:Math.round(num(v.amount,1,1,999)),condition:choice(CONDITIONS,v.condition,'always'),conditionTarget:ref(v.conditionTarget),threshold:Math.round(num(v.threshold,1,1,v.condition==='healthLow'?10:999)),conditionChannel:Math.round(num(v.conditionChannel,1,1,4)),delay:num(v.delay,0,0,60),action:choice(ACTIONS,v.action,'message'),target:ref(v.target),actionChannel:Math.round(num(v.actionChannel,1,1,4)),message:txt(v.message,'En ny vej er åbnet!',180)};
}
export function normalize(raw){
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>LIMIT)throw Error('Ugyldig logikliste (maks. '+LIMIT+').');
 const list=raw.map((r,i)=>rule(r,'rule-'+(i+1)));if(new Set(list.map(r=>r.id)).size!==list.length)throw Error('Dublerede logik-ID’er.');return list;
}
function matches(objects,id,kinds,mission=false){return objects.some(o=>o.id===id&&kinds.includes(o.obj)&&(!mission||o.npc?.quest?.enabled));}
export function issue(r,objects){
 if(EVENT_KINDS[r.event]&&!matches(objects,r.source,EVENT_KINDS[r.event],['quest','questAccept','questReady'].includes(r.event)))return 'Vælg en gyldig hændelseskilde.';
 if(['quest','questActive'].includes(r.condition)&&!matches(objects,r.conditionTarget,['npc'],true))return 'Vælg en NPC med mission som betingelse.';
 if(ACTION_KINDS[r.action]&&!matches(objects,r.target,ACTION_KINDS[r.action]))return 'Vælg et gyldigt handlingsobjekt.';
 if(r.action==='message'&&!r.message.trim())return 'Skriv en besked.';
 return '';
}
export function dependencyIssue(r,rules,objects){
 const base=issue(r,objects);if(base)return base;
 const byId=new Map(rules.map(q=>[q.id,q]));let cur=r;const visited=new Set([r.id]);
 while(cur.event==='afterRule'){
  if(visited.has(cur.source))return 'Cirkulær forbindelse.';
  const prev=byId.get(cur.source);if(!prev||!prev.enabled)return 'Vælg en eksisterende aktiv forbindelse.';
  if(issue(prev,objects))return 'Forrige forbindelse er ugyldig.';
  visited.add(prev.id);cur=prev;
 }return '';
}
export function createRuntime(rules=[],objects=[]){
 const rows=rules.filter(r=>r.enabled&&!dependencyIssue(r,rules,objects)).map(r=>({rule:r,state:'waiting',due:0}));
 const gates=new Map(),platforms=new Map(objects.filter(o=>o.obj==='platform').map(o=>[o.id,{running:true,phase:0}])),inactive=new Set();
 for(const {rule:r} of rows){
  if(r.action==='openGate')gates.set(r.target,false);
  if(r.action==='startPlatform'){const p=platforms.get(r.target);if(p){p.running=false;p.phase=-Math.PI/2;}}
  if(r.action==='activateEnemy')inactive.add(r.target);
 }
 return {rows,gates,platforms,inactive,traps:new Map(),done:new Set(),fired:0};
}
export function eventTrue(r,f,time){
 switch(r.event){
 case 'start':return true;
 case 'timer':return time>=r.seconds;
 case 'crystals':return f.crystals>=r.amount;
 case 'afterRule':return !!f.done?.has(r.source);
 default:return !!f.events?.[r.event]?.has(r.source);
 }
}
export function conditionTrue(r,f){
 switch(r.condition){
 case 'crystals':return f.crystals>=r.threshold;
 case 'gold':return f.gold>=r.threshold;
 case 'defeated':return f.defeated>=r.threshold;
 case 'channel':return !!f.channels?.has(r.conditionChannel);
 case 'quest':return !!f.events?.quest?.has(r.conditionTarget);
 case 'questActive':return !!f.activeQuests?.has(r.conditionTarget);
 case 'healthLow':return Number.isFinite(f.health)&&f.health<=r.threshold;
 case 'channelOff':return !f.channels?.has(r.conditionChannel);
 default:return true;
 }
}
// Facts are latched milestones of the current run. If a condition is false,
// the chain waits until it becomes true. Delay starts only then, in game time.
export function tick(rt,time,f,perform){
 for(const row of rt.rows){
  if(row.state==='waiting'&&eventTrue(row.rule,{...f,done:rt.done},time)&&conditionTrue(row.rule,f)){row.state='pending';row.due=time+row.rule.delay;}
  if(row.state==='pending'&&time+1e-8>=row.due){
   // A handler may defer unsafe actions (e.g. closing a gate on the player).
   if(perform(row.rule)===false)continue;
   row.state='done';rt.done.add(row.rule.id);rt.fired++;
  }
 }
}
export function gateOpen(rt,id,channel,channels){return rt.gates.has(id)?rt.gates.get(id):channels.has(channel||1);}
export function lift(rt,id,fallback=0){const p=rt.platforms.get(id);return .24+(.5+.5*Math.sin(p?p.phase:fallback*1.6))*1.2;}
export function advancePlatforms(rt,dt){for(const p of rt.platforms.values())if(p.running)p.phase=(p.phase+Math.max(0,Math.min(.05,dt))*1.6)%(Math.PI*2);}
export function apply(rt,r,channels,canClose=()=>true){
 switch(r.action){
 case 'openGate':rt.gates.set(r.target,true);break;
 case 'closeGate':if(!canClose(r.target))return false;rt.gates.set(r.target,false);break;
 case 'channel':channels.add(r.actionChannel);break;
 case 'channelOff':if(!canClose(null,r.actionChannel))return false;channels.delete(r.actionChannel);break;
 case 'enableTrap':rt.traps.set(r.target,true);break;
 case 'disableTrap':rt.traps.set(r.target,false);break;
 case 'startPlatform':case 'stopPlatform':{const p=rt.platforms.get(r.target);if(p)p.running=r.action==='startPlatform';break;}
 case 'activateEnemy':rt.inactive.delete(r.target);break;
 }return true;
}

export const PRESETS={talkGate:{title:'Samtale åbner port',event:'talk',action:'openGate'},choiceGate:{title:'Svar A åbner port',event:'choiceA',action:'openGate'},questPlatform:{title:'Mission starter platform',event:'quest',action:'startPlatform'},switchTrap:{title:'Kontakt deaktiverer fælde',event:'switch',action:'disableTrap'},timerMessage:{title:'Forsinket besked',event:'timer',seconds:5,action:'message',message:'Eventyret fortsætter!'},chain:{title:'Efter en forbindelse',event:'afterRule',action:'message'}};
