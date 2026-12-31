// WorldForge 3.0.13 — Runway log 106. Runtime ground pivot, length alignment and four LOD slots.
import {makeLevels} from './log-lod-client.mjs';
import {oakLevel} from '../v3.0.8/oak-101.mjs';
export const LOG_SIZE=[2,.72,.86];
export function logLevel(distance,scale,previous,options){return oakLevel(distance,scale,previous,options);}
export function majorAxis(xx,zz,xz){return .5*Math.atan2(2*xz,xx-zz);}
export async function loadLog(T,gltf,disabled=false){
 const meshes=[],originals=new Set(),geometries=new Set(),textures=new Set(),retained=new Set(),materials=new Set(),extra=new Set();
 try{
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o=>{if(o.isMesh){meshes.push(o);geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m)continue;originals.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}}});
  if(!meshes.length||meshes.some(m=>m.isSkinnedMesh||!m.geometry?.attributes.position))throw Error('Invalid log mesh');
  const triangles=meshes.reduce((n,m)=>n+(m.geometry.index?.count||m.geometry.attributes.position.count)/3,0);
  if(!Number.isInteger(triangles)||triangles<8||triangles>12000)throw Error('Log triangle budget exceeded');
  const points=[],p=new T.Vector3();let sx=0,sz=0,xx=0,zz=0,xz=0;
  for(const m of meshes){const attr=m.geometry.attributes.position;for(let i=0;i<attr.count;i++){p.fromBufferAttribute(attr,i).applyMatrix4(m.matrixWorld);if(![p.x,p.y,p.z].every(Number.isFinite))throw Error('Nonfinite vertex');points.push(p.clone());sx+=p.x;sz+=p.z;xx+=p.x*p.x;zz+=p.z*p.z;xz+=p.x*p.z;}}
  const n=points.length,angle=majorAxis(xx-sx*sx/n,zz-sz*sz/n,xz-sx*sz/n);
  const rotate=new T.Matrix4().makeRotationY(angle),bounds=new T.Box3();
  for(const point of points)bounds.expandByPoint(point.applyMatrix4(rotate));
  const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  if(Math.min(size.x,size.y,size.z)<.00001)throw Error('Invalid log bounds');
  // Align the horizontal long axis to X, then fit within the chosen size and footprint.
  const fit=new T.Matrix4().makeScale(LOG_SIZE[0]/size.x,LOG_SIZE[1]/size.y,Math.min(LOG_SIZE[0]/size.x,LOG_SIZE[2]/size.z)).multiply(new T.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z)).multiply(rotate);
  const parts=[];
  for(const mesh of meshes){
   const g=mesh.geometry,convert=m=>{const mat=new T.MeshStandardMaterial({color:m?.color||0xffffff,map:m?.map||null,vertexColors:!!g.attributes.color,roughness:.95,metalness:0,side:T.FrontSide});materials.add(mat);if(mat.map)retained.add(mat.map);return mat;};
   const material=Array.isArray(mesh.material)?mesh.material.map(convert):convert(mesh.material);
   const levels=disabled?[g,g,g,g]:await makeLevels(T,g);for(const level of levels)if(level!==g)extra.add(level);
   parts.push({geometry:g,levels,material,matrix:fit.clone().multiply(mesh.matrixWorld)});
  }
  for(const m of originals)m.dispose();for(const t of textures)if(!retained.has(t))t.dispose();
  const counts=[0,1,2,3].map(i=>parts.reduce((n,p)=>n+(p.levels[i].index?.count||p.levels[i].attributes.position.count)/3,0));
  return {parts,triangles,counts,bytes:0,compressed:false,authoredNature:true,extent:[2,.72,Math.min(size.z*2/size.x,.86)]};
 }catch(e){for(const m of originals)m.dispose();for(const m of materials)m.dispose();for(const g of geometries)g.dispose();for(const g of extra)g.dispose();for(const t of textures)t.dispose();throw e;}
}
