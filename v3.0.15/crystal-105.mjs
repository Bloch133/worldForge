// WorldForge 3.0.12.1 — Runway crystal with runtime glass and glow.
import {loadCrystal as loadLegacy,crystalYaw,addCrystalGlow,crystalGlow as legacyGlow} from '../v3.0.12/crystal-105.mjs';
export const CRYSTAL_HEIGHT=.62;
export const CRYSTAL_MAX_TRIANGLES=10000;
export function crystalMaterial(T,source,hasColors,profile={}){
 const cheap=!!(profile.safe||profile.mobile||profile.low);
 const map=source?.map||null;
 const common={color:map||hasColors?0xffffff:0x39cfff,map,vertexColors:hasColors,roughness:.16,metalness:0,emissive:0x43cfff,emissiveMap:map,emissiveIntensity:cheap?.36:.28,side:T.FrontSide,fog:true};
 // Transmission needs opacity=1 in Three.js; mobile uses ordinary alpha instead.
 return cheap?new T.MeshStandardMaterial({...common,transparent:true,opacity:.87,depthWrite:false}):
 new T.MeshPhysicalMaterial({...common,opacity:1,transparent:false,transmission:.25,thickness:.20,ior:1.35,clearcoat:.45,clearcoatRoughness:.16,depthWrite:true});
}
export async function loadCrystal(T,loader,profile={},file=null){
 let gltf;
 if(file){gltf=await loader.parseAsync(await file.arrayBuffer(),'');}
 else{
  // Prefer the corrected version path; retain compatibility with a proper upload in the old path.
  const urls=[new URL('./assets/nature/105-crystal.glb',import.meta.url),new URL('../v3.0.12.1/assets/nature/105-crystal.glb',import.meta.url)];
  let response=null;
  for(const url of urls){response=await fetch(url.href,{cache:'no-store'});if(response.ok)break;}
  if(!response?.ok)throw Error('Runway GLB mangler på GitHub');
  gltf=await loader.parseAsync(await response.arrayBuffer(),response.url.slice(0,response.url.lastIndexOf('/')+1));
 }
 const meshes=[],originals=new Set(),geometries=new Set(),sourceTextures=new Set(),newMaterials=new Set(),keptTextures=new Set();
 try{
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o=>{if(o.isMesh){meshes.push(o);geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m)continue;originals.add(m);for(const v of Object.values(m))if(v?.isTexture)sourceTextures.add(v);}}});
  if(!meshes.length||meshes.some(m=>m.isSkinnedMesh||!m.geometry?.attributes.position))throw Error('Invalid crystal mesh');
  const triangles=meshes.reduce((n,m)=>n+(m.geometry.index?.count||m.geometry.attributes.position.count)/3,0);
  if(triangles===44)throw Error('Forkert GLB: gammel 44-trekantsmodel, ikke Runway');
  if(triangles!==920)throw Error('Forkert GLB: forventer godkendt Runway-model med 920 trekanter, fandt '+triangles);
  const bounds=new T.Box3().setFromObject(gltf.scene),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  if(![size.x,size.y,size.z,center.x,center.y,center.z,bounds.min.y].every(Number.isFinite)||Math.min(size.x,size.y,size.z)<.00001)throw Error('Invalid crystal bounds');
  const s=CRYSTAL_HEIGHT/size.y,fit=new T.Matrix4().makeScale(s,s,s).multiply(new T.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z));
  const parts=meshes.map(mesh=>{
   const convert=m=>{const mat=crystalMaterial(T,m,!!mesh.geometry.attributes.color,profile);newMaterials.add(mat);for(const v of Object.values(mat))if(v?.isTexture)keptTextures.add(v);return mat;};
   return {geometry:mesh.geometry,material:Array.isArray(mesh.material)?mesh.material.map(convert):convert(mesh.material),matrix:fit.clone().multiply(mesh.matrixWorld)};
  });
  for(const m of originals)m.dispose();for(const t of sourceTextures)if(!keptTextures.has(t))t.dispose();
  return {parts,triangles,bytes:0,compressed:false,crystal105:true,source:'Runway GLB',extent:[size.x*s,CRYSTAL_HEIGHT,size.z*s]};
 }catch(e){for(const m of originals)m.dispose();for(const m of newMaterials)m.dispose();for(const g of geometries)g.dispose();for(const t of sourceTextures)t.dispose();throw e;}
}
export async function loadFallback(T,loader){const t=await loadLegacy(T,loader);t.source='Reserve fra 3.0.12';return t;}
export function crystalGlow(T,low=false){const mat=legacyGlow(T,low);if(mat){mat.color.setHex(0x56eaff);mat.opacity=low?.44:.64;}return mat;}
export function glowPulse(now,low=false){return (low?.44:.64)+Math.sin(now*.0024)*(low?.055:.085);}
export {crystalYaw,addCrystalGlow};
