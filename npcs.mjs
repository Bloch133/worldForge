// WorldForge 1.7.2 — NPC data, branching conversation and local patrol.
import {config as questConfig} from './quests.mjs';
export const LOOKS={guide:{name:'Guide',coat:'568db7',hair:'785139',skin:'efc49a',trim:'edc16b'},merchant:{name:'Købmand',coat:'8656a0',hair:'ad7542',skin:'dba77d',trim:'f1bb75'},ranger:{name:'Skovvogter',coat:'548e63',hair:'493d35',skin:'bd8a64',trim:'c2d99c'}};
const txt=(v,d,n)=>typeof v==='string'&&v.trim()?v.trim().slice(0,n):d;
export function config(v={}){
 if(!v||typeof v!=='object')v={};
 const look=Object.hasOwn(LOOKS,v.look)?v.look:'guide';
 const patrol=typeof v.patrol==='number'&&Number.isFinite(v.patrol)?Math.min(3,Math.max(0,v.patrol)):1;
 return {quest:questConfig(v.quest),name:txt(v.name,'Eventyrguide',40),look,behavior:v.behavior==='patrol'?'patrol':'idle',patrol,
 greeting:txt(v.greeting,'Velkommen, eventyrer! Hvad kan jeg hjælpe dig med?',500),
 choiceA:txt(v.choiceA,'Hvad skal jeg gøre?',100),replyA:txt(v.replyA,'Udforsk verdenen og hold øje med de glimtende krystaller.',500),
 choiceB:txt(v.choiceB,'Hvad er der længere fremme?',100),replyB:txt(v.replyB,'Der venter mange spændende eventyr. Pas på fjenderne!',500)};
}
export function createNPC(o){return {x:o.x,z:o.z,dir:o.rotation*Math.PI/180,phase:0,walking:false};}
export function updateNPC(o,e,dt,walkable){
 const cfg=o.npc||config(),a=o.rotation*Math.PI/180;
 e.walking=false;if(cfg.behavior!=='patrol'||!cfg.patrol)return;
 e.phase+=Math.max(0,Math.min(.05,dt))*.65;
 const d=Math.sin(e.phase)*cfg.patrol,tx=o.x+d*Math.cos(a),tz=o.z-d*Math.sin(a),dx=tx-e.x,dz=tz-e.z,len=Math.hypot(dx,dz);
 if(len<.012)return;const step=Math.min(len,.60*dt),x=e.x+dx*step/len,z=e.z+dz*step/len;
 if(walkable(o,e.x,e.z,x,z)){e.x=x;e.z=z;e.dir=Math.atan2(dx,dz);e.walking=true;}
}
export function nearestNPC(objects,states,player,height,visible=()=>true){
 let best=null,dist=Infinity;
 for(const o of objects){if(o.obj!=='npc')continue;const e=states.get(o.id)||o,d=Math.hypot(e.x-player.x,e.z-player.z);
 if(d<=.95+.18*o.scale&&d<dist&&Math.abs(player.y-height(e.x,e.z))<=.65&&visible(o,e,player)){best=o;dist=d;}}
 return best;
}
export function begin(o){return {id:o.id,data:config(o.npc),node:'greeting',answers:[]};}
export function view(s){
 if(s.node==='greeting')return {text:s.data.greeting,options:[{id:'a',text:s.data.choiceA},{id:'b',text:s.data.choiceB},{id:'end',text:'Vi ses!'}]};
 return {text:s.node==='a'?s.data.replyA:s.data.replyB,options:[{id:'back',text:'Spørg om noget andet'},{id:'end',text:'Tak for hjælpen!'}]};
}
export function choose(s,id){
 if(!view(s).options.some(o=>o.id===id))return s;
 if(id==='end')return null;
 return {...s,node:id==='back'?'greeting':id,answers:id==='back'?s.answers:[...new Set([...s.answers,id])]};
}
