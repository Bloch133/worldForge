import {createHologram,visibilityClass} from '../v3.0.15.2/hologram.mjs';
import {MUSHROOM_HEIGHT,MUSHROOM_SCALE,MUSHROOM_TRIANGLES,mushroomLevel} from '../v3.0.14/mushroom-107.mjs';
import {loadLog,logLevel} from '../v3.0.13/log-106.mjs';
import {loadCrystal,crystalGlow,glowPulse,addCrystalGlow,crystalYaw} from '../v3.0.15.1/crystal-105.mjs';
import {ROCK_HEIGHT,ROCK_SCALE,ROCK_TRIANGLES,rockLevel} from '../v3.0.11/rock-104.mjs';
import {BUSH_HEIGHT,BUSH_SCALE,BUSH_TRIANGLES,bushLevel} from '../v3.0.10/bush-103.mjs';
import {PINE_SCALE,PINE_TRIANGLES} from '../v3.0.9/pine-102.mjs';
import {OAK_SCALE,OAK_TRIANGLES,oakLevel} from '../v3.0.8/oak-101.mjs';
// WorldForge 2.1 – textured world assets. Static meshes are instanced by GLB part.
// Gameplay, editor placement and collision never depend on the asynchronous loader.
import {PROFILE,textureSize} from '../v2.1.13/asset-profile.mjs';
import {chooseLOD,cameraDistance,triangles as countTriangles} from '../v2.1.13/lod.mjs';
import {makeLevels} from '../v2.1.13/lod-client.mjs';
import {chunkKey} from '../v2.1.13/chunks.mjs';
import {BLOCKERS,largestTriangles} from '../v2.1.13/occlusion.mjs';
import {geometryBytes,budgetBytes,evictionPlan} from '../v2.1.13/cpu-memory.mjs';
import {gpuTextureSupport,compressedFile,textureByteEstimate} from '../v2.1.13/texture-compression.mjs';
export const ASSETS=Object.freeze({
 tree:[1.32,2.1,1.30],pine:[1.22,2.18,1.22],rock:[.98,.65,.88],
 bush:[.86,.65,.86],log:[2,.72,.86],flower:[.76,.35,.76],mushroom:[.55,.65,.60],
 house:[1.14,1.64,1.14],bridge:[.96,.55,.98],fence:[.98,.76,.24],
 portal:[1.08,1.45,.64],torch:[.38,.86,.38],lantern:[.44,1.35,.44],
 barrel:[.56,.70,.56],stall:[1.30,1.55,1.06],crystal:[.52,.62,.52]
});
const LOADER='https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/GLTFLoader.js';
export function createWorldAssets(THREE,scene,onChange=()=>{},renderer=null){
 const group=new THREE.Group(),floating=new THREE.Group();
 group.name='WorldForge world assets';floating.name='WorldForge crystal instances';scene.add(group,floating);
 const templates=new Map(),pending=new Map(),failed=new Set();
 const tmp=new THREE.Object3D(),matrix=new THREE.Matrix4(),hiddenMatrix=new THREE.Matrix4().makeScale(0,0,0);
 let loaderPromise=null,ktxLoaderPromise=null,manifestPromise=null,notifyPending=false,batches=[],staticItems=[],hidden=new Set(),crystals=new Map(),shadows=true;
 const queued=new Set(),lastWanted=new Map();let wantedKinds=new Set(),pinnedKinds=new Set(),levelActive=false,active=0,textureBytes=0,evicted=0;const RESIDENCE_MS=12000;
 const optimizeCPU=new URLSearchParams(location.search).get('cpu')!=='off',budget=budgetBytes(PROFILE),crystalPool=[];let poolHits=0;
 function totalBytes(){return [...templates.values()].reduce((n,t)=>n+t.bytes+t.geometryBytes,0);}
 const ktxEnabled=!PROFILE.low&&new URLSearchParams(location.search).get('ktx')!=='off'&&gpuTextureSupport(renderer);let ktxFailures=0;const ktxFailedKinds=new Set();
 const lodDisabled=new URLSearchParams(location.search).get('lod')==='off';let lodView=null,lodEditor=true,lodLast=-Infinity,lodFactor=1;const lodLevels=new Map();
 function levelFor(o){if(templates.get(o.obj)?.crystal105)return 0;const pick=templates.get(o.obj)?.authoredNature?(o.obj==='mushroom'?mushroomLevel:o.obj==='log'?logLevel:o.obj==='rock'?rockLevel:o.obj==='bush'?bushLevel:oakLevel):chooseLOD;return lodView?pick(cameraDistance(o,lodView.eye),o.scale,lodLevels.get(o.id)||0,{low:PROFILE.low,high:PROFILE.high,editor:lodEditor,disabled:lodDisabled,factor:lodFactor}):0;}
 function geometryFor(part,level){return part.levels?.[level]||part.geometry;}
 function materialFor(part,level){return part.materials?.[level]||part.material;}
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
  if(!manifestPromise)manifestPromise=fetch(new URL('../v2.1.13/assets/world/manifest.json',import.meta.url),{cache:'no-store'}).then(r=>r.ok?r.json():{}).catch(()=>({}));
  return manifestPromise;
 }
 const natureConfigs={
 tree:{file:'../v3.0.8/assets/nature/101-oak-tree.glb',counts:OAK_TRIANGLES,scale:OAK_SCALE,height:4,tag:'Oak',event:'wf3oak'},
 pine:{file:'../v3.0.9/assets/nature/102-pine-tree.glb',counts:PINE_TRIANGLES,scale:PINE_SCALE,height:4,tag:'Pine',event:'wf3pine'},
 bush:{file:'../v3.0.10/assets/nature/103-bush.glb',counts:BUSH_TRIANGLES,scale:BUSH_SCALE,height:BUSH_HEIGHT,tag:'Bush',event:'wf3bush'},
 rock:{file:'../v3.0.11/assets/nature/104-rock.glb',counts:ROCK_TRIANGLES,scale:ROCK_SCALE,height:ROCK_HEIGHT,tag:'Rock',event:'wf3rock'},
 log:{file:'../v3.0.13/assets/nature/106-log.glb',tag:'Log',event:'wf3log'},
 mushroom:{file:'../v3.0.14/assets/nature/107-mushroom.glb',counts:MUSHROOM_TRIANGLES,scale:MUSHROOM_SCALE,height:MUSHROOM_HEIGHT,tag:'Mushroom',event:'wf3mushroom'}
 };
 let crystalHalo=null;
 const natureFiles=new Map();
 let crystalFile=window.WF3PendingCrystalFile||null;delete window.WF3PendingCrystalFile;
 function reportCrystal(status,detail,triangles=0){window.WF3CrystalStatus={status,detail,triangles};window.dispatchEvent(new CustomEvent('wf3crystal',{detail:window.WF3CrystalStatus}));}
 window.WF3SelectCrystalFile=async file=>{if(levelActive){reportCrystal('error','Vælg ny GLB i Builder før du starter banen');return;}crystalFile=file;reportCrystal('loading','Indlæser valgt Runway GLB…');try{await pending.get('crystal');}catch{}const old=templates.get('crystal');if(old){for(const g of crystals.values())floating.remove(g);crystals.clear();crystalPool.length=0;templates.delete('crystal');textureBytes=Math.max(0,textureBytes-old.bytes);disposeTemplate(old);}failed.delete('crystal');queued.add('crystal');pump();notify();};
 function natureReport(kind,status,detail=''){const c=natureConfigs[kind];window['WF3'+c.tag+'Status']={status,detail};window.dispatchEvent(new CustomEvent(c.event,{detail:window['WF3'+c.tag+'Status']}));}
 function setNatureActive(kind,on){window['WF3'+natureConfigs[kind].tag+'Active']=on;}
 async function loadNature(kind){
  const c=natureConfigs[kind],file=natureFiles.get(kind),url=new URL(c.file,import.meta.url);
  loaderPromise??=import(LOADER).then(mod=>makeLoader(mod,false));const loader=await loaderPromise;
  const gltf=file?await loader.parseAsync(await file.arrayBuffer(),''):await loader.loadAsync(url.href);
  if(kind==='log'){const result=await loadLog(THREE,gltf,lodDisabled);try{result.bytes=await optimizeTextures(result.parts,kind);result.geometryBytes=geometryBytes(result.parts);}catch(e){disposeTemplate(result);throw e;}setNatureActive(kind,true);natureReport(kind,'ready',(file?'Lokal':'GitHub')+' GLB · LOD '+result.counts.join(' / ')+' tris');return result;}
  const levels=[],materials=[];
  try{
   if(gltf.scenes?.length!==4)throw Error('Nature asset requires four LOD scenes');
   for(let i=0;i<4;i++){const found=[];gltf.scenes[i].traverse(o=>{if(o.isMesh)found.push(o);});if(found.length!==1)throw Error('Invalid LOD mesh count');const mesh=found[0],g=mesh.geometry;const count=countTriangles(g);if(count!==c.counts[i])throw Error('Unexpected LOD '+i+' triangle count');g.computeBoundingBox();const s=g.boundingBox.getSize(new THREE.Vector3());if(![s.x,s.y,s.z].every(Number.isFinite)||Math.abs(s.y-c.height)>.025||Math.abs(g.boundingBox.min.y)>.025)throw Error('Invalid nature scale or pivot');levels.push(g);materials.push(mesh.material);}
   const size=levels[0].boundingBox.getSize(new THREE.Vector3());
   const part={geometry:levels[0],material:materials[0],levels,materials,matrix:new THREE.Matrix4().makeScale(c.scale,c.scale,c.scale)};
   const bytes=await optimizeTextures(materials.map(material=>({material})),kind);
   const result={parts:[part],triangles:c.counts[0],bytes,geometryBytes:geometryBytes([part]),compressed:false,authoredNature:true,extent:[size.x*c.scale,size.y*c.scale,size.z*c.scale]};
   setNatureActive(kind,true);natureReport(kind,'ready',file?'Lokal GLB · fire LOD-niveauer':'GitHub GLB · fire LOD-niveauer');return result;
  }catch(e){const gs=new Set(),ms=new Set(),ts=new Set();for(const sc of gltf.scenes||[])sc.traverse(o=>{if(o.isMesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){ms.add(m);for(const v of Object.values(m||{}))if(v?.isTexture)ts.add(v);}}});for(const g of gs)g.dispose();for(const m of ms)m?.dispose();for(const t of ts)t.dispose();throw e;}
 }
 for(const [kind,c] of Object.entries(natureConfigs)){
  const key='WF3Pending'+c.tag+'File';if(window[key])natureFiles.set(kind,window[key]);delete window[key];setNatureActive(kind,false);
  window['WF3Select'+c.tag+'File']=async file=>{if(levelActive){natureReport(kind,'fallback','Vælg ny GLB i Builder før du starter banen');return;}natureFiles.set(kind,file);try{await pending.get(kind);}catch{}const old=templates.get(kind);if(old){for(const b of batches.filter(b=>b.instances[0]?.obj===kind))removeBatch(b);batches=batches.filter(b=>b.instances[0]?.obj!==kind);templates.delete(kind);textureBytes=Math.max(0,textureBytes-old.bytes);disposeTemplate(old);}setNatureActive(kind,false);failed.delete(kind);queued.add(kind);pump();notify();};
 }
 function startLoad(kind){
  if(!Object.hasOwn(ASSETS,kind)||templates.has(kind)||pending.has(kind)||failed.has(kind))return;
  const job=(async()=>{
   if(natureConfigs[kind]){try{const result=await loadNature(kind);templates.set(kind,result);textureBytes+=result.bytes;if(!lastWanted.has(kind))lastWanted.set(kind,performance.now());if(wantedKinds.has(kind))notify();return;}catch(e){setNatureActive(kind,false);natureReport(kind,'fallback','Vælg eller upload '+natureConfigs[kind].file.split('/').pop());console.warn('Nature fallback:',kind,e);}}
   if(kind==='crystal'){
    let result=null;
    reportCrystal('loading','Indlæser Runway GLB…');
    try{
     loaderPromise??=import(LOADER).then(mod=>makeLoader(mod,false));
     const loader=await loaderPromise;
     result=await loadCrystal(THREE,loader,PROFILE,crystalFile);
     result.bytes=await optimizeTextures(result.parts,kind);
     result.geometryBytes=geometryBytes(result.parts);
     if(!crystalHalo){try{crystalHalo=crystalGlow(THREE,PROFILE.low);}catch(e){console.warn('Crystal halo unavailable',e);}}
     textureBytes+=result.bytes;
     templates.set(kind,result);
     reportCrystal('ready',crystalFile?'Lokal Runway GLB':'GitHub Runway GLB',result.triangles);
     if(!lastWanted.has(kind))lastWanted.set(kind,performance.now());
    }catch(e){
     if(result)disposeTemplate(result);
     failed.add(kind);reportCrystal('error',String(e.message||e));console.warn('Runway crystal load failed:',e);
    }
    if(wantedKinds.has(kind))notify();return; // Terminal path: never load legacy manifest crystal.
   }
   const entries=await manifest(),entry=entries?.models?.[kind];
   if(!entry||entry.status!=='ready'||entry.file!==kind+'.glb'){failed.add(kind);return;}
   const source=new URL('../v2.1.13/assets/world/'+entry.file,import.meta.url).href;
   let gltf=null,compressed=false;
   const preferred=compressedFile(kind,entry,ktxEnabled&&!ktxFailedKinds.has(kind));
   if(preferred){try{
    const loader=await getCompressedLoader();gltf=await loader.loadAsync(new URL('../v2.1.13/assets/world/'+preferred,import.meta.url).href);compressed=true;
   }catch(err){ktxFailures++;ktxFailedKinds.add(kind);console.warn('WorldForge KTX2 fallback:',kind,err);}}
   if(!gltf){loaderPromise??=import(LOADER).then(mod=>makeLoader(mod,false));const loader=await loaderPromise;gltf=await loader.loadAsync(source);}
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
   const bytes=await optimizeTextures(parts,kind);textureBytes+=bytes;
   if(!lodDisabled)for(const part of parts)part.levels=await makeLevels(THREE,part.geometry);
   templates.set(kind,{parts,triangles,bytes,geometryBytes:geometryBytes(parts),compressed,extent:[size.x*horizontal,size.y*vertical,size.z*horizontal]});if(!lastWanted.has(kind))lastWanted.set(kind,performance.now());if(wantedKinds.has(kind))notify();
  })().catch(err=>{failed.add(kind);console.warn('WorldForge asset fallback:',kind,err);}).finally(()=>{pending.delete(kind);active--;setTimeout(pump,PROFILE.safe?120:0);});
  pending.set(kind,job);
 }
 function disposeTemplate(template){
  const geos=new Set(),mats=new Set(),tex=new Set(),images=new Set();
  for(const p of template.parts){for(const geo of p.levels||[p.geometry])geos.add(geo);for(const mat of (p.materials|| (Array.isArray(p.material)?p.material:[p.material])))if(mat){mats.add(mat);for(const v of Object.values(mat))if(v?.isTexture)tex.add(v);}}
  for(const t of tex){if(t.image)images.add(t.image);t.dispose();}
  for(const mat of mats)mat.dispose();for(const geo of geos)geo.dispose();
  for(const img of images){if(typeof img.close==='function')img.close();else if(img.tagName==='CANVAS'){img.width=1;img.height=1;}}
 }
 function trim(now){
  const referenced=new Set([...pinnedKinds,...wantedKinds,...staticItems.map(o=>o.obj)]);if(crystals.size)referenced.add('crystal');
  const plan=evictionPlan([...templates].map(([kind,t])=>({kind,last:lastWanted.get(kind)??now,bytes:t.bytes+t.geometryBytes})),referenced,now,totalBytes(),optimizeCPU?budget:Infinity,RESIDENCE_MS);
  for(const kind of plan){const t=templates.get(kind);if(kind==='crystal')crystalPool.length=0;templates.delete(kind);if(natureConfigs[kind])setNatureActive(kind,false);lastWanted.delete(kind);textureBytes=Math.max(0,textureBytes-t.bytes);disposeTemplate(t);evicted++;}
 }
 function prepare(items){if(PROFILE.disabled)return;const now=performance.now();
  wantedKinds=new Set([...pinnedKinds,...items.map(o=>o.obj).filter(k=>Object.hasOwn(ASSETS,k))]);for(const k of wantedKinds)lastWanted.set(k,now);
  // Respect the current view's priority: visible, prefetch, then recently visible.
  queued.clear();for(const kind of wantedKinds)if(!templates.has(kind)&&!pending.has(kind)&&!failed.has(kind))queued.add(kind);
  trim(now);pump();
 }
 function beginLevel(items){levelActive=true;pinnedKinds=new Set(PROFILE.disabled?[]:items.map(o=>o.obj).filter(k=>Object.hasOwn(ASSETS,k)));prepare(items);}
 function endLevel(){levelActive=false;pinnedKinds.clear();}
 function levelStatus(){const kinds=[...pinnedKinds],done=kinds.filter(k=>templates.has(k)||failed.has(k));const fallback=done.filter(k=>failed.has(k)||(k==='crystal'&&templates.get(k)?.source!=='Runway GLB')||(natureConfigs[k]&&!window['WF3'+natureConfigs[k].tag+'Active']));return {total:kinds.length,done:done.length,failed:fallback,ready:done.length===kinds.length};}
 function has(kind){return templates.has(kind);}
 function extent(kind){return templates.get(kind)?.extent||ASSETS[kind];}
 function transform(o,part,out=matrix){
  tmp.position.set(o.x,o.y,o.z);tmp.rotation.set(0,o.rotation*Math.PI/180,0);if(o.groundNormal){const tilt=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...o.groundNormal));tmp.quaternion.premultiply(tilt);}tmp.scale.setScalar(o.scale);tmp.updateMatrix();
  return out.copy(tmp.matrix).multiply(part.matrix);
 }
 let reusedBatches=0,newBatches=0,contactSignature='',culled=new Set();
 const triangleCache=new WeakMap(),occlusionPoint=new THREE.Vector3();
 const hologramMaterial=createHologram(THREE);
 function packBatch(b){
  let n=0,f=0;
  for(const o of b.instances){
   const state=visibilityClass(o.id,hidden,culled);
   if(state<0)continue;
   if(state===0){b.mesh.setMatrixAt(n++,transform(o,b.part));continue;}
   if(!b.hologram){
    const ghost=new THREE.InstancedMesh(b.mesh.geometry,hologramMaterial,b.instances.length);
    ghost.name='camera-hologram:'+b.key;ghost.castShadow=false;ghost.receiveShadow=false;ghost.frustumCulled=false;group.add(ghost);b.hologram=ghost;
   }
   b.hologram.setMatrixAt(f++,transform(o,b.part));
  }
  b.mesh.count=n;b.mesh.visible=n>0;b.mesh.instanceMatrix.needsUpdate=true;
  if(b.hologram){b.hologram.count=f;b.hologram.visible=f>0;b.hologram.instanceMatrix.needsUpdate=true;}
 }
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
 function removeBatch(b){group.remove(b.mesh);b.mesh.dispose();if(b.hologram){group.remove(b.hologram);b.hologram.dispose();}}
 function rebuildBatches(){
  const old=new Map(batches.map(b=>[b.key,b])),next=[],byKind=new Map();
  for(const o of staticItems){if(!templates.has(o.obj))continue;const level=lodLevels.get(o.id)||0,key=o.obj+':'+level+(chunkMode?':'+chunkKey(o.x,o.z):PROFILE.mobile?':'+Math.floor(o.x/7)+':'+Math.floor(o.z/7):'');if(!byKind.has(key))byKind.set(key,[]);byKind.get(key).push(o);}
  for(const [groupKey,instances] of byKind){const kind=instances[0].obj,level=lodLevels.get(instances[0].id)||0,signature=JSON.stringify(instances.map(o=>[o.id,o.x,o.y,o.z,o.rotation,o.scale,o.groundNormal]));
   templates.get(kind).parts.forEach((part,i)=>{
    const key=groupKey+':part'+i,geometry=geometryFor(part,level),material=materialFor(part,level),prev=old.get(key);
    if(prev&&prev.signature===signature&&prev.mesh.geometry===geometry&&prev.mesh.material===material){old.delete(key);next.push(prev);reusedBatches++;return;}
    if(prev){removeBatch(prev);old.delete(key);}
    const mesh=new THREE.InstancedMesh(geometry,material,instances.length);mesh.name='asset:'+key;
    mesh.castShadow=shadows&&!PROFILE.safe;mesh.receiveShadow=shadows;
    instances.forEach((o,j)=>mesh.setMatrixAt(j,transform(o,part)));
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);const batch={key,signature,mesh,part,instances,level};packBatch(batch);next.push(batch);newBatches++;
   });
  }
  for(const b of old.values())removeBatch(b);batches=next;
 }
 function setStatic(items,sample,terrainChanged=true){
  const sig=JSON.stringify(items.map(o=>[o.id,o.obj,o.x,o.y,o.z,o.scale,o.rotation,o.groundNormal]));
  if(terrainChanged||sig!==contactSignature){rebuildContact(items,sample);contactSignature=sig;}staticItems=items;
  if(!chunkMode)setHidden(new Set());
  const ids=new Set(items.map(o=>o.id));for(const [id] of lodLevels)if(!ids.has(id)&&!crystals.has(id))lodLevels.delete(id);
  for(const o of items)lodLevels.set(o.id,levelFor(o));rebuildBatches();
 }
 function updateView(cam,now,editor,visualTime=now){
  if(crystalHalo)crystalHalo.opacity=glowPulse(visualTime,PROFILE.low);
  const crystalModel=templates.get('crystal');if(crystalModel?.crystal105)for(const g of crystals.values()){const o=g.userData.assetObject;if(o)g.rotation.y=crystalYaw(o.rotation,visualTime,o.x,o.z);}
  const modeChanged=editor!==lodEditor;lodView=cam;lodEditor=editor;
  if(!modeChanged&&now-lodLast<220)return;lodLast=now;
  let changed=false;
  for(const o of staticItems){const level=levelFor(o);if(level!==(lodLevels.get(o.id)||0)){lodLevels.set(o.id,level);changed=true;}}
  if(changed)rebuildBatches();
  
 }
 function setHidden(next){
  const previous=hidden;hidden=next;
  for(const b of batches)if(b.instances.some(o=>previous.has(o.id)!==next.has(o.id)))packBatch(b);
 }
 function setCrystals(items){
  const model=templates.get('crystal');
  // No mesh or halo without the one validated Runway template.
  if(!model?.crystal105){for(const [id,g] of crystals){floating.remove(g);lodLevels.delete(id);}crystals.clear();crystalPool.length=0;return;}
  const wanted=new Set(items.map(o=>o.id));for(const [id,g] of crystals)if(!wanted.has(id)){floating.remove(g);crystals.delete(id);lodLevels.delete(id);g.userData.assetObject=null;if(optimizeCPU&&crystalPool.length<12)crystalPool.push(g);}
  for(const o of items){
   let g=crystals.get(o.id);
   if(!g){
    lodLevels.set(o.id,0);g=optimizeCPU?crystalPool.pop():null;
    if(g){poolHits++;g.children.filter(mesh=>mesh.isMesh).forEach((mesh,i)=>{const part=model.parts[i];mesh.geometry=part.geometry;mesh.material=part.material;mesh.matrix.copy(part.matrix);});}
    else{g=new THREE.Group();for(const part of model.parts){const m=new THREE.Mesh(part.geometry,part.material);m.matrixAutoUpdate=false;m.matrix.copy(part.matrix);m.castShadow=false;m.receiveShadow=false;g.add(m);}addCrystalGlow(THREE,g,crystalHalo);}
    floating.add(g);crystals.set(o.id,g);
   }
   g.userData.assetObject=o;g.position.set(o.x,o.y,o.z);g.rotation.y=o.rotation*Math.PI/180;g.scale.setScalar(o.scale);
  }
 }
 function setShadows(v){shadows=v;for(const b of batches){b.mesh.castShadow=v&&!PROFILE.safe;b.mesh.receiveShadow=v;}for(const g of crystals.values())g.traverse(m=>{if(m.isMesh)m.receiveShadow=false;});}
 return {prepare,beginLevel,endLevel,levelStatus,has,extent,setStatic,setHidden,setCulled,occluderTriangles,setCrystals,setShadows,updateView,setLODFactor(v){if(lodFactor!==v){lodFactor=v;lodLast=-Infinity;}},diagnostics:()=>({budgetMiB:budget/1048576,estimatedMiB:Math.round(totalBytes()/104857.6)/10,overBudgetMiB:Math.round(Math.max(0,totalBytes()-budget)/104857.6)/10,poolHits,poolSize:crystalPool.length,hologramInstances:staticItems.filter(o=>hidden.has(o.id)).length,culledInstances:staticItems.filter(o=>culled.has(o.id)&&!hidden.has(o.id)).length,reusedBatches,newBatches,ktxEnabled,ktxFailures,ktxModels:[...templates].filter(([k,t])=>t.compressed).map(([k])=>k),ktxBytes:[...templates.values()].filter(t=>t.compressed).reduce((n,t)=>n+t.bytes,0),lodDisabled,lodCounts:[0,1,2,3].map(level=>staticItems.filter(o=>(lodLevels.get(o.id)||0)===level).length+[...crystals.keys()].filter(id=>(lodLevels.get(id)||0)===level).length),lodModels:Object.fromEntries([...templates].map(([k,t])=>[k,(t.authoredNature?[0,1,2,3]:[0,1,2]).map(level=>t.parts.reduce((n,p)=>n+countTriangles(geometryFor(p,level)),0))])),wanted:[...wantedKinds],evicted,ready:[...templates.keys()],pending:[...pending.keys(),...queued],profile:PROFILE.low?'Low / memory safe':PROFILE.mobile?(PROFILE.high?'Mobile high':'Mobile balanced'):PROFILE.safe?'Safari balanced':'Desktop',textureLimit:PROFILE.textureLimit,textureSizes:Object.fromEntries([...templates.keys()].map(k=>[k,textureSize(k,PROFILE)])),contactShadows:contact?.count||0,textureMiB:Math.round(textureBytes/1048576),failed:[...failed],instances:staticItems.length,triangles:batches.reduce((n,b)=>n+countTriangles(b.mesh.geometry)*(b.mesh.count+(b.hologram?.count||0)),0)+[...crystals.values()].reduce((n,g)=>n+g.children.reduce((s,p)=>s+(p.isMesh?countTriangles(p.geometry):p.isSprite?2:0),0),0)})};
}
