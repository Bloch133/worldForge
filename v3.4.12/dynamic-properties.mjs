// WorldForge 3.3.11: optional per-instance properties; old objects retain legacy defaults.
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export function normalize(kind,raw={}){
 raw=raw&&typeof raw==='object'?raw:{};
 const num=(v,d,l,h)=>Number.isFinite(v)?Math.round(clamp(v,l,h)*100)/100:d;
 const p={name:typeof raw.name==='string'?raw.name.trim().slice(0,40):''};
 if(kind==='platform'){p.speed=num(raw.speed,1,.25,3);p.travel=num(raw.travel,1.2,0,1.2);}
 if(kind==='spring')p.power=num(raw.power,1,.5,2);
 if(kind==='spikes')p.enabled=raw.enabled!==false;
 if(kind==='gate')p.gateMode=['channel','open','closed'].includes(raw.gateMode)?raw.gateMode:'channel';
 return p;
}
export function attach(clean,source){const p=normalize(clean.obj,source?.properties);return {...clean,properties:p};}
export function channel(v){return [1,2,3,4].includes(Number(v))?Number(v):1;}
export function lift(o,phase){const p=normalize('platform',o.properties);return .24+(.5+.5*Math.sin(phase))*p.travel;}
export function advance(platforms,dt){for(const p of platforms.values())if(p.running)p.phase=(p.phase+clamp(dt,0,.05)*1.6*(Number.isFinite(p.speed)?p.speed:1))%(Math.PI*2);}
export function gate(o,overrides,channels){if(overrides.has(o.id))return !!overrides.get(o.id);const mode=normalize('gate',o.properties).gateMode;return mode==='open'||mode==='channel'&&channels.has(o.channel||1);}
export function copySettings(o){return JSON.parse(JSON.stringify({kind:o.obj,properties:normalize(o.obj,o.properties),channel:channel(o.channel),...(['enemy','spawner','chest','loot'].includes(o.obj)?{lootTable:o.lootTable}:{}),...(o.obj==='enemy'?{enemy:o.enemy,boss:o.boss}:{}),...(o.obj==='spawner'?{spawner:o.spawner}:{}),...(o.obj==='npc'?{npc:o.npc}:{}),...(['loot','chest'].includes(o.obj)?{loot:o.loot}:{})}));}
export function pasteSettings(o,c){if(!c||o.obj!==c.kind)return null;const p=copySettings({obj:o.obj,...c});delete p.kind;return {...o,...p};}
