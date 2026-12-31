// WorldForge 3.0.12 — Asset 105: 44-triangle collectible. Runtime glow, no scene lights.
export const CRYSTAL_TRIANGLES=44;
export const CRYSTAL_HEIGHT=.62;
export function crystalYaw(rotation,now,x=0,z=0){return rotation*Math.PI/180+(Number.isFinite(now)?now:0)*.00065+x*.31+z*.17;}
export async function loadCrystal(T,loader){
 const gltf=await loader.loadAsync(new URL('./assets/nature/105-crystal.glb',import.meta.url).href);
 const found=[];gltf.scene.traverse(o=>{if(o.isMesh)found.push(o);});
 if(found.length!==1)throw Error('Crystal must contain one mesh');
 const mesh=found[0],g=mesh.geometry;
 if(!g.attributes.color||(g.index?.count||g.attributes.position.count)/3!==CRYSTAL_TRIANGLES)throw Error('Crystal geometry mismatch');
 gltf.scene.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(gltf.scene),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
 if(![size.x,size.y,size.z].every(v=>Number.isFinite(v)&&v>0))throw Error('Crystal bounds invalid');
 const s=CRYSTAL_HEIGHT/size.y;
 const fit=new T.Matrix4().makeScale(s,s,s).multiply(new T.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z));
 const material=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,fog:true});
 for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material])m.dispose();
 return {parts:[{geometry:g,material,matrix:fit.multiply(mesh.matrixWorld)}],triangles:CRYSTAL_TRIANGLES,bytes:0,compressed:false,crystal105:true,extent:[size.x*s,CRYSTAL_HEIGHT,size.z*s]};
}
export function crystalGlow(T,low=false){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 const grad=ctx.createRadialGradient(32,32,1,32,32,32);
 grad.addColorStop(0,'rgba(255,255,255,.55)');grad.addColorStop(.33,'rgba(255,255,255,.28)');grad.addColorStop(.62,'rgba(255,255,255,.10)');grad.addColorStop(1,'rgba(255,255,255,0)');
 ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 return new T.SpriteMaterial({map,color:0x33dfff,transparent:true,opacity:low?.34:.53,blending:T.AdditiveBlending,depthWrite:false,depthTest:true,toneMapped:false,fog:true});
}
export function addCrystalGlow(T,group,material){
 if(!material)return;
 const sprite=new T.Sprite(material);sprite.name='Crystal 105 runtime halo';sprite.position.y=CRYSTAL_HEIGHT*.5;sprite.scale.set(.86,.99,1);group.add(sprite);
}
