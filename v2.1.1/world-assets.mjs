// WorldForge 2.1 – textured world assets. Static meshes are instanced by GLB part.
// Gameplay, editor placement and collision never depend on the asynchronous loader.
import {PROFILE} from './asset-profile.mjs';
export const ASSETS=Object.freeze({
 tree:[1.32,2.1,1.30],pine:[1.22,2.18,1.22],rock:[.98,.65,.88],
 bush:[.86,.65,.86],flower:[.76,.35,.76],mushroom:[.68,.65,.68],
 house:[1.14,1.64,1.14],bridge:[.96,.55,.98],fence:[.98,.76,.24],
 portal:[1.08,1.45,.64],torch:[.38,.86,.38],lantern:[.44,1.35,.44],
 barrel:[.56,.70,.56],stall:[1.30,1.55,1.06],crystal:[.52,.62,.52]
});
const LOADER='https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/GLTFLoader.js';
export function createWorldAssets(THREE,scene,onChange=()=>{}){
 const group=new THREE.Group(),floating=new THREE.Group();
 group.name='WorldForge world assets';floating.name='WorldForge crystal instances';scene.add(group,floating);
 const templates=new Map(),pending=new Map(),failed=new Set();
 const tmp=new THREE.Object3D(),matrix=new THREE.Matrix4(),hiddenMatrix=new THREE.Matrix4().makeScale(0,0,0);
 let loaderPromise=null,manifestPromise=null,notifyPending=false,batches=[],staticItems=[],hidden=new Set(),crystals=new Map(),shadows=true;
 const queued=new Set();let active=0,textureBytes=0;
 function makeLoader(mod){const loader=new mod.GLTFLoader();if(PROFILE.safe)loader.register(parser=>({name:'WF_SAFARI_TEXTURE_BUDGET',beforeRoot(){for(const mat of parser.json.materials||[]){delete mat.normalTexture;delete mat.occlusionTexture;delete mat.emissiveTexture;mat.emissiveFactor=[0,0,0];if(mat.pbrMetallicRoughness){delete mat.pbrMetallicRoughness.metallicRoughnessTexture;mat.pbrMetallicRoughness.metallicFactor=0;mat.pbrMetallicRoughness.roughnessFactor=.85;}for(const name of ['KHR_materials_clearcoat','KHR_materials_sheen','KHR_materials_transmission','KHR_materials_volume','KHR_materials_iridescence','KHR_materials_specular','KHR_materials_anisotropy'])if(mat.extensions)delete mat.extensions[name];}}}));return loader;}
 async function optimizeTextures(parts){const textures=new Set();for(const part of parts)for(const mat of (Array.isArray(part.material)?part.material:[part.material]))for(const value of Object.values(mat))if(value?.isTexture)textures.add(value);
 const sources=new Set(),replacements=new Map();for(const t of textures){if(sources.has(t.source))continue;sources.add(t.source);const old=t.image,w=old?.width||0,h=old?.height||0;if(!w||!h)continue;if(PROFILE.textureLimit&&Math.max(w,h)>PROFILE.textureLimit){if(replacements.has(old)){t.image=replacements.get(old);continue;}const k=PROFILE.textureLimit/Math.max(w,h),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*k));canvas.height=Math.max(1,Math.round(h*k));const ctx=canvas.getContext('2d');if(!ctx)throw Error('Texture resize unavailable');ctx.drawImage(old,0,0,canvas.width,canvas.height);let resized=canvas;try{if(typeof createImageBitmap==='function'){resized=await createImageBitmap(canvas);canvas.width=canvas.height=1;}}catch{}t.image=resized;replacements.set(old,resized);}textureBytes+=Math.ceil((t.image.width||w)*(t.image.height||h)*4*4/3);}
 for(const old of replacements.keys())if(typeof old.close==='function')old.close();for(const t of textures){if(PROFILE.safe){t.anisotropy=1;t.needsUpdate=true;}}}
 function pump(){if(PROFILE.disabled)return;while(active<PROFILE.concurrency&&queued.size){const kind=queued.values().next().value;queued.delete(kind);if(templates.has(kind)||pending.has(kind)||failed.has(kind))continue;active++;startLoad(kind);}}

 function notify(){if(notifyPending)return;notifyPending=true;requestAnimationFrame(()=>{notifyPending=false;onChange();});}
 async function manifest(){
  if(!manifestPromise)manifestPromise=fetch(new URL('./assets/world/manifest.json',import.meta.url),{cache:'no-store'}).then(r=>r.ok?r.json():{}).catch(()=>({}));
  return manifestPromise;
 }
 function startLoad(kind){
  if(!Object.hasOwn(ASSETS,kind)||templates.has(kind)||pending.has(kind)||failed.has(kind))return;
  const job=(async()=>{
   const entries=await manifest(),entry=entries?.models?.[kind];
   if(!entry||!['generated','ready'].includes(entry.status)||entry.file!==kind+'.glb')return;
   const names=[entry.downloadFilename,entry.file].filter((v,i,a)=>typeof v==='string'&&/^[A-Za-z0-9_.-]+\.glb$/i.test(v)&&a.indexOf(v)===i);
   let source=null;
   for(const name of names){const url=new URL('./assets/world/'+name,import.meta.url);try{const r=await fetch(url,{method:'HEAD',cache:'no-store'});if(r.ok){source=url.href;break;}}catch{}}
   if(!source){failed.add(kind);return;}
   loaderPromise??=import(LOADER).then(makeLoader);
   const loader=await loaderPromise;
   const gltf=await loader.loadAsync(source);
   const model=gltf.scene;
   // Align the long axis of the generated fence and portal with the editor.
   if(kind==='fence'||kind==='portal')model.rotation.y+=Math.PI/2;
   model.updateMatrixWorld(true);
   const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
   if(![size.x,size.y,size.z,center.x,center.y,center.z,bounds.min.y].every(Number.isFinite)||Math.min(size.x,size.y,size.z)<.00001)throw Error('Invalid asset bounds');
   const [w,h,d]=ASSETS[kind],horizontal=Math.min(w/size.x,d/size.z),vertical=h/size.y;
   // Preserve horizontal shape and ground pivot, while matching legacy object height.
   const fit=new THREE.Matrix4().makeScale(horizontal,vertical,horizontal).multiply(new THREE.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z));
   const parts=[];let triangles=0;
   model.traverse(o=>{if(!o.isMesh||o.isSkinnedMesh||!o.geometry||!o.material)return;
    const count=(o.geometry.index?.count||o.geometry.attributes.position?.count||0)/3;
    if(!Number.isFinite(count)||count<=0)return;triangles+=count;
    parts.push({geometry:o.geometry,material:o.material,matrix:fit.clone().multiply(o.matrixWorld)});
   });
   if(!parts.length||triangles>250000)throw Error('Asset mesh is empty or exceeds safety limit');
   await optimizeTextures(parts);
   templates.set(kind,{parts,triangles,extent:[size.x*horizontal,size.y*vertical,size.z*horizontal]});notify();
  })().catch(err=>{failed.add(kind);console.warn('WorldForge asset fallback:',kind,err);}).finally(()=>{pending.delete(kind);active--;setTimeout(pump,PROFILE.safe?120:0);});
  pending.set(kind,job);
 }
 function prepare(items){if(PROFILE.disabled)return;const counts=new Map();for(const o of items)if(Object.hasOwn(ASSETS,o.obj))counts.set(o.obj,(counts.get(o.obj)||0)+1);for(const k of [...queued])if(!counts.has(k))queued.delete(k);for(const [kind] of [...counts].sort((a,b)=>b[1]-a[1]))if(!templates.has(kind)&&!pending.has(kind)&&!failed.has(kind))queued.add(kind);pump();}
 function has(kind){return templates.has(kind);}
 function extent(kind){return templates.get(kind)?.extent||ASSETS[kind];}
 function transform(o,part,out=matrix){
  tmp.position.set(o.x,o.y,o.z);tmp.rotation.set(0,o.rotation*Math.PI/180,0);tmp.scale.setScalar(o.scale);tmp.updateMatrix();
  return out.copy(tmp.matrix).multiply(part.matrix);
 }
 function clearStatic(){for(const b of batches){group.remove(b.mesh);b.mesh.dispose();}batches=[];}
 function setStatic(items){
  staticItems=items;hidden=new Set();clearStatic();const byKind=new Map();
  for(const o of items){if(!templates.has(o.obj))continue;if(!byKind.has(o.obj))byKind.set(o.obj,[]);byKind.get(o.obj).push(o);}
  for(const [kind,instances] of byKind){for(const part of templates.get(kind).parts){
   const mesh=new THREE.InstancedMesh(part.geometry,part.material,instances.length);mesh.name='asset:'+kind;
   mesh.castShadow=shadows&&!PROFILE.safe;mesh.receiveShadow=shadows;
   instances.forEach((o,i)=>mesh.setMatrixAt(i,transform(o,part)));
   mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);batches.push({mesh,part,instances});
  }}
 }
 function setHidden(next){
  hidden=next;
  for(const b of batches){b.instances.forEach((o,i)=>b.mesh.setMatrixAt(i,next.has(o.id)?hiddenMatrix:transform(o,b.part)));b.mesh.instanceMatrix.needsUpdate=true;}
 }
 function setCrystals(items){
  const wanted=new Set(items.map(o=>o.id));for(const [id,g] of crystals)if(!wanted.has(id)){floating.remove(g);crystals.delete(id);}
  const model=templates.get('crystal');if(!model)return;
  for(const o of items){let g=crystals.get(o.id);if(!g){g=new THREE.Group();for(const part of model.parts){const m=new THREE.Mesh(part.geometry,part.material);m.matrixAutoUpdate=false;m.matrix.copy(part.matrix);m.castShadow=false;m.receiveShadow=shadows;g.add(m);}floating.add(g);crystals.set(o.id,g);}
   g.position.set(o.x,o.y,o.z);g.rotation.y=o.rotation*Math.PI/180;g.scale.setScalar(o.scale);
  }
 }
 function setShadows(v){shadows=v;for(const b of batches){b.mesh.castShadow=v&&!PROFILE.safe;b.mesh.receiveShadow=v;}for(const g of crystals.values())g.traverse(m=>{if(m.isMesh)m.receiveShadow=v;});}
 return {prepare,has,extent,setStatic,setHidden,setCrystals,setShadows,diagnostics:()=>({ready:[...templates.keys()],pending:[...pending.keys(),...queued],profile:PROFILE.safe?'Safari / memory safe':'Standard',textureLimit:PROFILE.textureLimit,textureMiB:Math.round(textureBytes/1048576),failed:[...failed],instances:staticItems.length,triangles:staticItems.reduce((n,o)=>n+(templates.get(o.obj)?.triangles||0),0)})};
}
