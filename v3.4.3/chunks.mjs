// Spatial render chunks. Height samples and collision remain authoritative in terrain.mjs.
export const CELL_SPAN=24,WORLD_SPAN=6;
export function chunkKey(x,z,span=WORLD_SPAN,origin=-11.5){return Math.floor((x-origin)/span)+':'+Math.floor((z-origin)/span);}
export function groupByChunk(items,span=WORLD_SPAN,origin=-11.5){
 const result=new Map();for(const o of items){const k=chunkKey(o.x,o.z,span,origin);if(!result.has(k))result.set(k,[]);result.get(k).push(o);}return result;
}
export function sameArray(a,b){if(!a||!b||a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;}
export function terrainTiles(res,span=CELL_SPAN){
 const out=[];for(let z=0;z<res-1;z+=span)for(let x=0;x<res-1;x+=span)out.push({key:x+':'+z,x,z,x1:Math.min(res-1,x+span),z1:Math.min(res-1,z+span)});return out;
}
// One-sample halo includes neighboring faces, so boundary normals stay identical.
export function tileSamples(h,res,t){const a=[];for(let z=Math.max(0,t.z-1);z<=Math.min(res-1,t.z1+1);z++)for(let x=Math.max(0,t.x-1);x<=Math.min(res-1,t.x1+1);x++)a.push(h[z*res+x]);return a;}
export function terrainNormal(h,res,step,x,z){
 let nx=0,ny=0,nz=0;
 const point=(i,j)=>[i*step,h[j*res+i]/100,j*step];
 for(let j=Math.max(0,z-1);j<=Math.min(res-2,z);j++)for(let i=Math.max(0,x-1);i<=Math.min(res-2,x);i++){
  const a=[i,j],b=[i+1,j],c=[i+1,j+1],d=[i,j+1];
  for(const tri of [[a,d,c],[a,c,b]]){
   if(!tri.some(p=>p[0]===x&&p[1]===z))continue;
   const [p,q,r]=tri.map(v=>point(...v)),u=q.map((v,k)=>v-p[k]),v=r.map((v,k)=>v-p[k]);
   nx+=u[1]*v[2]-u[2]*v[1];ny+=u[2]*v[0]-u[0]*v[2];nz+=u[0]*v[1]-u[1]*v[0];
  }
 }
 const len=Math.hypot(nx,ny,nz)||1;return [nx/len,ny/len,nz/len];
}
export function buildTerrainTile(h,res,step,min,t){
 const w=t.x1-t.x+1,d=t.z1-t.z+1,p=new Float32Array(w*d*3),n=new Float32Array(p.length),uv=new Float32Array(w*d*2),idx=new Uint16Array((w-1)*(d-1)*6);
 for(let z=t.z;z<=t.z1;z++)for(let x=t.x;x<=t.x1;x++){const k=(z-t.z)*w+x-t.x,px=min+x*step,pz=min+z*step;p.set([px,h[z*res+x]/100,pz],k*3);uv.set([px,pz],k*2);n.set(terrainNormal(h,res,step,x,z),k*3);}
 let k=0;for(let z=0;z<d-1;z++)for(let x=0;x<w-1;x++){const a=z*w+x,b=a+1,c=a+w+1,d=a+w;idx.set([a,d,c,a,c,b],k);k+=6;}
 return {key:t.key,positions:p,normals:n,uvs:uv,indices:idx};
}
export function updateTerrainTiles(h,res,step,min,previous=new Map(),span=CELL_SPAN){
 const next=new Map();let changed=0;for(const t of terrainTiles(res,span)){const samples=tileSamples(h,res,t),old=previous.get(t.key);if(old&&old.step===step&&old.min===min&&sameArray(old.samples,samples))next.set(t.key,old);else{next.set(t.key,{samples,step,min,data:buildTerrainTile(h,res,step,min,t)});changed++;}}
 return {next,changed,tiles:[...next.values()].map(v=>v.data)};
}
// Triangle batches for distant decoration. Never split a triangle or alter its vertices.
export function splitTriangles(vertices,normals,span=12){
 const map=new Map();for(let i=0;i<vertices.length;i+=18){const key='background:'+chunkKey((vertices[i]+vertices[i+6]+vertices[i+12])/3,(vertices[i+2]+vertices[i+8]+vertices[i+14])/3,span,0);if(!map.has(key))map.set(key,{key,v:[],n:[]});const o=map.get(key);for(let j=0;j<18;j++)o.v.push(vertices[i+j]);for(let j=0;j<9;j++)o.n.push(normals[i/2+j]);}
 return [...map.values()].map(o=>({key:o.key,data:new Float32Array(o.v),normals:new Float32Array(o.n),ranges:[]}));
}
