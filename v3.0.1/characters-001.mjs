import {createMotion} from './motion-001.mjs';
import {createCharacters as createPreviousCharacters} from '../v2.1.13/characters.mjs';
import {createWeaponSet} from '../v2.1.13/weapons.mjs';
const LOADER='https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/GLTFLoader.js';
const URL001=new URL('../v3.0/assets/characters/001-adventurer-m.glb',import.meta.url).href;
const required=['Idle','Walk','Run','Jump','Attack'];
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function createCharacters(T,scene,shadows){
 const previous=createPreviousCharacters(T,scene,shadows);
 const root=new T.Group();root.name='WorldForge_3_0_1_001';root.visible=false;scene.add(root);
 let model=null,motion=null,equipment=null,activeName='',status='loading',source='',request=0,detail='';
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
     const look=new URLSearchParams(location.search).get('heroLook')||'soft';
     newModel.traverse(o=>{
       if(!o.isMesh||look==='original')return;
       const adjust=m=>{
         if(!m?.isMeshStandardMaterial)return m;
         if(look==='texture'){
           const flat=new T.MeshBasicMaterial({map:m.map,color:0xffffff,toneMapped:false,side:m.side});
           m.dispose();return flat;
         }
         m.metalness=.08;m.roughness=.90;
         if(m.normalScale)m.normalScale.set(.27,.27);
         m.color.setScalar(.84);
         m.emissive.set(0xffffff);m.emissiveMap=m.map;m.emissiveIntensity=.20;
         return m;
       };
       o.material=Array.isArray(o.material)?o.material.map(adjust):adjust(o.material);
     });
     const socket=newModel.getObjectByName('Socket_Weapon_R')||newModel.getObjectByName('R_Hand');
     const newEquipment=socket?createWeaponSet(T,socket,shadows,{position:[0,0,0],rotation:[Math.PI/2,Math.PI/2,0],scale:1,silent:true}):null;
     // Add exactly +90 degrees about the weapon's local Y axis after the existing grip orientation.
     newEquipment?.socket.rotateY(Math.PI/2);
     if(model){root.remove(model);disposeModel(model);}
     model=newModel;motion=newMotion;equipment=newEquipment;root.add(model);activeName='';
     source=file?'local':'github';report('ready','Asset 001 klar i spilmotoren');
   }catch(e){if(id!==request)return;if(gltf?.scene&&gltf.scene!==model)disposeModel(gltf.scene);report(model?'ready':'fallback',String(e.message||e));console.warn('[WF3 Asset 001]',e);}
 }
 window.WF3SelectHeroFile=file=>load(file);
 const pending=window.WF3PendingHeroFile;delete window.WF3PendingHeroFile;
 if(!new URLSearchParams(location.search).has('classicHero'))void load(pending);
 else report('fallback','Classic hero valgt');
 function update(s){
   const use=!!s&&!!model&&s.world?.hero!=='builder'&&!new URLSearchParams(location.search).has('classicHero');
   if(!use){root.visible=false;previous.update(s);motion?.reset();activeName='';return;}
   if(![s.x,s.y,s.z].every(Number.isFinite)){root.visible=false;previous.update(null);motion?.reset();return;}
   try{
     previous.update(null);root.visible=true;root.position.set(s.x,s.y,s.z);root.rotation.y=Number(s.dir)||0;
     const scale=[.5,.7,1].includes(s.world?.heroScale)?s.world.heroScale:.5;
     const visualScale=scale*1.55/1.8;root.scale.setScalar(visualScale);
     activeName=motion.update(s,visualScale);equipment?.update(s);
   }catch(e){root.visible=false;report('fallback',String(e.message||e));model=null;previous.update(s);}
 }
 return {update,getStatus:()=>({status,quality:'mobile',animation:activeName||'Idle',source,detail,weapons:equipment?.getStatus()||null}),load};
}
