// WorldForge 3.0.6 — painted fantasy hero material, neutral rear lighting.
// Uses the same embedded sRGB color atlas, no additional textures or scene lights.
// Only the Adventurer's material is modified. World and weapons retain normal lighting.
export const HERO_LOOKS=['painted','rich','matte','soft','original','texture'];
export function resolveHeroLook(value){return HERO_LOOKS.includes(value)?value:'painted';}
export const PALETTES={
 painted:{saturation:1.19,contrast:1.13,ambient:.65,key:.36,rim:.10,warmth:.055,normal:.10},
 rich:{saturation:1.33,contrast:1.20,ambient:.59,key:.43,rim:.10,warmth:.075,normal:.08}
};
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
export function gradeColor(rgb,p=PALETTES.painted){
 const l=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
 const ratio=Math.pow(Math.max(l,.0001)/.32,p.contrast-1);
 return rgb.map((v,i)=>clamp(Math.max(0,l+(v-l)*p.saturation)*ratio*[1+p.warmth,1,1-p.warmth][i]));
}
export function applyHeroLook(T,m,look){
 look=resolveHeroLook(look);
 if(!m?.isMeshStandardMaterial||look==='original')return m;
 if(m.map)m.map.colorSpace=T.SRGBColorSpace;
 if(look==='texture'){
   const flat=new T.MeshBasicMaterial({map:m.map,color:0xffffff,toneMapped:false,side:m.side,transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest});
   m.dispose();return flat;
 }
 if(look==='soft'){
   m.metalness=.08;m.roughness=.90;
   if(m.normalScale)m.normalScale.set(.27,.27);
   m.color.setScalar(.84);
   m.emissive.set(0xffffff);m.emissiveMap=m.map;m.emissiveIntensity=.20;
   return m;
 }
 // Matte fallback is intentionally conventional, with no custom shader.
 m.metalness=0;m.metalnessMap=null;
 m.roughness=.98;m.roughnessMap=null;
 m.emissive.set(0x000000);m.emissiveIntensity=0;m.emissiveMap=null;
 m.color.setRGB(.78,.78,.78);
 if(m.normalScale)m.normalScale.set(.10,.10);
 if(look==='matte')return m;
 const p=PALETTES[look];
 // Painted light is bounded in linear space rather than passed through ACES exposure.
 // No specular highlight, no additional point lights, no per-frame texture processing.
 m.toneMapped=false;
 m.color.setRGB(1,1,1);
 // Smooth geometry normals retain the form; noisy baked normal map is not needed.
 m.normalMap=null;m.aoMap=null;
 const inject=shader=>{
   const anchor='#include <opaque_fragment>';
   if(!shader.fragmentShader.includes(anchor)){
     console.warn('[WF3] Painted material hook unavailable; using matte shader.');
     return;
   }
   shader.fragmentShader=shader.fragmentShader.replace(anchor,`
     // Base color is already decoded from sRGB by the glTF texture pipeline.
     vec3 wfBase=max(diffuseColor.rgb,vec3(0.0));
     float wfLuma=dot(wfBase,vec3(0.2126,0.7152,0.0722));
     vec3 wfColor=max(mix(vec3(wfLuma),wfBase,${p.saturation.toFixed(3)}),vec3(0.0));
     wfColor*=pow(max(wfLuma,0.0001)/0.32,${(p.contrast-1).toFixed(3)});
     wfColor*=vec3(${(1+p.warmth).toFixed(3)},1.0,${(1-p.warmth).toFixed(3)});
     // Directions are anchored in world space, not to the camera or the animated head.
     vec3 wfKey=normalize((viewMatrix*vec4(-0.55,0.82,0.64,0.0)).xyz);
     vec3 wfRim=normalize((viewMatrix*vec4(0.68,0.42,-0.65,0.0)).xyz);
     float wfNdotL=max(dot(normal,wfKey),0.0);
     float wfEdge=max(dot(normal,wfRim),0.0);
     float wfUp=clamp(dot(normal,normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz))*0.5+0.5,0.0,1.0);
     vec3 wfLight=vec3(${p.ambient.toFixed(3)})*mix(vec3(0.97,0.96,0.93),vec3(1.0,0.99,0.96),wfUp);
     wfLight+=${p.key.toFixed(3)}*wfNdotL*vec3(1.0,0.91,0.78);
     wfLight+=${p.rim.toFixed(3)}*wfEdge*vec3(0.96,0.98,1.0);
     // A soft luminance shoulder avoids bleaching saturated highlights.
     vec3 wfLit=wfColor*wfLight;
     float wfPeak=max(max(wfLit.r,wfLit.g),wfLit.b);
     outgoingLight=wfLit/max(1.0,wfPeak/0.98);
     #include <opaque_fragment>
   `);
 };
 m.onBeforeCompile=inject;
 m.customProgramCacheKey=()=> 'wf3-painted-306-'+look;
 m.needsUpdate=true;
 return m;
}
