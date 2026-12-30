// Lightweight, world-space baked ground lighting. No shadow-map passes or extra lights.
// R = ambient visibility, G = directional visibility, B = warm glow, A = magic glow.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const CASTERS=new Set(['tree','pine','rock','house','block','fence','barrel','stall','ruin','arch','bush','mushroom','lantern','torch','portal']);
const SHAPE={tree:[.58,.58,2.1],pine:[.52,.52,2.1],house:[.55,.55,1.64],rock:[.43,.37,.65],bush:[.38,.38,.65],portal:[.48,.24,1.45]};
const GLOWS={torch:[1.35,.78,2],lantern:[1.55,.7,2],portal:[1.25,.65,3],crystal:[.6,.24,3]};
export function lightSettings(style,advanced=true){
 if(!advanced||style==='classic')return {hemi:1,sun:1,exposure:1,ao:0,shadow:0,glow:0};
 return style==='sunset'?{hemi:.80,sun:1.04,exposure:.99,ao:.63,shadow:.68,glow:.85}:{hemi:.88,sun:1.03,exposure:1.00,ao:.57,shadow:.58,glow:.65};
}
export function sunVector(position){
 const len=Math.hypot(position[0],position[2])||1;
 return {x:position[0]/len,z:position[2]/len,slope:Math.max(.25,position[1]/len)};
}
export function lightingSignature(world){
 return JSON.stringify(world.placed.filter(o=>CASTERS.has(o.obj)||GLOWS[o.obj]).map(o=>[o.id,o.obj,o.x,o.z,o.scale,o.rotation]));
}
export function equalHeights(a,b){if(!a||!b||a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;}
export function bakeGround(world,heightAt,dims,sun,{res=128,min=-11.5,max=11.5,water=-.55}={}){
 const size=max-min,step=size/res,n=res*res,heights=new Float32Array(n),ao=new Float32Array(n),direct=new Float32Array(n),warm=new Float32Array(n),magic=new Float32Array(n);
 const s=sunVector(sun),sample=(x,z)=>heightAt(world,x,z),coord=i=>min+(i+.5)*step;
 ao.fill(1);direct.fill(1);
 for(let j=0;j<res;j++)for(let i=0;i<res;i++)heights[j*res+i]=sample(coord(i),coord(j));
 // Terrain horizon approximation. Interpolated height samples also follow sculpted slopes.
 for(let j=0;j<res;j++)for(let i=0;i<res;i++){
  const k=j*res+i,y=heights[k];if(y<=water-.025)continue;const x=coord(i),z=coord(j);let ambient=0,shadow=0;
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])for(const d of [.45,1.1]){
   const h=sample(x+dx*d,z+dz*d);ambient+=smooth((h-y-.06)/(d*.75))*(d<.5?.14:.10);
  }
  for(const d of [.35,.65,1,1.5,2.2,3.2,4.6,6.2]){
   const gap=sample(x+s.x*d,z+s.z*d)-y-d*s.slope;shadow=Math.max(shadow,smooth((gap+.035)/.28));
  }
  ao[k]=1-Math.min(.45,ambient);direct[k]=1-.8*shadow;
 }
 function visit(cx,cz,rx,rz,fn){
  const x0=Math.max(0,Math.floor((cx-rx-min)/step)),x1=Math.min(res-1,Math.floor((cx+rx-min)/step));
  const z0=Math.max(0,Math.floor((cz-rz-min)/step)),z1=Math.min(res-1,Math.floor((cz+rz-min)/step));
  for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){const k=j*res+i;if(heights[k]>water-.025)fn(k,coord(i),coord(j));}
 }
 let casters=0,glows=0;
 for(const o of world.placed){
  const sc=o.scale||1,base=sample(o.x,o.z),shape=SHAPE[o.obj]||dims[o.obj];
  if(base<=water-.05||!shape)continue;
  if(CASTERS.has(o.obj)){
   casters++;const [rx,rz,h]=shape.map(v=>v*sc),a=o.rotation*Math.PI/180,c=Math.cos(a),q=Math.sin(a);
   const ambientR=Math.max(rx,rz)*1.8+.15;
   visit(o.x,o.z,ambientR,ambientR,(k,x,z)=>{
    const dx=x-o.x,dz=z-o.z,u=dx*c-dz*q,v=dx*q+dz*c;
    const d=Math.hypot(u/(rx*1.65+.14),v/(rz*1.65+.14));
    const strength=(1-smooth((d-.30)/.70))*.45;
    if(Math.abs(heights[k]-base)<.55*sc+.15)ao[k]=Math.min(ao[k],1-strength);
   });
   // Soft footprint projected down-sun; approximate static shadows, not ray-traced lightmaps.
   const len=Math.min(5.5,h/s.slope),r=Math.max(rx,rz),extent=r*1.7+.3;
   const cx=o.x-s.x*len*.5,cz=o.z-s.z*len*.5;
   visit(cx,cz,Math.abs(s.x)*len*.5+extent,Math.abs(s.z)*len*.5+extent,(k,x,z)=>{
    const dx=x-o.x,dz=z-o.z,t=-(dx*s.x+dz*s.z),side=Math.abs(dx*s.z-dz*s.x);
    if(t< -r||t>len+r||heights[k]>base+h*.85||heights[k]<base-1.0) return;
    const width=r*(1+.18*clamp(t/Math.max(.1,len)))+.10;
    const coverage=(1-smooth((side-width*.55)/(width*.65)))*(1-smooth((t-len*.72)/(len*.28+r)))*smooth((t+r)/(r+.10));
    const strength=(o.obj==='tree'||o.obj==='pine'?.48:o.obj==='bush'||o.obj==='mushroom'?.32:.65)*coverage;
    direct[k]=Math.min(direct[k],1-strength);
   });
  }
  const glow=GLOWS[o.obj];if(glow){glows++;const r=glow[0]*Math.sqrt(sc),strength=glow[1],out=glow[2]===2?warm:magic;
   visit(o.x,o.z,r,r,(k,x,z)=>{if(Math.abs(heights[k]-base)>.65)return;const d=Math.hypot(x-o.x,z-o.z)/r;out[k]=Math.max(out[k],strength*(1-smooth(d)));});
  }
 }
 const data=new Uint8Array(n*4);for(let i=0;i<n;i++){data[i*4]=Math.round(255*clamp(ao[i]));data[i*4+1]=Math.round(255*clamp(direct[i]));data[i*4+2]=Math.round(255*clamp(warm[i]));data[i*4+3]=Math.round(255*clamp(magic[i]));}
 return {data,res,casters,glows};
}
