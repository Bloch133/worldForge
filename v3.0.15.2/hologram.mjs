// Camera blockers only: a lightweight cyan, translucent scanline material.
export const HOLOGRAM_OPACITY=.30;
export function visibilityClass(id,faded,culled){return faded.has(id)?1:culled.has(id)?-1:0;}
export function createHologram(T){
 const mat=new T.MeshBasicMaterial({color:0x61dfff,transparent:true,opacity:HOLOGRAM_OPACITY,depthWrite:false,depthTest:true,side:T.FrontSide,fog:true,toneMapped:false});
 mat.name='WorldForge camera hologram';
 mat.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying float wfHoloY;').replace('#include <begin_vertex>',`#include <begin_vertex>
   vec4 wfPosition=vec4(transformed,1.0);
   #ifdef USE_INSTANCING
    wfPosition=instanceMatrix*wfPosition;
   #endif
   wfHoloY=(modelMatrix*wfPosition).y;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float wfHoloY;').replace('#include <color_fragment>',`#include <color_fragment>
   float wfBand=0.5+0.5*cos(wfHoloY*37.6991);
   float wfDetail=1.0-smoothstep(0.35,1.2,fwidth(wfHoloY*37.6991));
   diffuseColor.a*=mix(0.83,0.65+0.35*wfBand,wfDetail);`);
 };
 mat.customProgramCacheKey=()=> 'wf-camera-hologram-v1';
 return mat;
}
