// WorldForge 3.1.1: wet jelly surface and independent facial expression channels.
// No additional lights, screen-space transmission or per-instance material allocations.
export const JELLY={opacity:.95,edgeOpacity:.72,roughness:.12,metalness:0,rimOpacity:.09,clearcoat:.85};
// Approximate optical thickness from the viewing angle without a second render pass.
export function jellyOpacity(cosine){return JELLY.edgeOpacity+(JELLY.opacity-JELLY.edgeOpacity)*smooth((cosine-.05)/.85);}
const clamp=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
// GLTFLoader can uniquify duplicate names between scenes.
export function faceRole(mesh){
 const n=mesh?.userData?.name||mesh?.name||'';
 if(/^Eye_L(?:[_ .-]?\d+)?$/i.test(n))return 'left';
 if(/^Eye_R(?:[_ .-]?\d+)?$/i.test(n))return 'right';
 if(/^Mouth(?:[_ .-]?\d+)?$/i.test(n)||Object.hasOwn(mesh?.morphTargetDictionary||{},'Open'))return 'mouth';
 return null;
}
export function facePose(now,phase=0,state='patrol',windup=0,hit=0,recover=0,reduced=false){
 const t=((now+phase)%4100+4100)%4100;
 const blink=reduced?0:t<145?Math.sin(Math.PI*t/145):t>2670&&t<2770&&phase%3===0?Math.sin(Math.PI*(t-2670)/100)*.82:0;
 const breathing=reduced?0:.025*(1+Math.sin((now+phase)*.003));
 let left=blink,right=blink,mouth=breathing;
 if(state==='chase'){left=Math.max(left,.16);right=Math.max(right,.12);mouth=.10+breathing;}
 if(state==='windup'){const w=smooth(windup);left=Math.max(left,.24+.26*w);right=Math.max(right,.20+.26*w);mouth=.14+.86*w;}
 if(state==='recover'){const r=1-smooth(recover);left=Math.max(left,.18*r);right=Math.max(right,.16*r);mouth=Math.max(mouth,.8*r);}
 const hurt=smooth(hit);left=Math.max(left,.95*hurt);right=Math.max(right,.84*hurt);mouth=Math.max(mouth,.62*hurt);
 return {left:clamp(left),right:clamp(right),mouth:clamp(mouth)};
}
export function makeJelly(T,source,profile={}){
 const cheap=!!(profile.safe||profile.low||profile.mobile);
 const params={color:0x56de81,map:source.map||null,transparent:true,opacity:JELLY.opacity,roughness:JELLY.roughness,metalness:0,depthWrite:false,depthTest:true,side:T.FrontSide,emissive:0x0d6937,emissiveIntensity:.23,vertexColors:!!source.vertexColors,fog:true};
 const m=cheap?new T.MeshStandardMaterial(params):new T.MeshPhysicalMaterial({...params,clearcoat:JELLY.clearcoat,clearcoatRoughness:.14,ior:1.34});
 m.name='Slime 201 wet jelly';
 m.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
// View-dependent wet rim: bounded contribution, no extra render pass.
float wfFacing=clamp(dot(normalize(normal),normalize(vViewPosition)),0.0,1.0);
float wfDensity=smoothstep(0.05,0.90,wfFacing);
float wfRim=pow(1.0-wfFacing,2.6);
// Dense green core; thin translucent edges, with a bright wet rim.
outgoingLight=mix(outgoingLight*vec3(0.96,1.04,0.97),outgoingLight*vec3(0.76,0.98,0.79),wfDensity);
outgoingLight+=vec3(0.12,0.32,0.16)*wfRim;
diffuseColor.a=mix(0.72,0.95,wfDensity);
#include <opaque_fragment>`);
 };
 m.customProgramCacheKey=()=> 'wf-jelly-3251-'+(cheap?'standard':'physical');
 return m;
}
export function makeFace(T,source){
 if(!source.map)throw Error('Slime face mask missing');
 // Keep the original atlas cutout: the face meshes are rectangular carriers,
 // not solid eye/mouth silhouettes. Draw surviving pixels after the jelly.
 const m=new T.MeshBasicMaterial({name:'Slime masked opaque '+(source.role||'eye'),map:source.map,color:0xffffff,transparent:true,opacity:1,blending:T.NoBlending,alphaTest:.5,depthWrite:true,depthTest:true,side:T.DoubleSide,forceSinglePass:true,toneMapped:false,fog:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\n diffuseColor.a = 1.0;');};
 m.customProgramCacheKey=()=> 'wf-face-mask-3251';
 return m;
}
