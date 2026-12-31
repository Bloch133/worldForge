// Dedicated decoder for the verified, uncompressed WorldForge 201 GLB.
// Explicit mesh indices avoid duplicated node-name and scene-cloning ambiguities.
export const COUNTS=[4342,2314,1098,692];
const fail=m=>{throw Error('Slime 201: '+m);};
export function parse201(buffer){
 const d=new DataView(buffer);
 if(buffer.byteLength<28||d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==buffer.byteLength)fail('invalid GLB header');
 const n=d.getUint32(12,true),offset=20+n+8;
 if(d.getUint32(16,true)!==0x4e4f534a||offset>buffer.byteLength||d.getUint32(20+n+4,true)!==0x004e4942||offset+d.getUint32(20+n,true)>buffer.byteLength)fail('invalid chunks');
 const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n))),binLength=d.getUint32(20+n,true);
 if(json.scenes?.length!==4||json.meshes?.length!==7||json.images?.length!==5)fail('wrong asset layout');
 function view(i){const v=json.bufferViews[i],start=v?.byteOffset||0;if(!v||v.buffer!==0||start+v.byteLength>binLength)fail('buffer view '+i);return new Uint8Array(buffer,offset+start,v.byteLength);}
 function accessor(i){const a=json.accessors[i],v=json.bufferViews[a?.bufferView],components={SCALAR:1,VEC2:2,VEC3:3}[a?.type],Ctor={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[a?.componentType];if(!a||!v||!Ctor||!components||a.sparse||v.byteStride)fail('unsupported accessor '+i);const bytes=view(a.bufferView),start=a.byteOffset||0,len=a.count*components;if(start+len*Ctor.BYTES_PER_ELEMENT>bytes.byteLength||(bytes.byteOffset+start)%Ctor.BYTES_PER_ELEMENT)fail('invalid accessor '+i);return {array:new Ctor(buffer,bytes.byteOffset+start,len),size:components,count:a.count};}
 const meshes=json.meshes.map((m,i)=>{
  const p=m.primitives?.[0],expected=i<3?['Eye_L','Eye_R','Mouth'][i]:'SlimeBody_LOD'+(i-3);
  if(m.name!==expected||m.primitives.length!==1||p.mode!==4)fail('unexpected mesh '+i);
  const position=accessor(p.attributes.POSITION),normal=accessor(p.attributes.NORMAL),uv=accessor(p.attributes.TEXCOORD_0),index=accessor(p.indices),morph=p.targets?.[0]?accessor(p.targets[0].POSITION):null;
  if(position.size!==3||normal.count!==position.count||uv.count!==position.count||index.count%3||index.array.some(n=>n>=position.count)||position.array.some(n=>!Number.isFinite(n)))fail('invalid geometry '+i);
  if(i<3&&(!morph||morph.count!==position.count))fail('missing face morph '+i);
  const tex=json.materials[p.material]?.pbrMetallicRoughness?.baseColorTexture?.index;
  if(!Number.isInteger(tex)||!json.textures?.[tex])fail('missing texture '+i);
  return {name:expected,position,normal,uv,index,morph,texture:json.textures[tex].source,role:i<3?['left','right','mouth'][i]:null};
 });
 const levels=json.scenes.map((scene,i)=>{
  const ids=scene.nodes.map(n=>json.nodes[n]?.mesh);
  if(ids.join(',')!==[i+3,0,1,2].join(','))fail('unexpected LOD scene '+i);
  const count=ids.reduce((sum,k)=>sum+meshes[k].index.count/3,0);
  if(count!==COUNTS[i])fail('wrong triangle count '+i);
  const pos=meshes[i+3].position.array;let min=Infinity,max=-Infinity;
  for(let k=1;k<pos.length;k+=3){min=Math.min(min,pos[k]);max=Math.max(max,pos[k]);}
  if(Math.abs(min)>.025||Math.abs(max-min-.72)>.05)fail('invalid pivot '+i);
  return ids;
 });
 return {meshes,levels,images:json.images.map(im=>({bytes:view(im.bufferView),mime:im.mimeType}))};
}
async function decodeTexture(T,im,limit){
 const url=URL.createObjectURL(new Blob([im.bytes],{type:im.mime}));
 try{
  const image=await new Promise((resolve,reject)=>{
   const el=new Image(),timer=setTimeout(()=>reject(Error('Slime texture timeout')),12000);
   el.onload=()=>{clearTimeout(timer);resolve(el);};el.onerror=()=>{clearTimeout(timer);reject(Error('Slime texture decode failed'));};el.src=url;
  });
  const w=image.naturalWidth,h=image.naturalHeight;let source=image;
  if(Math.max(w,h)>limit){const ratio=limit/Math.max(w,h),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*ratio));c.height=Math.max(1,Math.round(h*ratio));const ctx=c.getContext('2d');if(ctx){ctx.drawImage(image,0,0,c.width,c.height);source=c;}}
  const t=new T.Texture(source);t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true;return t;
 }finally{URL.revokeObjectURL(url);}
}
export async function build201(T,buffer,profile,makeJelly,makeFace){
 const asset=parse201(buffer),limit=profile.safe||profile.low?512:profile.mobile?1024:2048;
 const used=new Set(asset.meshes.map(m=>m.texture));const textures=await Promise.all(asset.images.map((im,i)=>used.has(i)?decodeTexture(T,im,limit):null));
 const faceMaterials=new Map();function faceMaterial(m){const key=m.texture+':'+m.role;let mat=faceMaterials.get(key);if(!mat){mat=makeFace(T,{role:m.role,map:textures[m.texture]});faceMaterials.set(key,mat);}return mat;}
 const parts=asset.meshes.map(m=>{
  const geometry=new T.BufferGeometry();
  for(const [name,data] of [['position',m.position],['normal',m.normal],['uv',m.uv]])geometry.setAttribute(name,new T.BufferAttribute(data.array,data.size));
  geometry.setIndex(new T.BufferAttribute(m.index.array,1));
  if(m.morph){geometry.morphAttributes.position=[new T.BufferAttribute(m.morph.array,3)];geometry.morphTargetsRelative=true;}
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  const mat=m.role?faceMaterial(m):makeJelly(T,{map:textures[m.texture]},profile);
  const mesh=new T.Mesh(geometry,mat);mesh.name=m.name;mesh.castShadow=false;mesh.receiveShadow=false;if(m.role){mesh.userData.wfFaceRole=m.role;mesh.position.z=.036;mesh.renderOrder=4;mesh.updateMorphTargets();}else mesh.renderOrder=3;return mesh;
 });
 return asset.levels.map(ids=>{const group=new T.Group();for(const i of ids)group.add(parts[i].clone());return group;});
}
