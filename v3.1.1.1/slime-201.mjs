import {facePose,faceRole,makeJelly,makeFace} from '../v3.1.1/slime-material.mjs';
// WorldForge #201: four authored LODs, independent masked facial meshes.
const URL_201=new URL('./assets/enemies/201-slime.glb?v=3111',import.meta.url).href;
const LOADER='https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/GLTFLoader.js';
export const COUNTS=[4342,2314,1098,692];
export const SLIME_SCALE=.82;
export const isSlime=o=>o?.obj==='enemy'&&(o.enemy?.type||'slime')==='slime';
export function selectLevel(distance,scale=1,previous=0,factor=1){
 const d=distance/Math.max(.25,scale)/Math.max(.6,factor),cuts=[4.5,8,14];
 let l=Math.min(3,Math.max(0,previous));
 while(l<3&&d>cuts[l]*1.12)l++;
 while(l>0&&d<cuts[l-1]*.88)l--;
 return l;
}
export function createSlimes(T,scene,profile,onReady){
 const root=new T.Group();root.name='WorldForge Slime 201';scene.add(root);
 const live=new Map();let templates=null,state='idle',error='',task=null,items=[],required=false,lodFactor=1,retryAt=0;
 function validate(gltf){
  if(gltf.scenes.length!==4)throw Error('Slime GLB: expected four LOD scenes');
  const faceMaterials=new Map(),oldMaterials=new Set();
  const levels=gltf.scenes.map((s,i)=>{
   s.updateMatrixWorld(true);
   let count=0;const meshes=[];
   s.traverse(m=>{if(m.isMesh){meshes.push(m);count+=(m.geometry.index?.count||m.geometry.attributes.position.count)/3;}});
   if(count!==COUNTS[i]||meshes.length!==4)throw Error('Slime LOD '+i+': invalid triangle or mesh count');
   // Resolve authored mesh identities through parser metadata, not uniquified display names.
   const role=m=>{
    const ref=gltf.parser?.associations?.get(m);
    const authored=gltf.parser?.json?.meshes?.[ref?.meshes]?.name;
    return faceRole({name:authored})||faceRole(m);
   };
   const body=meshes.find(m=>!m.morphTargetInfluences?.length&&m.geometry?.attributes.position);
   const eyes=meshes.filter(m=>['left','right'].includes(role(m))),mouth=meshes.find(m=>role(m)==='mouth');
   // Morph names plus local eye position provide a second identity route.
   if(eyes.length!==2){eyes.length=0;for(const m of meshes){if(m===body||m===mouth||!m.morphTargetInfluences?.length)continue;eyes.push(m);}}
   eyes.sort((a,b)=>{a.geometry.computeBoundingBox();b.geometry.computeBoundingBox();return (a.geometry.boundingBox.min.x+a.geometry.boundingBox.max.x)-(b.geometry.boundingBox.min.x+b.geometry.boundingBox.max.x);});
   if(!body||eyes.length!==2||!mouth||[...eyes,mouth].some(m=>m.morphTargetInfluences?.length!==1))throw Error('Slime face morphs missing');
   const bounds=new T.Box3().setFromObject(body),size=bounds.getSize(new T.Vector3());
   if(Math.abs(size.y-.72)>.05||Math.abs(bounds.min.y)>.025)throw Error('Slime pivot or height invalid');
   oldMaterials.add(body.material);body.material=makeJelly(T,body.material,profile);
   for(const m of [...eyes,mouth]){const source=m.material;oldMaterials.add(source);if(!faceMaterials.has(source))faceMaterials.set(source,makeFace(T,source));m.material=faceMaterials.get(source);m.userData.wfFaceRole=m===mouth?'mouth':m===eyes[0]?'left':'right';}
   for(const m of meshes){m.castShadow=false;m.receiveShadow=false;}
   return s;
  });
  for(const m of oldMaterials)m.dispose();
  return levels;
 }
 function optimizeTextures(scenes){
  const textures=new Set();for(const s of scenes)s.traverse(m=>{if(m.isMesh&&m.material.map)textures.add(m.material.map);});
  const limit=profile.safe||profile.low?512:profile.mobile?1024:2048;
  for(const t of textures){const im=t.image,w=im?.width||0,h=im?.height||0;if(Math.max(w,h)<=limit)continue;
   const c=document.createElement('canvas'),ratio=limit/Math.max(w,h);c.width=Math.max(1,Math.round(w*ratio));c.height=Math.max(1,Math.round(h*ratio));const ctx=c.getContext('2d');if(!ctx)continue;ctx.drawImage(im,0,0,c.width,c.height);t.image=c;t.needsUpdate=true;
  }
 }
 function prepare(objects){
  if(!objects.some(isSlime)||templates||task||performance.now()<retryAt)return;
  state='loading';window.WFSlime201Status={status:state};
  task=import(LOADER).then(async({GLTFLoader})=>{
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),18000);let buf;
   try{const response=await fetch(URL_201,{signal:ctrl.signal,cache:'no-store'});if(!response.ok)throw Error('201-slime.glb: HTTP '+response.status);buf=await response.arrayBuffer();}finally{clearTimeout(timer);}
   const gltf=await new GLTFLoader().parseAsync(buf,new URL('.',URL_201).href);
   templates=validate(gltf);optimizeTextures(templates);state='ready';window.WFSlime201Status={status:state,counts:COUNTS,material:'wet-jelly-311',source:URL_201};onReady();
  }).catch(err=>{templates=null;state='failed';error=String(err.message||err);window.WFSlime201Status={status:state,error};console.warn('Slime 201 unavailable',err);retryAt=performance.now()+8000;onReady();}).finally(()=>{task=null;});
 }
 function begin(objects){required=objects.some(isSlime);if(state==='failed'){retryAt=0;error='';}prepare(objects);}
 function end(){required=false;items=[];for(const x of live.values())root.remove(x.root);live.clear();}
 function status(){return {total:required?1:0,done:required&&['ready','failed'].includes(state)?1:0,failed:required&&state==='failed'?['slime']:[],ready:!required||state==='ready'||state==='failed'};}
 function setItems(next){items=next;}
 function update(cam,now,reduce=false){
  if(!templates){for(const x of live.values())root.remove(x.root);live.clear();return;}
  const wanted=new Set(items.map(o=>o.id));for(const [id,x] of live)if(!wanted.has(id)){root.remove(x.root);live.delete(id);}
  for(const o of items){
   let x=live.get(o.id);
   if(!x){const group=new T.Group();root.add(group);x={root:group,level:-1,parts:null,phase:[...String(o.id)].reduce((a,c)=>a+c.charCodeAt(0)*137,0)%3700};live.set(o.id,x);}
   const d=Math.hypot(cam.eye[0]-o.x,cam.eye[1]-o.y,cam.eye[2]-o.z),level=selectLevel(d,o.scale,Math.max(0,x.level),lodFactor);
   if(level!==x.level){if(x.parts)x.root.remove(x.parts);x.parts=templates[level].clone(true);x.root.add(x.parts);x.level=level;x.face=[];x.parts.traverse(m=>{if(m.isMesh&&m.morphTargetInfluences?.length)x.face.push(m);});}
   x.root.position.set(o.x,o.y,o.z);x.root.rotation.y=o.rotation*Math.PI/180;x.root.scale.setScalar(o.scale*SLIME_SCALE);
   const p=facePose(now,x.phase,o.state,o.windup,o.hit,o.recover,reduce);
   for(const m of x.face)m.morphTargetInfluences[0]=p[m.userData.wfFaceRole||faceRole(m)]??0;
  }
 }
 return {prepare,begin,end,status,setItems,update,has:()=>!!templates,setLODFactor:n=>{lodFactor=n;},diagnostics:()=>({state,error,instances:live.size,levels:[...live.values()].map(x=>x.level)})};
}
