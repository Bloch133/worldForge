import {createCharacters as createPreviousCharacters} from '../v2.1.13/characters.mjs';
import {createWeaponSet} from '../v2.1.13/weapons.mjs';
const LOADER='https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/GLTFLoader.js';
const URL001=new URL('./assets/characters/001-adventurer-m.glb',import.meta.url).href;
const required=['Idle','Walk','Run','Jump','Attack'];
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function createCharacters(T,scene,shadows){
 const previous=createPreviousCharacters(T,scene,shadows);
 const root=new T.Group();root.name='WorldForge_3_0_001';root.visible=false;scene.add(root);
 let model=null,mixer=null,equipment=null,actions=new Map(),active=null,activeName='',status='loading',source='',lastTime=null,request=0,detail='';
 function report(s,d=''){status=s;detail=d;window.WF3HeroStatus={status,detail,source,animation:activeName};window.dispatchEvent(new CustomEvent('wf3hero',{detail:window.WF3HeroStatus}));}
 function fillClips(gltf){
   const defaults=new Map();
   for(const c of gltf.animations)for(const tr of c.tracks){
     const dot=tr.name.lastIndexOf('.'),n=gltf.scene.getObjectByName(tr.name.slice(0,dot)),prop=tr.name.slice(dot+1);
     if(n&&['position','quaternion','scale'].includes(prop))defaults.set(tr.name,{v:n[prop].toArray(),prop});
   }
   return gltf.animations.map(c=>{
     const tracks=c.tracks.map(t=>t.clone()),names=new Set(tracks.map(t=>t.name));
     for(const [name,d] of defaults)if(!names.has(name)){const Track=d.prop==='quaternion'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;tracks.push(new Track(name,[0,c.duration],[...d.v,...d.v]));}
     return new T.AnimationClip(c.name,c.duration,tracks);
   });
 }
 function disposeModel(m){if(!m)return;const gs=new Set(),ms=new Set(),ts=new Set();m.traverse(o=>{if(o.isMesh){gs.add(o.geometry);for(const mat of (Array.isArray(o.material)?o.material:[o.material]))if(mat){ms.add(mat);for(const v of Object.values(mat))if(v?.isTexture)ts.add(v);}}});for(const g of gs)g?.dispose();for(const t of ts)t.dispose();for(const mat of ms)mat.dispose();}
 async function load(file){
   const id=++request;report('loading',file?'Indlæser valgt GLB…':'Henter Asset 001 fra GitHub…');
   let gltf;
   try{
     const {GLTFLoader}=await import(LOADER);const loader=new GLTFLoader();
     if(file)gltf=await loader.parseAsync(await file.arrayBuffer(),'');
     else{const response=await fetch(URL001,{cache:'no-cache'});if(!response.ok)throw Error('GLB mangler på GitHub ('+response.status+')');gltf=await loader.parseAsync(await response.arrayBuffer(),URL001.slice(0,URL001.lastIndexOf('/')+1));}
     if(id!==request){disposeModel(gltf.scene);return;}
     let skinned=false;gltf.scene.traverse(o=>{if(o.isSkinnedMesh)skinned=true;if(o.isMesh){o.castShadow=!!shadows;o.receiveShadow=false;o.frustumCulled=false;}});
     if(!skinned||!required.every(n=>gltf.animations.some(c=>c.name===n&&c.duration>0)))throw Error('GLB mangler skelet eller de fem krævede animationer');
     const newModel=gltf.scene,newMixer=new T.AnimationMixer(newModel),newActions=new Map();
     for(const c of fillClips(gltf)){const a=newMixer.clipAction(c);a.setLoop(['Attack','Jump'].includes(c.name)?T.LoopOnce:T.LoopRepeat,['Attack','Jump'].includes(c.name)?1:Infinity);a.clampWhenFinished=['Attack','Jump'].includes(c.name);newActions.set(c.name,a);}
     const socket=newModel.getObjectByName('Socket_Weapon_R')||newModel.getObjectByName('R_Hand');
     const newEquipment=socket?createWeaponSet(T,socket,shadows,{position:[0,0,0],rotation:[Math.PI/2,Math.PI/2,0],scale:1,silent:true}):null;
     if(model){mixer?.stopAllAction();root.remove(model);disposeModel(model);}
     model=newModel;mixer=newMixer;actions=newActions;equipment=newEquipment;root.add(model);active=null;activeName='';lastTime=null;
     source=file?'local':'github';report('ready','Asset 001 klar i spilmotoren');
   }catch(e){if(id!==request)return;if(gltf?.scene&&gltf.scene!==model)disposeModel(gltf.scene);report(model?'ready':'fallback',String(e.message||e));console.warn('[WF3 Asset 001]',e);}
 }
 window.WF3SelectHeroFile=file=>load(file);
 const pending=window.WF3PendingHeroFile;delete window.WF3PendingHeroFile;
 if(!new URLSearchParams(location.search).has('classicHero'))void load(pending);
 else report('fallback','Classic hero valgt');
 function pick(s){
   if(s.mode==='build')return (s.buildUntil||0)>s.now?{name:'Attack',p:clamp(1-(s.buildUntil-s.now)/360)}:{name:'Idle'};
   if(Number.isFinite(s.attackProgress)&&s.attackProgress>=0&&s.attackProgress<1)return {name:'Attack',p:s.attackProgress};
   if(s.grounded===false){const vy=Number(s.vy)||0;return {name:'Jump',p:vy>0?.05+.44*clamp(1-vy/6):.5+.47*clamp(-vy/6)};}
   const speed=clamp(Number(s.speed)||0);return {name:speed>.65?'Run':speed>.035?'Walk':'Idle',rate:speed>.65?.85+speed*.25:speed>.035?.65+speed*.7:1};
 }
 function update(s){
   const now=Number(s?.now)||0,dt=lastTime===null?0:clamp((now-lastTime)/1000,0,.1);lastTime=now;
   const use=!!s&&!!model&&s.world?.hero!=='builder'&&!new URLSearchParams(location.search).has('classicHero');
   if(!use){root.visible=false;previous.update(s);if(active){mixer.stopAllAction();active=null;activeName='';}return;}
   if(![s.x,s.y,s.z].every(Number.isFinite)){root.visible=false;previous.update(null);return;}
   try{
     previous.update(null);root.visible=true;root.position.set(s.x,s.y,s.z);root.rotation.y=Number(s.dir)||0;
     const scale=[.5,.7,1].includes(s.world?.heroScale)?s.world.heroScale:.5;root.scale.setScalar(scale*1.55/1.8);
     const next=pick(s),a=actions.get(next.name);
     if(a!==active){const old=active;active=a;activeName=next.name;a.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();if(old){old.fadeOut(.12);a.fadeIn(.12);}}
     if(next.p!==undefined){a.paused=true;a.time=clamp(next.p,0,.9999)*a.getClip().duration;}else{a.paused=false;a.setEffectiveTimeScale(next.rate||1);}
     mixer.update(dt);equipment?.update(s);
   }catch(e){root.visible=false;report('fallback',String(e.message||e));model=null;previous.update(s);}
 }
 return {update,getStatus:()=>({status,quality:'mobile',animation:activeName||'Idle',source,detail,weapons:equipment?.getStatus()||null}),load};
}
