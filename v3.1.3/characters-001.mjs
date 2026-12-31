import {correctHeroAtlas} from '../v3.0.6/hero-palette.mjs';
import {createAirPlunge} from './air-plunge.mjs';
import {applyHeroLook,resolveHeroLook} from '../v3.0.6/hero-material.mjs';
import {createMotion} from '../v3.0.16/motion-001.mjs';
import {createCharacters as createPreviousCharacters} from '../v3.0.16/characters.mjs';
import {createWeaponSet} from '../v3.0.16/weapons.mjs';
const LOADER='https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/GLTFLoader.js';
const URL001=new URL('../v3.0/assets/characters/001-adventurer-m.glb',import.meta.url).href;
const required=['Idle','Walk','Run','Jump','Attack'];
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function createCharacters(T,scene,shadows){
 const previous=createPreviousCharacters(T,scene,shadows);
 const root=new T.Group();root.name='WorldForge_3_0_7_001';root.visible=false;scene.add(root);
 let model=null,motion=null,equipment=null,plunge=null,activeName='',status='loading',source='',request=0,detail='';
 function report(s,d=''){status=s;detail=d;window.WF3HeroStatus={status,detail,source,animation:activeName};window.dispatchEvent(new CustomEvent('wf3hero',{detail:window.WF3HeroStatus}));}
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
     const newModel=gltf.scene,newMotion=createMotion(T,newModel);
     const params=new URLSearchParams(location.search),look=resolveHeroLook(params.get('heroLook'));
     const fixTint=!params.has('originalTint')&&look!=='original';
     window.WF3PaletteStatus={status:fixTint?'pending':'disabled'};
     newModel.traverse(o=>{
       if(!o.isMesh)return;
       const adjust=m=>{if(fixTint&&m?.map){const result=correctHeroAtlas(T,m.map);if(result.status!=='unchanged')window.WF3PaletteStatus=result;}return applyHeroLook(T,m,look);};
       o.material=Array.isArray(o.material)?o.material.map(adjust):adjust(o.material);
     });
     const socket=newModel.getObjectByName('Socket_Weapon_R')||newModel.getObjectByName('R_Hand');
     const newEquipment=socket?createWeaponSet(T,socket,shadows,{position:[0,0,0],rotation:[Math.PI/2,Math.PI/2,0],scale:1,silent:true}):null;
     // Add exactly +90 degrees about the weapon's local Y axis after the existing grip orientation.
     newEquipment?.socket.rotateY(Math.PI/2);
     const newPlunge=createAirPlunge(T,newModel,newEquipment);
     if(model){root.remove(model);disposeModel(model);}
     model=newModel;motion=newMotion;equipment=newEquipment;plunge=newPlunge;root.add(model);activeName='';
     source=file?'local':'github';report('ready','Asset 001 klar i spilmotoren');
   }catch(e){if(id!==request)return;if(gltf?.scene&&gltf.scene!==model)disposeModel(gltf.scene);report(model?'ready':'fallback',String(e.message||e));console.warn('[WF3 Asset 001]',e);}
 }
 window.WF3SelectHeroFile=file=>load(file);
 const pending=window.WF3PendingHeroFile;delete window.WF3PendingHeroFile;
 if(!new URLSearchParams(location.search).has('classicHero'))void load(pending);
 else report('fallback','Classic hero valgt');
 function update(s){
   const use=!!s&&!!model&&s.world?.hero!=='builder'&&!new URLSearchParams(location.search).has('classicHero');
   if(!use){root.visible=false;previous.update(s);motion?.reset();plunge?.reset();activeName='';return;}
   if(![s.x,s.y,s.z].every(Number.isFinite)){root.visible=false;previous.update(null);motion?.reset();plunge?.reset();return;}
   try{
     previous.update(null);root.visible=true;root.position.set(s.x,s.y,s.z);root.rotation.y=Number(s.dir)||0;
     const scale=[.5,.7,1].includes(s.world?.heroScale)?s.world.heroScale:.5;
     const visualScale=scale*1.55/1.8;root.scale.setScalar(visualScale);
     const aerial=s.mode!=='build'&&s.airAttack===true&&Number.isFinite(s.attackProgress)&&s.attackProgress>=0&&s.attackProgress<1;
     // Layer the dedicated two-hand pose on the existing jump/landing motion, not the old single-hand attack.
     activeName=motion.update(aerial?{...s,attackProgress:-1}:s,visualScale);equipment?.update(s);
     const plungePhase=plunge?.update(s);
     if(plungePhase)activeName=(plunge.getState?.().kind==='fists'?'Air Fist Slam':plunge.getState?.().kind==='hammer'?'Air Hammer Smash':'Air Sword Plunge')+(plungePhase==='landing'?' — landing':'');
   }catch(e){root.visible=false;report('fallback',String(e.message||e));model=null;previous.update(s);}
 }
 return {update,getStatus:()=>({status,quality:'mobile',animation:activeName||'Idle',source,detail,weapons:equipment?.getStatus()||null}),load};
}
