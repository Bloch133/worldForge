// WorldForge 3.4.3: world-specific terrain geometry, unchanged 0.25 unit height spacing.
export const SIZES=[23,34.5,46];
export function sizeOf(w){const s=w?.terrain?.size??23;if(!SIZES.includes(s))throw Error('Ugyldig verdensstørrelse.');return s;}
function createGeometry(size){
// WorldForge 1.6.0 — pure heightfield and migration routines.
// 23 world units, 93 samples at 0.25 units. Heights are signed integer centimetres.
// The index diagonal is shared by the rendered mesh and collision sampler.
const SIZE=size,RES=Math.round(size*4)+1,MIN=-size/2,MAX=size/2,STEP=.25,WATER=-.55;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const coord=(v)=>clamp(v,-11,11)+11;
const cellAt=(cells,x,z)=>cells[z*23+x];
const idx=(x,z)=>z*RES+x;
const heightsOf=w=>w.terrain.heights;
const inBounds=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&x>=MIN&&x<=MAX&&z>=MIN&&z<=MAX;
// Compact normalized six-material blend map, independent of terrain vertices.
const PAINT_RES=Math.round(size/23*128)+1,PAINT_KINDS=['grass','dirt','sand','stone','snow','mud'];
const pi=(i,j)=>j*PAINT_RES+i;
function unpackWeights(v){return PAINT_KINDS.map((_,k)=>(v>>>(k*5))&31);}
function packWeights(v){
 const total=v.reduce((a,b)=>a+Math.max(0,b),0);
 if(!total)return 31;
 const a=v.map(x=>Math.max(0,x)*31/total),q=a.map(Math.floor),order=a.map((x,i)=>[x-q[i],i]).sort((a,b)=>b[0]-a[0]);
 for(let k=0,n=31-q.reduce((s,v)=>s+v,0);k<n;k++)q[order[k][1]]++;
 return q.reduce((s,v,k)=>s+(v<<(k*5)),0)>>>0;
}
function validPacked(v){return Number.isInteger(v)&&v>=0&&v<1073741824&&unpackWeights(v).reduce((a,b)=>a+b,0)===31;}
function seedPaint(w){
 const out=[];for(let j=0;j<PAINT_RES;j++)for(let i=0;i<PAINT_RES;i++){
 const x=MIN+i*SIZE/(PAINT_RES-1),z=MIN+j*SIZE/(PAINT_RES-1);
 out.push(packWeights(PAINT_KINDS.map(k=>sampleCells(w.cells,x,z,c=>(c.ground==='water'?'sand':c.ground)===k?1:0))));
 }return out;
}
function paintWeights(w,x,z){
 const u=clamp((x-MIN)/SIZE,0,1)*(PAINT_RES-1),v=clamp((z-MIN)/SIZE,0,1)*(PAINT_RES-1),i=Math.min(PAINT_RES-2,Math.floor(u)),j=Math.min(PAINT_RES-2,Math.floor(v)),s=u-i,t=v-j;
 const p=w.terrain.paint,a=unpackWeights(p[pi(i,j)]),b=unpackWeights(p[pi(i+1,j)]),c=unpackWeights(p[pi(i+1,j+1)]),d=unpackWeights(p[pi(i,j+1)]);
 return a.map((v,k)=>mix(mix(v,b[k],s),mix(d[k],c[k],s),t)/31);
}
function dominantMaterial(w,x,z){const a=paintWeights(w,x,z);return PAINT_KINDS[a.indexOf(Math.max(...a))];}
function falloff(d,soft=.75){if(d>=1)return 0;const inner=1-clamp(soft,.05,1);return d<=inner?1:smooth(clamp((1-d)/(1-inner),0,1));}
function paint(w,x,z,radius,kind,amount=.3,soft=.75){
 const target=PAINT_KINDS.indexOf(kind);if(target<0||!inBounds(x,z)||radius<=0||amount<=0)return false;
 const step=SIZE/(PAINT_RES-1),p=w.terrain.paint;let changed=false;
 for(let j=Math.max(0,Math.floor((z-radius-MIN)/step));j<=Math.min(PAINT_RES-1,Math.ceil((z+radius-MIN)/step));j++)for(let i=Math.max(0,Math.floor((x-radius-MIN)/step));i<=Math.min(PAINT_RES-1,Math.ceil((x+radius-MIN)/step));i++){
 const a=clamp(amount*falloff(Math.hypot(MIN+i*step-x,MIN+j*step-z)/radius,soft),0,1);if(a<.012)continue;
 const k=pi(i,j),v=unpackWeights(p[k]);if(v[target]===31)continue;
 let next=packWeights(v.map((n,l)=>n*(1-a)+(l===target?31*a:0)));
 if(next===p[k]&&a>=.035){let donor=-1;for(let l=0;l<6;l++)if(l!==target&&v[l]>0&&(donor<0||v[l]>v[donor]))donor=l;if(donor>=0){v[donor]--;v[target]++;next=packWeights(v);}}
 if(next!==p[k]){p[k]=next;changed=true;}
 }return changed;
}
function paintBuffers(w){
 const p=w.terrain.paint,a=new Uint8Array(p.length*4),b=new Uint8Array(a.length);
 for(let i=0;i<p.length;i++){const v=unpackWeights(p[i]),j=i*4;for(let k=0;k<4;k++)a[j+k]=Math.round(v[k]*255/31);b[j]=Math.round(v[4]*255/31);b[j+1]=Math.round(v[5]*255/31);}
 return {a,b,res:PAINT_RES,size:SIZE};
}
function strokePoints(from,to,radius){
 if(!from)return [{x:to.x,z:to.z}];
 const d=Math.hypot(to.x-from.x,to.z-from.z),spacing=Math.max(.06,radius*.24);if(d<spacing)return [];
 const count=Math.min(128,Math.ceil(d/spacing));return Array.from({length:count},(_,i)=>{const u=(i+1)/count;return {x:mix(from.x,to.x,u),z:mix(from.z,to.z,u)};});
}

function validateTerrain(t){
  if(!t||t.resolution!==RES||!Array.isArray(t.heights)||t.heights.length!==RES*RES||!t.heights.every(v=>Number.isInteger(v)&&v>=-250&&v<=600))throw Error('Ugyldige terrænhøjder.');
  const result={resolution:RES,heights:t.heights.slice()};if(t.paint!==undefined){if(!Array.isArray(t.paint)||t.paint.length!==PAINT_RES*PAINT_RES||!t.paint.every(validPacked))throw Error('Ugyldigt materialekort.');result.paint=t.paint.slice();}return result;
}
function sampleCells(cells,x,z,fn){
  const u=coord(x),v=coord(z),a=Math.floor(u),b=Math.floor(v),c=Math.min(22,a+1),d=Math.min(22,b+1),s=smooth(u-a),t=smooth(v-b);
  return mix(mix(fn(cellAt(cells,a,b)),fn(cellAt(cells,c,b)),s),mix(fn(cellAt(cells,a,d)),fn(cellAt(cells,c,d)),s),t);
}
function migrate(w){
  if(w.schema===2){const terrain=validateTerrain(w.terrain);if(!terrain.paint)terrain.paint=SIZE===23?seedPaint(w):Array(PAINT_RES*PAINT_RES).fill(31);return {...w,terrain};}
  if(w.schema!==1||!Array.isArray(w.cells)||w.cells.length!==529)throw Error('Ugyldig tidligere verden.');
  const heights=[];
  for(let j=0;j<RES;j++)for(let i=0;i<RES;i++){
    const x=MIN+i*STEP,z=MIN+j*STEP;
    let h=sampleCells(w.cells,x,z,c=>c.ground==='water'?-1.35:c.h*.45);
    // Taper only the outer half-unit; preserve legacy object anchors and cell centres.
    const edge=Math.min(MAX-Math.abs(x),MAX-Math.abs(z));
    if(edge<.5)h=mix(-1.35,h,smooth(clamp(edge/.5,0,1)));
    heights.push(Math.round(h*100));
  }
  return {...w,schema:2,terrain:{resolution:RES,heights,paint:seedPaint(w)}};
}
function heightAt(w,x,z){
  if(!inBounds(x,z))return -2.5;
  const u=clamp((x-MIN)/STEP,0,RES-1),v=clamp((z-MIN)/STEP,0,RES-1);
  const i=Math.min(RES-2,Math.floor(u)),j=Math.min(RES-2,Math.floor(v)),s=u-i,t=v-j;
  const h=heightsOf(w),a=h[idx(i,j)]/100,b=h[idx(i+1,j)]/100,c=h[idx(i+1,j+1)]/100,d=h[idx(i,j+1)]/100;
  // Same diagonal (a,c) as the mesh: exact planar interpolation on each triangle.
  return s>=t?a+(b-a)*s+(c-b)*t:a+(d-a)*t+(c-d)*s;
}
const palette={grass:[.43,.68,.25],dirt:[.73,.51,.31],sand:[.88,.75,.49],stone:[.58,.63,.69],snow:[.86,.92,.96],water:[.62,.55,.37],mud:[.40,.28,.19]};
function colorAt(w,x,z){
  const h=heightAt(w,x,z);
  const weights=paintWeights(w,x,z),c=[0,1,2].map(k=>weights.reduce((sum,v,i)=>sum+v*palette[PAINT_KINDS[i]][k],0));
  // A soft sandy shoreline and subtle organic variation, not another geometry layer.
  const shore=1-smooth(clamp(Math.abs(h-WATER-.04)/.28,0,1));
  const n=1+.035*Math.sin(x*2.7+Math.sin(z*1.9))+.025*Math.cos(z*4.3+x*.7);
  return c.map((v,k)=>clamp(mix(v,palette.sand[k],shore*.72)*n,0,1));
}
function makeMesh(w,withColors=true){
  const positions=new Float32Array(RES*RES*3),colors=new Float32Array(positions.length),uvs=new Float32Array(RES*RES*2),indices=new Uint16Array((RES-1)*(RES-1)*6);
  for(let j=0;j<RES;j++)for(let i=0;i<RES;i++){
    const k=idx(i,j),x=MIN+i*STEP,z=MIN+j*STEP;
    positions.set([x,heightsOf(w)[k]/100,z],k*3);
    if(withColors)colors.set(colorAt(w,x,z),k*3);uvs.set([x,z],k*2);
  }
  let n=0;
  for(let j=0;j<RES-1;j++)for(let i=0;i<RES-1;i++){
    const a=idx(i,j),b=a+1,d=a+RES,c=d+1;
    indices.set([a,d,c,a,c,b],n);n+=6;
  }
  return {positions,colors,uvs,indices};
}
function sculpt(w,x,z,radius,tool,amount=.42,softness=.75,flattenHeight=null){
  if(!inBounds(x,z)||!Number.isFinite(radius)||radius<=0||amount<=0)return false;
  const h=heightsOf(w),old=h.slice(),target=Number.isFinite(flattenHeight)?flattenHeight:heightAt(w,x,z),force=clamp(amount/.42,0,1);let changed=false;
  const i0=Math.max(0,Math.floor((x-radius-MIN)/STEP)),i1=Math.min(RES-1,Math.ceil((x+radius-MIN)/STEP));
  const j0=Math.max(0,Math.floor((z-radius-MIN)/STEP)),j1=Math.min(RES-1,Math.ceil((z+radius-MIN)/STEP));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const px=MIN+i*STEP,pz=MIN+j*STEP,d=Math.hypot(px-x,pz-z)/radius;
    if(d>=1)continue;
    const k=idx(i,j),v=old[k]/100,weight=falloff(d,softness);let next=v;
    if(tool==='raise')next=v+amount*weight;
    else if(tool==='lower')next=v-amount*weight;
    else if(tool==='flatten')next=mix(v,target,weight*.8*force);
    else if(tool==='smooth'){
      let total=0,count=0;
      for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
        if(i+dx<0||i+dx>=RES||j+dz<0||j+dz>=RES)continue;
        total+=old[idx(i+dx,j+dz)]/100;count++;
      }
      next=mix(v,total/count,weight*.7*force);
    }else if(tool==='water')next=mix(v,Math.min(v,-1.35),weight*.8*force);
    else if(tool==='land'&&v<WATER+.12)next=mix(v,.12,weight*.85*force);
    if(Math.hypot(px-w.spawn.x,pz-w.spawn.z)<.55)next=Math.max(next,WATER+.12);
    const q=Math.round(clamp(next,-2.5,6)*100);
    if(q!==h[k]){h[k]=q;changed=true;}
  }
  return changed;
}
// First visible intersection with heightfield or water. Fine steps + bisection.
function rayHit(w,eye,ray){
  if(ray[1]>=-1e-8)return null;
  let previous=null;
  for(let d=0;d<=Math.max(120,SIZE*5);d+=.12){
    const x=eye[0]+ray[0]*d,z=eye[2]+ray[2]*d;
    if(!inBounds(x,z)){previous=null;continue;}
    const y=eye[1]+ray[1]*d,top=Math.max(WATER,heightAt(w,x,z)),gap=y-top;
    if(gap<=0){
      let lo=previous===null?Math.max(0,d-.12):previous,hi=d;
      for(let i=0;i<13;i++){
        const m=(lo+hi)/2,px=eye[0]+ray[0]*m,pz=eye[2]+ray[2]*m;
        if(!inBounds(px,pz)||eye[1]+ray[1]*m>Math.max(WATER,heightAt(w,px,pz)))lo=m;else hi=m;
      }
      const px=clamp(eye[0]+ray[0]*hi,MIN,MAX),pz=clamp(eye[2]+ray[2]*hi,MIN,MAX);
      return {x:px,z:pz,y:Math.max(WATER,heightAt(w,px,pz))};
    }
    previous=d;
  }
  return null;
}

function addDemoRelief(w){
  // Fresh demo only: add broad gentle undulations to the original authored layout.
  // Imported/saved worlds are not altered by this optional art pass.
  const h=heightsOf(w);
  for(let j=0;j<RES;j++)for(let i=0;i<RES;i++){
    const k=idx(i,j),x=MIN+i*STEP,z=MIN+j*STEP,v=h[k]/100;
    if(v<-.18)continue;
    const coast=smooth(clamp((v+.18)/.45,0,1));
    const wave=.16*(1+Math.sin(x*.48+Math.cos(z*.32)))+.12*(1+Math.cos(z*.49-x*.21));
    const path=sampleCells(w.cells,x,z,c=>c.ground==='dirt'||c.ground==='stone'?.15:1);
    const spawnFade=smooth(clamp(Math.hypot(x-w.spawn.x,z-w.spawn.z)/1.2,0,1));
    h[k]=Math.round((v+coast*wave*path*spawnFade)*100);
  }
  return w;
}

return {SIZE,RES,MIN,MAX,STEP,WATER,PAINT_RES,PAINT_KINDS,inBounds,unpackWeights,packWeights,paintWeights,dominantMaterial,falloff,paint,paintBuffers,strokePoints,validateTerrain,migrate,heightAt,colorAt,makeMesh,sculpt,rayHit,addDemoRelief};
}
const geometries=new Map(SIZES.map(s=>[s,createGeometry(s)]));let active=geometries.get(23);
export function geometry(w){return geometries.get(sizeOf(w));}
export const terrain={
 get SIZE(){return active.SIZE;},get RES(){return active.RES;},get MIN(){return active.MIN;},get MAX(){return active.MAX;},get STEP(){return active.STEP;},get PAINT_RES(){return active.PAINT_RES;},WATER:-.55,PAINT_KINDS:active.PAINT_KINDS,SIZES,sizeOf,geometry,
 setActive(w){active=geometry(w);},
 inBounds:(x,z)=>active.inBounds(x,z),boundsFor:(w,x,z)=>geometry(w).inBounds(x,z),
 unpackWeights:active.unpackWeights,packWeights:active.packWeights,falloff:active.falloff,strokePoints:active.strokePoints,
 validateTerrain(t){const s=sizeOf({terrain:t});return {...geometries.get(s).validateTerrain(t),size:s};},
 migrate(w){const g=geometry(w),next=g.migrate(w);return {...next,terrain:{...next.terrain,size:g.SIZE}};},
 paintWeights:(w,...args)=>geometry(w).paintWeights(w,...args),
 dominantMaterial:(w,...args)=>geometry(w).dominantMaterial(w,...args),
 paint:(w,...args)=>geometry(w).paint(w,...args),
 paintBuffers:(w,...args)=>geometry(w).paintBuffers(w,...args),
 heightAt:(w,...args)=>geometry(w).heightAt(w,...args),
 colorAt:(w,...args)=>geometry(w).colorAt(w,...args),
 makeMesh:(w,...args)=>geometry(w).makeMesh(w,...args),
 sculpt:(w,...args)=>geometry(w).sculpt(w,...args),
 rayHit:(w,...args)=>geometry(w).rayHit(w,...args),
 addDemoRelief:(w,...args)=>geometry(w).addDemoRelief(w,...args)
};
export function expand(w,target,fill='land'){
 const old=geometry(w),next=geometries.get(target);if(!next||target<=old.SIZE||!['land','water'].includes(fill))throw Error('Vælg en større verdensstørrelse.');
 const h=Array(next.RES*next.RES),p=Array(next.PAINT_RES*next.PAINT_RES),dh=(next.RES-old.RES)/2,dp=(next.PAINT_RES-old.PAINT_RES)/2;
 const clamp=(n,max)=>Math.max(0,Math.min(max,n)),smooth=t=>t*t*(3-2*t);
 // Old samples copy verbatim; new ring blends smoothly from the preserved edge.
 for(let z=0;z<next.RES;z++)for(let x=0;x<next.RES;x++){
  const i=x-dh,j=z-dh,dist=Math.max(0,-i,-j,i-old.RES+1,j-old.RES+1),v=w.terrain.heights[clamp(j,old.RES-1)*old.RES+clamp(i,old.RES-1)],f=smooth(Math.min(1,dist*old.STEP/1.5));
  h[z*next.RES+x]=dist===0?v:Math.round(v+( (fill==='water'?-135:12)-v)*f);
 }
 const fillPaint=fill==='water'?31<<(2*5):31;
 for(let z=0;z<next.PAINT_RES;z++)for(let x=0;x<next.PAINT_RES;x++){
  const i=x-dp,j=z-dp,dist=Math.max(0,-i,-j,i-old.PAINT_RES+1,j-old.PAINT_RES+1),v=w.terrain.paint[clamp(j,old.PAINT_RES-1)*old.PAINT_RES+clamp(i,old.PAINT_RES-1)];
  if(!dist){p[z*next.PAINT_RES+x]=v;continue;}
  const f=smooth(Math.min(1,dist*old.SIZE/(old.PAINT_RES-1)/1.5)),a=old.unpackWeights(v),b=old.unpackWeights(fillPaint);p[z*next.PAINT_RES+x]=old.packWeights(a.map((n,k)=>n*(1-f)+b[k]*f));
 }
 return {...w,terrain:{size:target,resolution:next.RES,heights:h,paint:p}};
}
export function historyLimit(w){return sizeOf(w)===46?10:sizeOf(w)===34.5?16:24;}
