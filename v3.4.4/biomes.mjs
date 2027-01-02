// WorldForge 3.4.4: deterministic editable biome presets.
export const BIOMES={
 grassland:{label:'Græsland',material:'grass',accent:'dirt',height:.32,plants:['tree','flower','bush'],density:0.6},
 forest:{label:'Skov',material:'grass',accent:'mud',height:.55,plants:['tree','pine','bush','mushroom','log'],density:1},
 desert:{label:'Ørken',material:'sand',accent:'stone',height:.48,plants:['rock'],density:.45},
 snow:{label:'Sne',material:'snow',accent:'stone',height:.75,plants:['pine','rock'],density:.65},
 swamp:{label:'Sump',material:'mud',accent:'grass',height:.15,plants:['log','bush','tree','mushroom'],density:.55}
};
export const SIZES=[23,34.5,46];
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
export function settings(raw={}){
 raw=raw&&typeof raw==='object'?raw:{};return {name:typeof raw.name==='string'?raw.name.trim().slice(0,60):'',size:SIZES.includes(Number(raw.size))?Number(raw.size):23,biome:Object.hasOwn(BIOMES,raw.biome)?raw.biome:'grassland',shape:raw.shape==='hills'?'hills':'flat',vegetation:raw.vegetation===true,seed:Number.isInteger(raw.seed)&&raw.seed>=0&&raw.seed<=4294967295?raw.seed:1,mission:['finish','collect','switches','time'].includes(raw.mission)?raw.mission:'finish'};
}
export function metadata(raw){if(!raw||typeof raw!=='object')return null;const s=settings(raw);return {biome:s.biome,shape:s.shape,vegetation:s.vegetation,seed:s.seed};}
export function rng(seed){let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
function landscape(x,z,s){
 const b=BIOMES[s.biome],p=(s.seed%10007)*.031,edge=s.size/2-Math.max(Math.abs(x),Math.abs(z)),fade=smooth(clamp(edge/.65,0,1));
 const wave=Math.sin(x*.32+p)*Math.cos(z*.27-p)+.35*Math.sin(x*.72+z*.43+p);
 let y=s.shape==='hills'?b.height*(1.15+wave):.15;
 if(s.biome==='swamp'&&s.shape==='hills')y+=.48*Math.sin(x*.41+p)*Math.cos(z*.37+p)-.14;
 const safe=smooth(clamp((Math.hypot(x+7,z-5)-1.0)/1.8,0,1));y=mix(.18,y,safe);
 return Math.round(clamp(mix(-1.35,y,fade),-2.5,6)*100);
}
export function generate(base,raw,T,O){
 const s=settings(raw),b=BIOMES[s.biome],g=T.geometry({terrain:{size:s.size}}),w={...base,schema:2,name:s.name||'Min nye verden',mission:s.mission,spawn:{x:-7,z:5},placed:[],logic:[],objectGroups:[],generation:metadata(s),terrain:{size:s.size,resolution:g.RES,heights:[],paint:[]}};
 for(let j=0;j<g.RES;j++)for(let i=0;i<g.RES;i++)w.terrain.heights.push(landscape(g.MIN+i*g.STEP,g.MIN+j*g.STEP,s));
 const pstep=g.SIZE/(g.PAINT_RES-1),primary=T.PAINT_KINDS.indexOf(b.material),accent=T.PAINT_KINDS.indexOf(b.accent),sand=T.PAINT_KINDS.indexOf('sand');
 const blends=Array.from({length:9},(_,i)=>T.packWeights(T.PAINT_KINDS.map((_,k)=>k===primary?8-i:k===accent?i:0))),shore=31<<(5*sand);
 for(let j=0;j<g.PAINT_RES;j++)for(let i=0;i<g.PAINT_RES;i++){const x=g.MIN+i*pstep,z=g.MIN+j*pstep,y=g.heightAt(w,x,z);const n=Math.sin(x*.43+s.seed%47)*Math.cos(z*.38+s.seed%31);w.terrain.paint.push(y<T.WATER+.10?shore:blends[clamp(Math.round(1.7+n*1.6),0,8)]);}
 if(s.vegetation){const random=rng(s.seed),count=Math.min(100,Math.round(s.size*s.size/529*24*b.density));for(let i=0;i<count*8&&w.placed.length<count;i++){
  const x=Math.round((random()-.5)*(s.size-3)*100)/100,z=Math.round((random()-.5)*(s.size-3)*100)/100,obj=b.plants[Math.floor(random()*b.plants.length)],scale=Math.round((.8+random()*.45)*100)/100,rotation=Math.round(random()*360);
  if(Math.hypot(x-w.spawn.x,z-w.spawn.z)<2||w.placed.some(o=>Math.hypot(o.x-x,o.z-z)<1.5))continue;
  const o={id:'biome-'+s.seed+'-'+i,obj,x,z,rotation,scale,channel:1,properties:{name:''}};
  if(!O.placement(w,o,(x,z)=>g.heightAt(w,x,z),T.WATER))w.placed.push(O.clean(o,s.size));
 }}
 return w;
}
