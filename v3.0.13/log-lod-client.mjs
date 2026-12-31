// One local worker. Source geometry buffers are copied, never detached.
import {countIndices} from '../v2.1.13/lod.mjs';
let worker=null,seq=0,broken=false;
const pending=new Map();
function stop(reason){
 broken=true;worker?.terminate();worker=null;
 for(const task of pending.values()){clearTimeout(task.timer);task.reject(Error(reason));}pending.clear();
}
function request(positions,indices,attributes,weights){
 if(broken||typeof Worker==='undefined')return Promise.reject(Error('LOD worker unavailable'));
 if(!worker){
  try{worker=new Worker(new URL('./log-lod-worker.mjs',import.meta.url),{type:'module'});
   worker.onmessage=({data})=>{const job=pending.get(data.id);if(!job)return;pending.delete(data.id);clearTimeout(job.timer);if(data.error)job.reject(Error(data.error));else job.resolve(data.levels);};
   worker.onerror=()=>stop('LOD worker error');worker.onmessageerror=()=>stop('LOD worker message error');
  }catch(e){stop('LOD worker unavailable');return Promise.reject(e);}
 }
 return new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>stop('LOD worker timeout'),8000);pending.set(id,{resolve,reject,timer});
  try{worker.postMessage({id,positions,indices,attributes,weights},[positions.buffer,indices.buffer,...(attributes?[attributes.buffer]:[])]);}catch(e){stop('LOD worker send error');}
 });
}
function packed(attr){const out=new Float32Array(attr.count*attr.itemSize);for(let i=0;i<attr.count;i++)for(let k=0;k<attr.itemSize;k++)out[i*attr.itemSize+k]=attr.getComponent(i,k);return out;}
function compact(THREE,source,indices){
 const map=new Map(),vertices=[],out=new Uint32Array(indices.length);
 for(let i=0;i<indices.length;i++){const old=indices[i];let next=map.get(old);if(next===undefined){next=vertices.length;map.set(old,next);vertices.push(old);}out[i]=next;}
 const g=new THREE.BufferGeometry();
 for(const [name,attr] of Object.entries(source.attributes)){
  const a=new Float32Array(vertices.length*attr.itemSize);for(let i=0;i<vertices.length;i++)for(let k=0;k<attr.itemSize;k++)a[i*attr.itemSize+k]=attr.getComponent(vertices[i],k);
  g.setAttribute(name,new THREE.BufferAttribute(a,attr.itemSize));
 }
 g.setIndex(new THREE.BufferAttribute(vertices.length<=65535?new Uint16Array(out):out,1));
 // Use full-detail bounds to avoid culling or changing the ground pivot when simplifying.
 if(!source.boundingBox)source.computeBoundingBox();if(!source.boundingSphere)source.computeBoundingSphere();
 g.boundingBox=source.boundingBox.clone();g.boundingSphere=source.boundingSphere.clone();return g;
}
export async function makeLevels(THREE,geometry){
 const pos=geometry.attributes.position,full=[geometry,geometry,geometry,geometry];
 // Existing Runway props have indexed static triangle meshes; leave unusual meshes intact.
 if(!pos||pos.itemSize!==3||!geometry.index||geometry.index.count<90||geometry.groups.length>1||Object.keys(geometry.morphAttributes).length||geometry.drawRange.start!==0||geometry.drawRange.count<geometry.index.count)return full;
 const indices=new Uint32Array(geometry.index.array),positions=packed(pos);
 if(!countIndices(indices,pos.count))return full;
 const attrs=[],weights=[];
 if(geometry.attributes.uv){attrs.push(geometry.attributes.uv);weights.push(.5,.5);}
 if(geometry.attributes.normal){attrs.push(geometry.attributes.normal);weights.push(.25,.25,.25);}
 const attributes=weights.length?new Float32Array(pos.count*weights.length):null;
 if(attributes)for(let i=0;i<pos.count;i++){let offset=i*weights.length;for(const attr of attrs)for(let k=0;k<attr.itemSize;k++)attributes[offset++]=attr.getComponent(i,k);}
 try{
  const result=await request(positions,indices,attributes,weights),levels=[geometry];
  for(const idx of result){const prev=levels.at(-1),count=prev.index.count;
   levels.push(countIndices(idx,pos.count)&&idx.length<count?compact(THREE,geometry,idx):prev);
  }
  return levels.length===4?levels:full;
 }catch(e){console.warn('WorldForge LOD fallback:',e);return full;}
}
