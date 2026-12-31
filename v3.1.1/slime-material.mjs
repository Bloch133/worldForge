// WorldForge 3.1.1: wet jelly surface and independent facial expression channels.
// No additional lights, screen-space transmission or per-instance material allocations.
export const JELLY={opacity:.75,roughness:.10,metalness:0,rimOpacity:.12,clearcoat:.65};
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
 const params={color:source.color?.clone?.()||0xffffff,map:source.map||null,transparent:true,opacity:JELLY.opacity,roughness:JELLY.roughness,metalness:0,depthWrite:false,depthTest:true,side:T.FrontSide,emissive:0x08765f,emissiveIntensity:.17,vertexColors:!!source.vertexColors,fog:true};
 const m=cheap?new T.MeshStandardMaterial(params):new T.MeshPhysicalMaterial({...params,clearcoat:JELLY.clearcoat,clearcoatRoughness:.14,ior:1.34});
 m.name='Slime 201 wet jelly';
 m.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
// View-dependent wet rim: bounded contribution, no extra render pass.
float wfRim=pow(1.0-clamp(dot(normalize(normal),normalize(vViewPosition)),0.0,1.0),2.6);
outgoingLight+=vec3(0.055,0.25,0.18)*wfRim;
diffuseColor.a=clamp(diffuseColor.a+0.12*wfRim,0.0,0.87);
#include <opaque_fragment>`);
 };
 m.customProgramCacheKey=()=> 'wf-jelly-311-'+(cheap?'standard':'physical');
 return m;
}
export function makeFace(T,source){
 return new T.MeshBasicMaterial({name:'Slime opaque face',map:source.map||null,color:0xffffff,transparent:false,opacity:1,alphaTest:.5,depthWrite:true,depthTest:true,side:T.FrontSide,toneMapped:false,fog:true});
}
