// WorldForge 1.7.6: three authored, editable adventure worlds.
import * as T from './terrain.mjs';
import * as O from './objects.mjs';
import * as L from './logic.mjs';
import * as Q from './quests.mjs';
export const ADVENTURES=[
 ['whisperwood','Whisperwood Trail','Let · Skovens krystaller og spejderlejr','🌲',{difficulty:'Let',theme:'forest',story:'Skovens lys svinder. Hjælp vogteren med at finde de fire krystaller, og find vej til den gamle portal.'}],
 ['sunken','Sunken Sanctum','Mellem · Skat, gåder og en låst port','🏛',{difficulty:'Mellem',theme:'ruins',story:'En oversvømmet helligdom skjuler en gammel mekanisme. Find guld, aktivér kontakten, og åbn passagen.'}],
 ['emberforge','Emberforge Citadel','Svær · Tre fjender inkl. stenvogter','⚒',{difficulty:'Svær',theme:'forge',story:'Find smedens hammer, besejr fjenderne, og hjælp smedemesteren med at genåbne citadellet.'}]
];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
const mix=(a,b,t)=>a+(b-a)*t;
const bump=(x,z,a,b,r)=>Math.exp(-((x-a)**2+(z-b)**2)/(r*r));
const paths={whisperwood:[[-8,0],[-5,0],[-2,1],[1,-.5],[4,0],[8,0]],sunken:[[-8,0],[8,0]],emberforge:[[-8,0],[8,0]]};
function distancePath(x,z,points){
 let d=Infinity;for(let i=1;i<points.length;i++){const [a,b]=points[i-1],[c,e]=points[i],dx=c-a,dz=e-b,t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1);d=Math.min(d,Math.hypot(x-a-dx*t,z-b-dz*t));}return d;
}
function relief(id,x,z){
 const coast=smooth((10.4-Math.hypot(x*.88,z))/1.25),d=distancePath(x,z,paths[id]),edge=smooth((d-.7)/2);
 let land=.10+edge*(.14*Math.sin(x*.49)*Math.cos(z*.45)+.30*bump(x,z,3,4,3)+.20*bump(x,z,-4,-4,2.8));
 if(id==='sunken'){const trench=smooth((3.1-Math.abs(x))/.65),causeway=smooth((1.12-Math.abs(z))/.42);land=mix(land,mix(-1.35,.13,causeway),trench);}
 if(id==='emberforge')land+=edge*(.18*bump(x,z,7,-4,2.5)+.19*bump(x,z,0,5,3));
 return mix(-1.35,land,coast);
}
function weights(id,x,z){
 const h=relief(id,x,z),d=distancePath(x,z,paths[id]),path=1-smooth((d-.47)/.80);
 if(id==='whisperwood')return [1-path,.82*path,0,.18*path,0,0];
 if(id==='sunken'){const sand=1-smooth((h+.50)/.48);return [0,.16*(1-path)*(1-sand),sand+(1-path)*(1-sand)*.66,path*(1-sand)+(1-path)*(1-sand)*.18,0,0];}
 const mud=.52*(1-path)*(1-smooth((Math.abs(z)-3)/3));return [.16*(1-path),.20*(1-path),0,1-(.36*(1-path)+mud),0,mud];
}
export function buildAdventure(id){
 const def=ADVENTURES.find(a=>a[0]===id);if(!def)throw Error('Ukendt eventyr.');
 const world={schema:2,name:def[1],mission:'finish',hero:'adventurer',heroScale:.5,weapon:'sword',bothWeapons:false,skin:'sand',hair:'brown',hat:'cap',outfit:id==='whisperwood'?'green':id==='sunken'?'blue':'red',spawn:{x:-8,z:0},cells:Array.from({length:529},()=>({ground:'grass',h:0,obj:'',channel:1})),terrain:{resolution:T.RES,heights:[],paint:[]},placed:[],logic:[]};
 for(let j=0;j<T.RES;j++)for(let i=0;i<T.RES;i++)world.terrain.heights.push(Math.round(100*relief(id,T.MIN+i*T.STEP,T.MIN+j*T.STEP)));
 for(let j=0;j<T.PAINT_RES;j++)for(let i=0;i<T.PAINT_RES;i++)world.terrain.paint.push(T.packWeights(weights(id,T.MIN+i*T.SIZE/(T.PAINT_RES-1),T.MIN+j*T.SIZE/(T.PAINT_RES-1))));
 const add=(name,obj,x,z,extra={})=>{const o=O.clean({id:id+'-'+name,obj,x,z,rotation:0,scale:1,channel:1,...extra});const err=O.placement(world,o,(x,z)=>T.heightAt(world,x,z),T.WATER);if(err)throw Error(def[1]+' / '+name+': '+err);world.placed.push(o);return o.id;};
 const decor=arr=>arr.forEach(([obj,x,z,scale=1,rotation=0],i)=>{if(T.heightAt(world,x,z)>T.WATER+.15&&!world.placed.some(o=>O.contains(o,x,z,.27))&&!O.contains({obj,scale,rotation,x,z},world.spawn.x,world.spawn.z,.25))add('decor-'+i,obj,x,z,{scale,rotation});});
 const link=(name,r)=>world.logic.push(L.rule({id:id+'-'+name,...r}));
 const npc=(name,x,z,cfg)=>add(name,'npc',x,z,{rotation:180,npc:cfg});
 const chest=(name,x,z,loot)=>add(name,'chest',x,z,{loot});
 const pickup=(name,x,z,loot)=>add(name,'loot',x,z,{loot});
 const foe=(name,x,z,type,hp,behavior='guard',scale=1)=>add(name,'enemy',x,z,{scale,enemy:{type,hp,behavior}});
 const checkpoint=(name,x,z)=>add(name,'checkpoint',x,z);
 const intro=message=>link('intro',{title:'Velkomst',event:'start',action:'message',message});
 if(id==='whisperwood'){
  world.mission='collect';const camp=checkpoint('camp',1,2.4);
  npc('guide',-6.8,.85,{name:'Liva',look:'ranger',greeting:'Velkommen til Hviskeskoven. Lyset er forsvundet fra portalen. Kan du hjælpe?',choiceA:'Hvor ligger krystallerne?',replyA:'Følg stien gennem skoven. Se efter de blå glimt ved lysningerne.',choiceB:'Er skoven farlig?',replyB:'En enkelt slimklat holder til i den østlige lysning. Tag forsyningerne ved vejen.',quest:{enabled:true,kind:'main',type:'collect',title:'Skovens lys',description:'Find tre af skovens fire krystaller, og vend tilbage til Liva. Find derefter den sidste krystal og det røde flag.',count:3,xp:60,loot:{gold:20,potion:1}}});
  npc('scout',-3,2.15,{name:'Milo',look:'guide',greeting:'Min spejderlejr ligger længere mod øst.',quest:{enabled:true,type:'visit',title:'Spejderens lejr',description:'Besøg det blå checkpoint ved lejren, og vend tilbage til Milo.',target:camp,xp:25,loot:{gold:10,shield:1}}});
  [[-5,-.4],[-1,1.2],[3,-.55],[6,1.1]].forEach(([x,z],i)=>add('crystal-'+i,'crystal',x,z));
  pickup('supplies',-6,-1.05,{gold:5,potion:1});chest('hidden-cache',3,3.8,{gold:25,potion:1,shield:1,weapon:'hammer'});
  foe('slime',5,-1.5,'slime',2,'patrol',.85);add('finish','goal',8,0);add('portal','portal',8,-1.6,{scale:1.2});
  decor([['house',-7.1,3.4,1],['stall',-3.7,3.9,.85],['barrel',-2.35,4.0],['lantern',-5,1.2],['lantern',2,1.3],['fence',.1,3.3,1.2],['fence',1.5,3.3,1.2],['bush',-6,-2.9],['mushroom',-4,-2.8],['rock',2,-3.3],['flower',5,1.5],['ruin',6,-3.6],['pine',-8,-3.3,1.45],['tree',-5,-4,1.5],['tree',-2,-3.7,1.4],['pine',1,-4.4,1.35],['tree',4,-4.8,1.55],['tree',7,-4,1.2],['pine',-5,5,1.4],['tree',-2,5.3,1.2],['tree',1,5.3,1.3],['pine',5,4.6,1.4],['tree',8,3.6,1.35]]);
  intro('Hviskeskoven · Tal med Liva ved stien.');link('light',{title:'Skovens lys vender tilbage',event:'quest',source:id+'-guide',action:'message',message:'Skovens lys er vendt tilbage! Find den sidste krystal og flaget.'});
 }else if(id==='sunken'){
  world.mission='switches';const camp=checkpoint('east-camp',4.6,0);
  npc('keeper',-7,1.1,{name:'Amon',look:'merchant',greeting:'Helligdommens port er låst af en gammel guldmekanisme.',choiceA:'Hvordan åbner jeg porten?',replyA:'Find 15 guld i skatten ved ruinerne mod syd. Berør derefter kontakten ved passagen. Porten åbner efter to sekunder.',choiceB:'Hvad er min mission?',replyB:'Kryds passagen, besøg det blå checkpoint på østsiden, og kom tilbage til mig.',quest:{enabled:true,kind:'main',type:'visit',title:'Den glemte passage',description:'Find 15 guld, aktivér kontakten, og besøg checkpointet på østsiden. Vend tilbage til Amon, før du afslutter ved flaget.',target:camp,xp:85,loot:{gold:25,potion:2}}});
  chest('treasure',-5.8,2.65,{gold:15,potion:1,shield:1,weapon:'hammer'});pickup('spare',-6,-1.6,{gold:5,potion:1});
  const sw=add('switch','switch',-3.8,0,{channel:1}),gate=add('gate','gate',0,0,{rotation:90,scale:2.4,channel:1});
  add('platform','platform',5.8,-1.9);chest('east-cache',7,-2.3,{gold:35,potion:1,shield:1});foe('guardian',6.6,1.8,'guardian',3,'guard',.85);add('finish','goal',8,0);
  decor([['arch',-6,0,1.45],['ruin',-5,-2.9,1.1],['ruin',-5,4,1.3],['torch',-4.1,.95],['torch',-4.1,-.95],['arch',3.65,0,1.3],['torch',3.6,1.35],['torch',3.6,-1.35],['ruin',5.4,3.5,1.4],['rock',7.9,3.4,1.2],['ruin',6,-4,1.3],['lantern',7.1,0],['rock',-7,-3.8,1.2],['pine',-8,3.8,1.1],['rock',-4,5,1.25]]);
  intro('Den sunkne helligdom · Tal med Amon.');
  link('gate-rule',{title:'Guldmekanismen',event:'switch',source:sw,condition:'gold',threshold:15,delay:2,action:'openGate',target:gate});
  link('gate-hint',{title:'Portens mekanisme',event:'switch',source:sw,condition:'gold',threshold:15,action:'message',message:'Guldmekanismen er aktiveret. Porten åbner om to sekunder!'});
  link('platform-rule',{title:'Elevatoren vågner',event:'checkpoint',source:camp,action:'startPlatform',target:id+'-platform'});
 }else{
  const smith=npc('smith',-6.8,1.05,{name:'Borin',look:'merchant',greeting:'Citadellet er faldet til stenvogterne. Find min hammer og besejr fjenderne.',choiceA:'Hvor er hammeren?',replyA:'Min værktøjskiste står ved den gamle smedje langs stien. Hammeren gør to skadepoint pr. træffer.',choiceB:'Hvordan vækker jeg vogteren?',replyB:'Besejr skovjægeren. Så vågner stenvogteren. Undvig de orange varsler.',quest:{enabled:true,kind:'main',type:'defeat',title:'Citadellets sidste vogter',description:'Besejr slimklatten, skovjægeren og stenvogteren. Vend tilbage til Borin, og gå derefter til citadellets flag.',count:3,xp:120,loot:{gold:65,shield:2}}});
  chest('forge-tools',-5.6,-1.1,{gold:20,potion:3,shield:3,weapon:'hammer'});checkpoint('forge-camp',-1,1.5);pickup('aid',1.6,-1.8,{potion:2,shield:1});
  foe('slime',-2.7,-.6,'slime',3,'guard',.95);const hunter=foe('hunter',1.5,.4,'hunter',3,'patrol',.95),guardian=foe('guardian',5,0,'guardian',6,'guard',1.25);
  const gate=add('exit-gate','gate',7,0,{rotation:90,scale:1.35,channel:2});add('finish','goal',8.4,0);chest('victory-cache',6.5,2.5,{gold:40,potion:1,shield:1});
  decor([['house',-7.2,3.5,1],['barrel',-5.3,3.5],['stall',-3.7,3.6,.85],['lantern',-5,.9],['torch',-3.4,1.3],['arch',-1,0,1.2],['ruin',-2,-3,1.4],['rock',0,-3.7,1.3],['torch',2,1.8],['rock',4,-3.2,1.5],['arch',3.7,0,1.4],['ruin',5.4,3.9,1.3],['torch',6.7,1.3],['torch',6.7,-1.3],['fence',7.7,1.4,1.2,90],['fence',7.7,-1.4,1.2,90],['rock',-7,-3.7,1.4],['ruin',-4,-4.2,1.25],['rock',1,4.9,1.4],['pine',-4,5,1.2],['rock',5,-5,1.3]]);
  intro('Emberforge · Tal med Borin, og find smedens hammer.');
  link('wake',{title:'Stenvogteren vågner',event:'enemy',source:hunter,delay:.5,action:'activateEnemy',target:guardian});
  link('warning',{title:'Vogterens advarsel',event:'enemy',source:hunter,action:'message',message:'Skovjægeren er besejret. Stenvogteren vågner!'});
  link('exit',{title:'Citadellets port',event:'quest',source:smith,action:'openGate',target:gate});
  link('victory',{title:'Citadellet er befriet',event:'quest',source:smith,action:'message',message:'Citadellet er befriet! Følg stien til flaget.'});
 }
 world.logic=L.normalize(world.logic);
 for(const r of world.logic){const err=L.issue(r,world.placed);if(err)throw Error(def[1]+': '+err);}
 for(const o of world.placed)if(o.npc?.quest?.enabled){const err=Q.issue(o.npc.quest,world.placed);if(err)throw Error(def[1]+': '+err);}
 return world;
}
