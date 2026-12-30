// WorldForge 1.6.0 — pure heightfield and migration routines.
// 23 world units, 93 samples at 0.25 units. Heights are signed integer centimetres.
// The index diagonal is shared by the rendered mesh and collision sampler.
export const SIZE=23,RES=93,MIN=-11.5,MAX=11.5,STEP=.25,WATER=-.55;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const coord=(v)=>clamp(v,-11,11)+11;
const cellAt=(cells,x,z)=>cells[z*23+x];
const idx=(x,z)=>z*RES+x;
const heightsOf=w=>w.terrain.heights;
export const inBounds=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&x>=MIN&&x<=MAX&&z>=MIN&&z<=MAX;
// Compact normalized six-material blend map, independent of terrain vertices.
export const PAINT_RES=129,PAINT_KINDS=['grass','dirt','sand','stone','snow','mud'];
const pi=(i,j)=>j*PAINT_RES+i;
export function unpackWeights(v){return PAINT_KINDS.map((_,k)=>(v>>>(k*5))&31);}
export function packWeights(v){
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
export function paintWeights(w,x,z){
 const u=clamp((x-MIN)/SIZE,0,1)*(PAINT_RES-1),v=clamp((z-MIN)/SIZE,0,1)*(PAINT_RES-1),i=Math.min(PAINT_RES-2,Math.floor(u)),j=Math.min(PAINT_RES-2,Math.floor(v)),s=u-i,t=v-j;
 const p=w.terrain.paint,a=unpackWeights(p[pi(i,j)]),b=unpackWeights(p[pi(i+1,j)]),c=unpackWeights(p[pi(i+1,j+1)]),d=unpackWeights(p[pi(i,j+1)]);
 return a.map((v,k)=>mix(mix(v,b[k],s),mix(d[k],c[k],s),t)/31);
}
export function dominantMaterial(w,x,z){const a=paintWeights(w,x,z);return PAINT_KINDS[a.indexOf(Math.max(...a))];}
export function falloff(d,soft=.75){if(d>=1)return 0;const inner=1-clamp(soft,.05,1);return d<=inner?1:smooth(clamp((1-d)/(1-inner),0,1));}
export function paint(w,x,z,radius,kind,amount=.3,soft=.75){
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
export function paintBuffers(w){
 const p=w.terrain.paint,a=new Uint8Array(p.length*4),b=new Uint8Array(a.length);
 for(let i=0;i<p.length;i++){const v=unpackWeights(p[i]),j=i*4;for(let k=0;k<4;k++)a[j+k]=Math.round(v[k]*255/31);b[j]=Math.round(v[4]*255/31);b[j+1]=Math.round(v[5]*255/31);}
 return {a,b,res:PAINT_RES};
}
export function strokePoints(from,to,radius){
 if(!from)return [{x:to.x,z:to.z}];
 const d=Math.hypot(to.x-from.x,to.z-from.z),spacing=Math.max(.06,radius*.24);if(d<spacing)return [];
 const count=Math.min(128,Math.ceil(d/spacing));return Array.from({length:count},(_,i)=>{const u=(i+1)/count;return {x:mix(from.x,to.x,u),z:mix(from.z,to.z,u)};});
}

export function validateTerrain(t){
  if(!t||t.resolution!==RES||!Array.isArray(t.heights)||t.heights.length!==RES*RES||!t.heights.every(v=>Number.isInteger(v)&&v>=-250&&v<=600))throw Error('Ugyldige terrænhøjder.');
  const result={resolution:RES,heights:t.heights.slice()};if(t.paint!==undefined){if(!Array.isArray(t.paint)||t.paint.length!==PAINT_RES*PAINT_RES||!t.paint.every(validPacked))throw Error('Ugyldigt materialekort.');result.paint=t.paint.slice();}return result;
}
function sampleCells(cells,x,z,fn){
  const u=coord(x),v=coord(z),a=Math.floor(u),b=Math.floor(v),c=Math.min(22,a+1),d=Math.min(22,b+1),s=smooth(u-a),t=smooth(v-b);
  return mix(mix(fn(cellAt(cells,a,b)),fn(cellAt(cells,c,b)),s),mix(fn(cellAt(cells,a,d)),fn(cellAt(cells,c,d)),s),t);
}
export function migrate(w){
  if(w.schema===2){const terrain=validateTerrain(w.terrain);if(!terrain.paint)terrain.paint=seedPaint(w);return {...w,terrain};}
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
export function heightAt(w,x,z){
  if(!inBounds(x,z))return -2.5;
  const u=clamp((x-MIN)/STEP,0,RES-1),v=clamp((z-MIN)/STEP,0,RES-1);
  const i=Math.min(RES-2,Math.floor(u)),j=Math.min(RES-2,Math.floor(v)),s=u-i,t=v-j;
  const h=heightsOf(w),a=h[idx(i,j)]/100,b=h[idx(i+1,j)]/100,c=h[idx(i+1,j+1)]/100,d=h[idx(i,j+1)]/100;
  // Same diagonal (a,c) as the mesh: exact planar interpolation on each triangle.
  return s>=t?a+(b-a)*s+(c-b)*t:a+(d-a)*t+(c-d)*s;
}
const palette={grass:[.43,.68,.25],dirt:[.73,.51,.31],sand:[.88,.75,.49],stone:[.58,.63,.69],snow:[.86,.92,.96],water:[.62,.55,.37],mud:[.40,.28,.19]};
export function colorAt(w,x,z){
  const h=heightAt(w,x,z);
  const weights=paintWeights(w,x,z),c=[0,1,2].map(k=>weights.reduce((sum,v,i)=>sum+v*palette[PAINT_KINDS[i]][k],0));
  // A soft sandy shoreline and subtle organic variation, not another geometry layer.
  const shore=1-smooth(clamp(Math.abs(h-WATER-.04)/.28,0,1));
  const n=1+.035*Math.sin(x*2.7+Math.sin(z*1.9))+.025*Math.cos(z*4.3+x*.7);
  return c.map((v,k)=>clamp(mix(v,palette.sand[k],shore*.72)*n,0,1));
}
export function makeMesh(w,withColors=true){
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
export function sculpt(w,x,z,radius,tool,amount=.42,softness=.75,flattenHeight=null){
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
export function rayHit(w,eye,ray){
  if(ray[1]>=-1e-8)return null;
  let previous=null;
  for(let d=0;d<=120;d+=.12){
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

export function addDemoRelief(w){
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
