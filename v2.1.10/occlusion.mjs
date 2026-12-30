// Conservative screen-space software occlusion. No GPU readback or changes to world state.
// A cell is marked only if its entire rectangle is covered by one opaque primitive.
// Depth is an upper bound for the whole primitive; a target uses its nearest possible depth.
export const BLOCKERS=new Set(['house','rock','block']);
export const TARGETS=new Set(['tree','pine','bush','flower','mushroom','barrel','fence','lantern','stall','ruin']);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
export function corners(lo,hi){const out=[];for(const x of [lo[0],hi[0]])for(const y of [lo[1],hi[1]])for(const z of [lo[2],hi[2]])out.push([x,y,z]);return out;}
export function project(p,cam){
 const d=p.map((v,i)=>v-cam.eye[i]),z=dot(d,cam.F);
 if(!Number.isFinite(z)||z<=.10||z>cam.far)return null;
 const x=dot(d,cam.R)*cam.focal/(z*cam.aspect),y=dot(d,cam.U)*cam.focal/z;
 return Number.isFinite(x)&&Number.isFinite(y)?{x,y,z}:null;
}
export function hull(points){
 const p=points.slice().sort((a,b)=>a.x-b.x||a.y-b.y),lo=[],hi=[];
 for(const a of p){while(lo.length>=2&&cross(lo.at(-2),lo.at(-1),a)<=1e-10)lo.pop();lo.push(a);}
 for(const a of p.slice().reverse()){while(hi.length>=2&&cross(hi.at(-2),hi.at(-1),a)<=1e-10)hi.pop();hi.push(a);}
 lo.pop();hi.pop();return lo.concat(hi);
}
export function createMask(width=48,height=32){const depth=new Float32Array(width*height);depth.fill(Infinity);return {width,height,depth};}
function limits(p,w,h){
 const xs=p.map(a=>(a.x+1)*w/2),ys=p.map(a=>(a.y+1)*h/2);
 return [Math.max(0,Math.floor(Math.min(...xs))),Math.min(w-1,Math.floor(Math.max(...xs))),Math.max(0,Math.floor(Math.min(...ys))),Math.min(h-1,Math.floor(Math.max(...ys)))];
}
export function raster(mask,polygon,far){
 if(polygon.length<3||!Number.isFinite(far))return 0;
 const {width:w,height:h,depth}=mask,[x0,x1,y0,y1]=limits(polygon,w,h);let marked=0;
 // For each edge, the rectangle corner minimizing its signed cross product suffices.
 const edges=polygon.map((a,i)=>{const b=polygon[(i+1)%polygon.length],dx=b.x-a.x,dy=b.y-a.y;return {a,dx,dy};});
 for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
  const k=j*w+i;if(depth[k]<=far+.02)continue;
  const left=i*2/w-1,bottom=j*2/h-1;
  if(edges.every(({a,dx,dy})=>dx*(bottom+(dx<0?2/h:0)-a.y)-dy*(left+(dy>0?2/w:0)-a.x)>1e-7)){depth[k]=far+.02;marked++;}
 }return marked;
}
export function addTriangle(mask,cam,points,doubleSided=false){
 const p=points.map(v=>project(v,cam));if(p.some(v=>!v))return 0;
 const area=cross(...p);if(Math.abs(area)<1e-8||(!doubleSided&&area<=0))return 0;
 if(area<0)p.reverse();return raster(mask,p,Math.max(...p.map(v=>v.z)));
}
export function addBox(mask,cam,lo,hi){
 // Only for proven solid interior or below the heightfield (camera safety checked by caller).
 if(cam.eye.every((v,i)=>v>=lo[i]&&v<=hi[i]))return 0;
 const p=corners(lo,hi).map(v=>project(v,cam));if(p.some(v=>!v))return 0;
 return raster(mask,hull(p),Math.max(...p.map(v=>v.z)));
}
export function hiddenBox(mask,cam,lo,hi,margin=.12){
 const p=corners(lo,hi).map(v=>project(v,cam));if(p.some(v=>!v))return false;
 const nearest=Math.min(...p.map(v=>v.z));if(nearest<1.6)return false;
 const {width:w,height:h,depth}=mask,[x0,x1,y0,y1]=limits(p,w,h);
 if(x0>x1||y0>y1)return false;
 for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++)if(!(depth[j*w+i]+margin<nearest))return false;
 return true;
}
export function renderGroups(count,ranges,faded,culled){
 const out=[];let cursor=0;
 const add=(start,n,material)=>{if(n<=0)return;const last=out.at(-1);if(last&&last.material===material&&last.start+last.count===start)last.count+=n;else out.push({start,count:n,material});};
 for(const r of ranges){if(!r.count||!faded.has(r.id)&&!culled.has(r.id))continue;add(cursor,r.start-cursor,0);if(!culled.has(r.id))add(r.start,r.count,1);cursor=r.start+r.count;}
 add(cursor,count-cursor,0);return out;
}
// Top-area triangles only, selected once for each immutable mesh. A subset can only miss occlusion.
export function largestTriangles(count,read,max=48){
 const a=[];for(let i=0;i<count;i++){const p=read(i);if(!p||p.some(v=>v.some(x=>!Number.isFinite(x))))continue;const u=p[1].map((x,k)=>x-p[0][k]),v=p[2].map((x,k)=>x-p[0][k]),area=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);if(area>1e-7)a.push({p,area});}
 a.sort((a,b)=>b.area-a.area);return a.slice(0,max).map(a=>a.p);
}
// Conservative sub-heightfield boxes, spanning 8x8 cells (2 world units).
export function terrainBoxes(tile,span=8){
 const p=tile.positions,uv=tile.uvs;let w=1;while(w<uv.length/2&&uv[w*2+1]===uv[1])w++;
 const h=p.length/3/w,out=[];if(!Number.isInteger(h))return out;
 for(let z=0;z<h-1;z+=span)for(let x=0;x<w-1;x+=span){
  const x1=Math.min(w-1,x+span),z1=Math.min(h-1,z+span);let y=Infinity;
  for(let j=z;j<=z1;j++)for(let i=x;i<=x1;i++)y=Math.min(y,p[(j*w+i)*3+1]);
  if(y<=-.45)continue;const a=(z*w+x)*3,b=(z1*w+x1)*3;
  out.push({lo:[p[a],-.5,p[a+2]],hi:[p[b],y-.02,p[b+2]]});
 }return out;
}
