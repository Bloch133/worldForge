import {MeshoptSimplifier as M} from '../v2.1.13/vendor/meshopt-simplifier.mjs';
// No GPU work here; keep original attributes and use topology-aware index simplification.
self.onmessage=async({data})=>{
 const {id,positions,indices,attributes,weights}=data;
 try{
  if(!M.supported)throw Error('WebAssembly not supported');await M.ready;
  M.useExperimentalFeatures=true;
  const levels=[];let previous=indices;
  for(const [ratio,error] of [[.45,.035],[.16,.10],[.05,.20]]){
   const target=Math.max(3,Math.floor(indices.length/3*ratio)*3);
   let result;
   if(attributes&&weights.length){
    result=M.simplifyWithAttributes(indices,positions,3,attributes,weights.length,weights,null,target,error,[]);
   }else result=M.simplify(indices,positions,3,target,error,[]);
   const [out,deviation]=result;
   if(out.length>=3&&out.length%3===0&&out.length<=previous.length&&Number.isFinite(deviation)&&out.every(i=>i<positions.length/3)){previous=out;}
   levels.push(new Uint32Array(previous));
  }
  self.postMessage({id,levels},levels.map(x=>x.buffer));
 }catch(e){self.postMessage({id,error:String(e?.message||e)});}
};
