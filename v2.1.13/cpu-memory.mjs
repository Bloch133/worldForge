// CPU and memory utilities. Rendering visibility never controls gameplay.
export function makeSpatialIndex(items,dims,cell=2){
 const buckets=new Map(),kinds=new Map(),order=new Map(),byId=new Map(),key=(x,z)=>Math.floor(x/cell)+':'+Math.floor(z/cell);
 for(const [i,o] of items.entries()){
  order.set(o,i);byId.set(o.id,o);if(!kinds.has(o.obj))kinds.set(o.obj,[]);kinds.get(o.obj).push(o);
  const d=dims[o.obj],a=o.rotation*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
  const rx=o.scale*(c*d[0]+s*d[1]),rz=o.scale*(s*d[0]+c*d[1]);
  for(let z=Math.floor((o.z-rz-1e-8)/cell);z<=Math.floor((o.z+rz+1e-8)/cell);z++)for(let x=Math.floor((o.x-rx-1e-8)/cell);x<=Math.floor((o.x+rx+1e-8)/cell);x++){
   const k=x+':'+z;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(o);
  }
 }
 const empty=[];let queries=0,candidates=0;
 function near(x,z,pad=0){
  queries++;const r=Math.max(0,pad)*Math.SQRT2+1e-8;
  const x0=Math.floor((x-r)/cell),x1=Math.floor((x+r)/cell),z0=Math.floor((z-r)/cell),z1=Math.floor((z+r)/cell);
  if(x0===x1&&z0===z1){const a=buckets.get(key(x,z))||empty;candidates+=a.length;return a;}
  const seen=new Set();for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++)for(const o of buckets.get(i+':'+j)||empty)seen.add(o);
  const a=[...seen].sort((a,b)=>order.get(a)-order.get(b));candidates+=a.length;return a;
 }
 return {near,byId,kind:k=>kinds.get(k)||empty,stats:()=>({queries,candidates,buckets:buckets.size,objects:items.length})};
}
export function geometryBytes(parts){
 const buffers=new Set();let bytes=0;
 for(const p of parts)for(const g of p.levels||[p.geometry])for(const a of [g.index,...Object.values(g.attributes||{})]){
  const array=a?.isInterleavedBufferAttribute?a.data.array:a?.array,b=array?.buffer;if(b&&!buffers.has(b)){buffers.add(b);bytes+=b.byteLength;}
 }return bytes;
}
export function budgetBytes(profile){return (profile.low?24:profile.safe?48:128)*1048576;}
export function evictionPlan(entries,protectedKinds,now,total,budget,residence=12000){
 const out=[];let projected=total;
 const candidates=entries.filter(e=>!protectedKinds.has(e.kind)).sort((a,b)=>a.last-b.last);
 for(const e of candidates){if(now-e.last>=residence||projected>budget){out.push(e.kind);projected-=e.bytes;}}
 return out;
}
export function idleGuard(o,e,player,range){
 if(!e||e.hp<=0||e.state!=='idle'||e.config?.behavior!=='guard')return false;
 return Math.hypot(e.x-o.x,e.z-o.z)<=.15&&Math.hypot(e.x-player.x,e.z-player.z)>Math.max(e.config.detect,range)+.5;
}
