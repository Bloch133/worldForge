// WorldForge 3.0.15.1 — only the approved Runway crystal. No legacy model dependency.
export const CRYSTAL_HEIGHT=.62;
export const CRYSTAL_TRIANGLES=920;
export function crystalMaterial(T,source,hasColors,profile={}){
 const map=source?.map||null;
 // Consistent visible alpha on mobile and desktop, no transmission render pass.
 return new T.MeshStandardMaterial({color:map||hasColors?0xffffff:0x39cfff,map,vertexColors:hasColors,roughness:.16,metalness:0,emissive:0x43cfff,emissiveMap:map,emissiveIntensity:.32,side:T.FrontSide,transparent:true,opacity:.82,depthWrite:false,depthTest:true,fog:true});
}
export async function loadCrystal(T,loader,profile={},file=null){
 let gltf;
 if(file){gltf=await loader.parseAsync(await file.arrayBuffer(),'');}
 else{
  const url=new URL('./assets/nature/105-crystal.glb',import.meta.url);
  const response=await fetch(url.href,{cache:'no-store'});
  if(!response.ok)throw Error('Runway GLB kunne ikke hentes (HTTP '+response.status+')');
  gltf=await loader.parseAsync(await response.arrayBuffer(),new URL('.',url).href);
 }
 const meshes=[],originals=new Set(),geometries=new Set(),sourceTextures=new Set(),newMaterials=new Set(),keptTextures=new Set();
 try{
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o=>{if(o.isMesh){meshes.push(o);geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m)continue;originals.add(m);for(const v of Object.values(m))if(v?.isTexture)sourceTextures.add(v);}}});
  if(meshes.length!==1||meshes.some(m=>m.isSkinnedMesh||!m.geometry?.attributes.position))throw Error('Invalid crystal mesh');
  const triangles=meshes.reduce((n,m)=>n+(m.geometry.index?.count||m.geometry.attributes.position.count)/3,0);
  if(triangles===44)throw Error('Forkert GLB: gammel 44-trekantsmodel, ikke Runway');
  if(triangles!==CRYSTAL_TRIANGLES)throw Error('Forkert GLB: forventer godkendt Runway-model med 920 trekanter, fandt '+triangles);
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
export function crystalYaw(rotation,now,x=0,z=0){return rotation*Math.PI/180+(Number.isFinite(now)?now:0)*.00065+x*.31+z*.17;}
export function crystalGlow(T,low=false){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 const grad=ctx.createRadialGradient(32,32,1,32,32,32);
 grad.addColorStop(0,'rgba(255,255,255,.55)');grad.addColorStop(.33,'rgba(255,255,255,.28)');grad.addColorStop(.62,'rgba(255,255,255,.10)');grad.addColorStop(1,'rgba(255,255,255,0)');
 ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 return new T.SpriteMaterial({map,color:0x56eaff,transparent:true,opacity:low?.44:.64,blending:T.AdditiveBlending,depthWrite:false,depthTest:true,toneMapped:false,fog:true});
}
export function glowPulse(now,low=false){return (low?.44:.64)+Math.sin(now*.0024)*(low?.055:.085);}
export function addCrystalGlow(T,group,material){
 if(!material)return;
 const sprite=new T.Sprite(material);sprite.name='Crystal 105 runtime halo';sprite.position.y=CRYSTAL_HEIGHT*.5;sprite.scale.set(.86,.99,1);group.add(sprite);
}
