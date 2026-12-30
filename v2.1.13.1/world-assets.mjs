// WorldForge 2.1 – textured world assets. Static meshes are instanced by GLB part.
// Gameplay, editor placement and collision never depend on the asynchronous loader.
import {PROFILE,textureSize} from './asset-profile.mjs';
import {chooseLOD,cameraDistance,triangles as countTriangles} from './lod.mjs';
import {makeLevels} from './lod-client.mjs';
import {chunkKey} from './chunks.mjs';
import {BLOCKERS,largestTriangles} from './occlusion.mjs';
import {geometryBytes,budgetBytes,evictionPlan} from './cpu-memory.mjs';
import {gpuTextureSupport,compressedFile,textureByteEstimate} from './texture-compression.mjs';
import {ASSETS,modelFit} from './asset-shapes.mjs';
export {ASSETS} from './asset-shapes.mjs';
const LOADER='https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/GLTFLoader.js';
export function createWorldAssets(THREE,scene,onChange=()=>{},renderer=null){
 const group=new THREE.Group(),floating=new THREE.Group(),assetPreview=new THREE.Group();let previewKind=null,previewTemplate=null;
 const previewMaterial=new THREE.MeshBasicMaterial({color:'#86ffd0',transparent:true,opacity:.43,depthWrite:false,side:THREE.DoubleSide});assetPreview.visible=false;scene.add(assetPreview);
 function clearAssetPreview(){assetPreview.visible=false;assetPreview.clear();previewKind=null;previewTemplate=null;}
 function setAssetPreview(o,valid=true){if(!o||!templates.has(o.obj)){clearAssetPreview();return false;}const t=templates.get(o.obj);if(t!==previewTemplate){assetPreview.clear();for(const part of t.parts){const mesh=new THREE.Mesh(part.geometry,previewMaterial);mesh.matrixAutoUpdate=false;mesh.matrix.copy(part.matrix);mesh.renderOrder=5;mesh.frustumCulled=false;assetPreview.add(mesh);}previewTemplate=t;previewKind=o.obj;}assetPreview.position.set(o.x,o.y,o.z);assetPreview.rotation.y=o.rotation*Math.PI/180;assetPreview.scale.setScalar(o.scale);previewMaterial.color.set(valid?'#86ffd0':'#ff6767');assetPreview.visible=true;return true;}
 group.name='WorldForge world assets';floating.name='WorldForge crystal instances';scene.add(group,floating);
 const templates=new Map(),pending=new Map(),failed=new Set();
 const tmp=new THREE.Object3D(),matrix=new THREE.Matrix4(),hiddenMatrix=new THREE.Matrix4().makeScale(0,0,0);
 let loaderPromise=null,ktxLoaderPromise=null,manifestPromise=null,notifyPending=false,batches=[],staticItems=[],hidden=new Set(),crystals=new Map(),shadows=true;
 const queued=new Set(),lastWanted=new Map();let wantedKinds=new Set(),active=0,textureBytes=0,evicted=0;const RESIDENCE_MS=12000;
 const optimizeCPU=new URLSearchParams(location.search).get('cpu')!=='off',budget=budgetBytes(PROFILE),crystalPool=[];let poolHits=0;
 function totalBytes(){return [...templates.values()].reduce((n,t)=>n+t.bytes+t.geometryBytes,0);}
 const ktxEnabled=!PROFILE.low&&new URLSearchParams(location.search).get('ktx')!=='off'&&gpuTextureSupport(renderer);let ktxFailures=0;const ktxFailedKinds=new Set();
 const lodDisabled=new URLSearchParams(location.search).get('lod')==='off';let lodView=null,lodEditor=true,lodLast=-Infinity,lodFactor=1;const lodLevels=new Map();
 function levelFor(o){return lodView?chooseLOD(cameraDistance(o,lodView.eye),o.scale,lodLevels.get(o.id)||0,{low:PROFILE.low,high:PROFILE.high,editor:lodEditor,disabled:lodDisabled,factor:lodFactor}):0;}
 function geometryFor(part,level){return part.levels?.[level]||part.geometry;}
 const shadowGeo=new THREE.PlaneGeometry(1,1);shadowGeo.rotateX(-Math.PI/2);
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;
 const ctx=shadowCanvas.getContext('2d');const grad=ctx.createRadialGradient(32,32,1,32,32,31);grad.addColorStop(0,'rgba(22,35,30,.76)');grad.addColorStop(.38,'rgba(22,35,30,.48)');grad.addColorStop(1,'rgba(22,35,30,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
 const shadowTex=new THREE.CanvasTexture(shadowCanvas);shadowTex.colorSpace=THREE.SRGBColorSpace;
 const shadowMat=new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,opacity:.48,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 let contact=null;
 function rebuildContact(items,sample){if(contact){scene.remove(contact);contact.dispose();contact=null;}if(PROFILE.low||!PROFILE.safe||typeof sample!=='function')return;
  const data=[];for(const o of items){if(['bridge','crystal','flower','mushroom'].includes(o.obj))continue;const ext=extent(o.obj);if(!ext)continue;const y=sample(o.x,o.z);if(!Number.isFinite(y)||y<-.52||Math.abs(o.y-y)>.1)continue;const r=Math.max(.15,Math.min(.55,Math.max(ext[0],ext[2])*o.scale*.40));const dx=(sample(o.x+r,o.z)-sample(o.x-r,o.z))/(2*r),dz=(sample(o.x,o.z+r)-sample(o.x,o.z-r))/(2*r);if(!Number.isFinite(dx)||!Number.isFinite(dz)||Math.hypot(dx,dz)>.32)continue;data.push({o,y,dx,dz,ext});}
  if(!data.length)return;contact=new THREE.InstancedMesh(shadowGeo,shadowMat,data.length);const normal=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),yaw=new THREE.Quaternion();const dummy=new THREE.Object3D();
  data.forEach(({o,y,dx,dz,ext},i)=>{dummy.position.set(o.x,y+.035,o.z);normal.set(-dx,1,-dz).normalize();dummy.quaternion.setFromUnitVectors(up,normal);yaw.setFromAxisAngle(up,o.rotation*Math.PI/180);dummy.quaternion.multiply(yaw);dummy.scale.set(Math.max(.23,ext[0]*o.scale*1.12),1,Math.max(.23,ext[2]*o.scale*1.12));dummy.updateMatrix();contact.setMatrixAt(i,dummy.matrix);});contact.instanceMatrix.needsUpdate=true;contact.computeBoundingSphere();contact.renderOrder=1;scene.add(contact);
 }
 function makeLoader(mod,compressed=false){const loader=new mod.GLTFLoader();if(PROFILE.safe&&!compressed)loader.register(parser=>({name:'WF_SAFARI_TEXTURE_BUDGET',beforeRoot(){for(const mat of parser.json.materials||[]){delete mat.normalTexture;delete mat.occlusionTexture;delete mat.emissiveTexture;mat.emissiveFactor=[0,0,0];if(mat.pbrMetallicRoughness){delete mat.pbrMetallicRoughness.metallicRoughnessTexture;mat.pbrMetallicRoughness.metallicFactor=0;mat.pbrMetallicRoughness.roughnessFactor=.85;}for(const name of ['KHR_materials_clearcoat','KHR_materials_sheen','KHR_materials_transmission','KHR_materials_volume','KHR_materials_iridescence','KHR_materials_specular','KHR_materials_anisotropy'])if(mat.extensions)delete mat.extensions[name];}}}));return loader;}
 async function getCompressedLoader(){
  if(!ktxLoaderPromise)ktxLoaderPromise=Promise.all([import(LOADER),import('https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/KTX2Loader.js')]).then(([g,k])=>{const decoder=new k.KTX2Loader().setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/libs/basis/').setWorkerLimit(1).detectSupport(renderer);return makeLoader(g,true).setKTX2Loader(decoder);});
  return ktxLoaderPromise;
 }
 async function optimizeTextures(parts,kind){let bytes=0;const limit=textureSize(kind,PROFILE);const textures=new Set();for(const part of parts)for(const mat of (Array.isArray(part.material)?part.material:[part.material]))for(const value of Object.values(mat))if(value?.isTexture)textures.add(value);
 const sources=new Set(),replacements=new Map();for(const t of textures){if(sources.has(t.source))continue;sources.add(t.source);const old=t.image,w=old?.width||0,h=old?.height||0;if(!w||!h)continue;if(!t.isCompressedTexture&&Math.max(w,h)>limit){if(replacements.has(old)){t.image=replacements.get(old);continue;}const k=limit/Math.max(w,h),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*k));canvas.height=Math.max(1,Math.round(h*k));const ctx=canvas.getContext('2d');if(!ctx)throw Error('Texture resize unavailable');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(old,0,0,canvas.width,canvas.height);t.image=canvas;replacements.set(old,canvas);}bytes+=textureByteEstimate(t,t.image.width||w,t.image.height||h);}
 for(const old of replacements.keys())if(typeof old.close==='function')old.close();for(const t of textures){t.anisotropy=PROFILE.low?1:4;t.needsUpdate=true;}return bytes;}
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
   if(!entry||entry.status!=='ready'||entry.file!==kind+'.glb'){failed.add(kind);return;}
   const source=new URL('./assets/world/'+entry.file,import.meta.url).href;
   let gltf=null,compressed=false;
   const preferred=compressedFile(kind,entry,ktxEnabled&&!ktxFailedKinds.has(kind));
   if(preferred){try{
    const loader=await getCompressedLoader();gltf=await loader.loadAsync(new URL('./assets/world/'+preferred,import.meta.url).href);compressed=true;
   }catch(err){ktxFailures++;ktxFailedKinds.add(kind);console.warn('WorldForge KTX2 fallback:',kind,err);}}
   if(!gltf){loaderPromise??=import(LOADER).then(mod=>makeLoader(mod,false));const loader=await loaderPromise;gltf=await loader.loadAsync(source);}
   const model=gltf.scene;
   // Align the long axis of the generated fence and portal with the editor.
   if(kind==='fence'||kind==='portal')model.rotation.y+=Math.PI/2;
   model.updateMatrixWorld(true);
   const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
   if(![size.x,size.y,size.z,center.x,center.y,center.z,bounds.min.y].every(Number.isFinite)||Math.min(size.x,size.y,size.z)<.00001)throw Error('Invalid asset bounds');
   const calibration=modelFit(kind,[size.x,size.y,size.z]),s=calibration.factor;
   // One uniform factor preserves source shape. Correct local orientation before world rotation.
   const fit=new THREE.Matrix4().makeRotationY(calibration.yaw*Math.PI/180).multiply(new THREE.Matrix4().makeScale(s,s,s)).multiply(new THREE.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z));
   const parts=[];let triangles=0;
   model.traverse(o=>{if(!o.isMesh||o.isSkinnedMesh||!o.geometry||!o.material)return;
    const count=(o.geometry.index?.count||o.geometry.attributes.position?.count||0)/3;
    if(!Number.isFinite(count)||count<=0)return;triangles+=count;
    parts.push({geometry:o.geometry,material:o.material,matrix:fit.clone().multiply(o.matrixWorld)});
   });
   if(!parts.length||triangles>250000)throw Error('Asset mesh is empty or exceeds safety limit');
   const bytes=await optimizeTextures(parts,kind);textureBytes+=bytes;
   if(!lodDisabled)for(const part of parts)part.levels=await makeLevels(THREE,part.geometry);
   templates.set(kind,{parts,triangles,bytes,geometryBytes:geometryBytes(parts),compressed,extent:calibration.extent});if(!lastWanted.has(kind))lastWanted.set(kind,performance.now());if(wantedKinds.has(kind))notify();
  })().catch(err=>{failed.add(kind);console.warn('WorldForge asset fallback:',kind,err);}).finally(()=>{pending.delete(kind);active--;setTimeout(pump,PROFILE.safe?120:0);});
  pending.set(kind,job);
 }
 function disposeTemplate(template){
  const geos=new Set(),mats=new Set(),tex=new Set(),images=new Set();
  for(const p of template.parts){for(const geo of p.levels||[p.geometry])geos.add(geo);for(const mat of Array.isArray(p.material)?p.material:[p.material])if(mat){mats.add(mat);for(const v of Object.values(mat))if(v?.isTexture)tex.add(v);}}
  for(const t of tex){if(t.image)images.add(t.image);t.dispose();}
  for(const mat of mats)mat.dispose();for(const geo of geos)geo.dispose();
  for(const img of images){if(typeof img.close==='function')img.close();else if(img.tagName==='CANVAS'){img.width=1;img.height=1;}}
 }
 function trim(now){
  const referenced=new Set([...wantedKinds,...staticItems.map(o=>o.obj)]);if(crystals.size)referenced.add('crystal');if(previewKind)referenced.add(previewKind);
  const plan=evictionPlan([...templates].map(([kind,t])=>({kind,last:lastWanted.get(kind)??now,bytes:t.bytes+t.geometryBytes})),referenced,now,totalBytes(),optimizeCPU?budget:Infinity,RESIDENCE_MS);
  for(const kind of plan){const t=templates.get(kind);if(kind==='crystal')crystalPool.length=0;templates.delete(kind);lastWanted.delete(kind);textureBytes=Math.max(0,textureBytes-t.bytes);disposeTemplate(t);evicted++;}
 }
 function prepare(items){if(PROFILE.disabled)return;const now=performance.now();
  wantedKinds=new Set(items.map(o=>o.obj).filter(k=>Object.hasOwn(ASSETS,k)));for(const k of wantedKinds)lastWanted.set(k,now);
  // Respect the current view's priority: visible, prefetch, then recently visible.
  queued.clear();for(const kind of wantedKinds)if(!templates.has(kind)&&!pending.has(kind)&&!failed.has(kind))queued.add(kind);
  trim(now);pump();
 }
 function has(kind){return templates.has(kind);}
 function extent(kind){return templates.get(kind)?.extent||ASSETS[kind];}
 function transform(o,part,out=matrix){
  tmp.position.set(o.x,o.y,o.z);tmp.rotation.set(0,o.rotation*Math.PI/180,0);tmp.scale.setScalar(o.scale);tmp.updateMatrix();
  return out.copy(tmp.matrix).multiply(part.matrix);
 }
 let reusedBatches=0,newBatches=0,contactSignature='',culled=new Set();
 const triangleCache=new WeakMap(),occlusionPoint=new THREE.Vector3();
 function packBatch(b){let n=0;for(const o of b.instances){if(hidden.has(o.id)||culled.has(o.id))continue;b.mesh.setMatrixAt(n++,transform(o,b.part));}b.mesh.count=n;b.mesh.visible=n>0;b.mesh.instanceMatrix.needsUpdate=true;}
 function setCulled(next){const previous=culled;culled=next;for(const b of batches)if(b.instances.some(o=>previous.has(o.id)!==next.has(o.id)))packBatch(b);}
 function occluderTriangles(eye,excluded,max=96){
  const candidates=[];for(const b of batches){if(!b.instances.length||!BLOCKERS.has(b.instances[0].obj))continue;const mat=b.mesh.material;if(Array.isArray(mat)||!mat?.visible||mat.transparent||mat.opacity<1||mat.alphaTest>0||mat.alphaMap||!mat.depthWrite||mat.transmission>0||mat.side===THREE.BackSide)continue;
   for(const o of b.instances){if(excluded.has(o.id)||hidden.has(o.id)||culled.has(o.id))continue;candidates.push({b,o,d:Math.hypot(o.x-eye[0],o.y-eye[1],o.z-eye[2])});}}
  candidates.sort((a,b)=>a.d-b.d);const out=[];
  for(const {b,o} of candidates.slice(0,6)){const geo=b.mesh.geometry,pos=geo.attributes.position;if(!pos||geo.groups.length>1)continue;let list=triangleCache.get(geo);
   if(!list){const index=geo.index,count=Math.floor((index?.count||pos.count)/3);list=largestTriangles(count,i=>Array.from({length:3},(_,j)=>{const k=index?index.getX(i*3+j):i*3+j;return [pos.getX(k),pos.getY(k),pos.getZ(k)];}),48);triangleCache.set(geo,list);}
   const mat=transform(o,b.part);if(mat.determinant()<=0)continue;for(const tri of list){out.push({points:tri.map(p=>occlusionPoint.fromArray(p).applyMatrix4(mat).toArray()),doubleSided:b.mesh.material.side===THREE.DoubleSide});if(out.length>=max)return out;}
  }return out;
 }
 const chunkMode=new URLSearchParams(location.search).get('chunks')!=='off';
 function removeBatch(b){group.remove(b.mesh);b.mesh.dispose();}
 function rebuildBatches(){
  const old=new Map(batches.map(b=>[b.key,b])),next=[],byKind=new Map();
  for(const o of staticItems){if(!templates.has(o.obj))continue;const level=lodLevels.get(o.id)||0,key=o.obj+':'+level+(chunkMode?':'+chunkKey(o.x,o.z):PROFILE.mobile?':'+Math.floor(o.x/7)+':'+Math.floor(o.z/7):'');if(!byKind.has(key))byKind.set(key,[]);byKind.get(key).push(o);}
  for(const [groupKey,instances] of byKind){const kind=instances[0].obj,level=lodLevels.get(instances[0].id)||0,signature=JSON.stringify(instances.map(o=>[o.id,o.x,o.y,o.z,o.rotation,o.scale]));
   templates.get(kind).parts.forEach((part,i)=>{
    const key=groupKey+':part'+i,geometry=geometryFor(part,level),prev=old.get(key);
    if(prev&&prev.signature===signature&&prev.mesh.geometry===geometry&&prev.mesh.material===part.material){old.delete(key);next.push(prev);reusedBatches++;return;}
    if(prev){removeBatch(prev);old.delete(key);}
    const mesh=new THREE.InstancedMesh(geometry,part.material,instances.length);mesh.name='asset:'+key;
    mesh.castShadow=shadows&&!PROFILE.safe;mesh.receiveShadow=shadows;
    instances.forEach((o,j)=>mesh.setMatrixAt(j,transform(o,part)));
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);const batch={key,signature,mesh,part,instances,level};packBatch(batch);next.push(batch);newBatches++;
   });
  }
  for(const b of old.values())removeBatch(b);batches=next;
 }
 function setStatic(items,sample,terrainChanged=true){
  const sig=JSON.stringify(items.map(o=>[o.id,o.obj,o.x,o.y,o.z,o.scale,o.rotation]));
  if(terrainChanged||sig!==contactSignature){rebuildContact(items,sample);contactSignature=sig;}staticItems=items;
  if(!chunkMode)setHidden(new Set());
  const ids=new Set(items.map(o=>o.id));for(const [id] of lodLevels)if(!ids.has(id)&&!crystals.has(id))lodLevels.delete(id);
  for(const o of items)lodLevels.set(o.id,levelFor(o));rebuildBatches();
 }
 function updateView(cam,now,editor){
  const modeChanged=editor!==lodEditor;lodView=cam;lodEditor=editor;
  if(!modeChanged&&now-lodLast<220)return;lodLast=now;
  let changed=false;
  for(const o of staticItems){const level=levelFor(o);if(level!==(lodLevels.get(o.id)||0)){lodLevels.set(o.id,level);changed=true;}}
  if(changed)rebuildBatches();
  const model=templates.get('crystal');if(model)for(const [id,g] of crystals){const o=g.userData.assetObject;if(!o)continue;const level=levelFor(o);if(level===(lodLevels.get(id)||0))continue;lodLevels.set(id,level);g.children.forEach((mesh,i)=>{mesh.geometry=geometryFor(model.parts[i],level);});}
 }
 function setHidden(next){
  const previous=hidden;hidden=next;
  for(const b of batches)if(b.instances.some(o=>previous.has(o.id)!==next.has(o.id)))packBatch(b);
 }
 function setCrystals(items){
  const wanted=new Set(items.map(o=>o.id));for(const [id,g] of crystals)if(!wanted.has(id)){floating.remove(g);crystals.delete(id);lodLevels.delete(id);g.userData.assetObject=null;if(optimizeCPU&&crystalPool.length<12)crystalPool.push(g);}
  const model=templates.get('crystal');if(!model)return;
  for(const o of items){let g=crystals.get(o.id);if(!g){const level=levelFor(o);lodLevels.set(o.id,level);g=optimizeCPU?crystalPool.pop():null;if(g){poolHits++;g.children.forEach((mesh,i)=>{mesh.geometry=geometryFor(model.parts[i],level);mesh.material=model.parts[i].material;mesh.receiveShadow=shadows;});}else{g=new THREE.Group();for(const part of model.parts){const m=new THREE.Mesh(geometryFor(part,level),part.material);m.matrixAutoUpdate=false;m.matrix.copy(part.matrix);m.castShadow=false;m.receiveShadow=shadows;g.add(m);}}floating.add(g);crystals.set(o.id,g);}
   g.userData.assetObject=o;g.position.set(o.x,o.y,o.z);g.rotation.y=o.rotation*Math.PI/180;g.scale.setScalar(o.scale);
  }
 }
 function setShadows(v){shadows=v;for(const b of batches){b.mesh.castShadow=v&&!PROFILE.safe;b.mesh.receiveShadow=v;}for(const g of crystals.values())g.traverse(m=>{if(m.isMesh)m.receiveShadow=v;});}
 return {prepare,has,extent,setAssetPreview,clearAssetPreview,setStatic,setHidden,setCulled,occluderTriangles,setCrystals,setShadows,updateView,setLODFactor(v){if(lodFactor!==v){lodFactor=v;lodLast=-Infinity;}},diagnostics:()=>({budgetMiB:budget/1048576,estimatedMiB:Math.round(totalBytes()/104857.6)/10,overBudgetMiB:Math.round(Math.max(0,totalBytes()-budget)/104857.6)/10,poolHits,poolSize:crystalPool.length,culledInstances:staticItems.filter(o=>culled.has(o.id)).length,reusedBatches,newBatches,ktxEnabled,ktxFailures,ktxModels:[...templates].filter(([k,t])=>t.compressed).map(([k])=>k),ktxBytes:[...templates.values()].filter(t=>t.compressed).reduce((n,t)=>n+t.bytes,0),lodDisabled,lodCounts:[0,1,2].map(level=>staticItems.filter(o=>(lodLevels.get(o.id)||0)===level).length+[...crystals.keys()].filter(id=>(lodLevels.get(id)||0)===level).length),lodModels:Object.fromEntries([...templates].map(([k,t])=>[k,[0,1,2].map(level=>t.parts.reduce((n,p)=>n+countTriangles(geometryFor(p,level)),0))])),wanted:[...wantedKinds],evicted,ready:[...templates.keys()],pending:[...pending.keys(),...queued],profile:PROFILE.low?'Low / memory safe':PROFILE.mobile?(PROFILE.high?'Mobile high':'Mobile balanced'):PROFILE.safe?'Safari balanced':'Desktop',textureLimit:PROFILE.textureLimit,textureSizes:Object.fromEntries([...templates.keys()].map(k=>[k,textureSize(k,PROFILE)])),contactShadows:contact?.count||0,textureMiB:Math.round(textureBytes/1048576),failed:[...failed],instances:staticItems.length,triangles:batches.reduce((n,b)=>n+countTriangles(b.mesh.geometry)*b.mesh.count,0)+[...crystals.values()].reduce((n,g)=>n+g.children.reduce((s,p)=>s+countTriangles(p.geometry),0),0)})};
}
