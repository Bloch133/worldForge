import {createSlimes} from '../v3.2.5.1/slime-201.mjs';
import {createHologram} from '../v3.0.15.2/hologram.mjs';
// WorldForge 1.6.1: continuous heightfield and normalized texture splatting. World state and physics stay independent.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';
import {createCharacters} from '../v3.1.3.1/characters-001.mjs';
import {makeEnvironment} from '../v3.4.3/environment.mjs';
import {profile as weatherProfile,fogRange as weatherFog,normalize as normalizeWeather} from '../v3.4.5/weather.mjs';
import {profile as dayProfile,wrap as wrapDay} from './day-night.mjs';
import {createWorldAssets} from '../v3.2.0/world-assets.mjs';
import {PROFILE} from '../v2.1.13/asset-profile.mjs';
import {visibilityGroups} from '../v2.1.13/camera.mjs';
import {groupByChunk} from '../v2.1.13/chunks.mjs';
import {lightSettings,bakeGround,lightingSignature,equalHeights} from '../v2.1.13/lighting.mjs';
import {BLOCKERS,TARGETS,createMask,addTriangle,addBox,hiddenBox,renderGroups,largestTriangles,terrainBoxes} from '../v2.1.13/occlusion.mjs';

export const LOOKS={
  "classic": {
    "sky": "#a9def8",
    "fog": "#b9e5f7",
    "near": 29,
    "far": 86,
    "skyLight": "#e7f5ff",
    "groundLight": "#abb88e",
    "hemi": 2,
    "sun": "#ffefd1",
    "intensity": 2.65,
    "position": [
      -16,
      30,
      19
    ],
    "exposure": 1.04,
    "water": "#ffffff",
    "foam": "#dafbff"
  },
  "adventure": {
    "sky": "#a5daf4",
    "fog": "#b2ddeb",
    "near": 28,
    "far": 82,
    "skyLight": "#e5f1ff",
    "groundLight": "#b1bd9b",
    "hemi": 1.75,
    "sun": "#ffe4b9",
    "intensity": 2.85,
    "position": [
      -19,
      25,
      17
    ],
    "exposure": 1.02,
    "water": "#d9f6ff",
    "foam": "#e5faff"
  },
  "sunset": {
    "sky": "#e8b99a",
    "fog": "#e4c6ad",
    "near": 27,
    "far": 80,
    "skyLight": "#d4dfff",
    "groundLight": "#b9a17c",
    "hemi": 1.65,
    "sun": "#ffd19b",
    "intensity": 2.75,
    "position": [
      -23,
      15,
      16
    ],
    "exposure": 1.05,
    "water": "#e9eaff",
    "foam": "#fff1d7"
  }
};
export function visualLook(value){return Object.hasOwn(LOOKS,value)?LOOKS[value]:LOOKS.adventure;}
export function contactShadow(height,ground,scale){
 if(![height,ground,scale].every(Number.isFinite)||scale<=0||ground<-.55||height<ground-.08)return null;
 const gap=Math.max(0,height-ground);
 return {y:ground+.018,size:scale*(.86+Math.min(.7,gap*.24)),opacity:.23*Math.max(0,1-gap/2.5)};
}

export function create(canvas){
  const mobile=matchMedia('(pointer:coarse)').matches;
  const quality=new URLSearchParams(location.search).get('quality');
  const advancedLighting=quality!=='low'&&new URLSearchParams(location.search).get('lighting')!=='off';
  const shadowAllowed=quality!=='low'&&!PROFILE.safe;let shadows=shadowAllowed,reducedMotion=false;
  const renderer=new THREE.WebGLRenderer({canvas,antialias:!mobile,alpha:false,powerPreference:PROFILE.safe?'low-power':'high-performance'});
  renderer.setPixelRatio(1);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.04;
  renderer.shadowMap.enabled=shadows;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#a9def8');
  scene.fog=new THREE.Fog('#b9e5f7',29,86);
  const camera=new THREE.PerspectiveCamera(42,1,.075,140);
  const hemisphere=new THREE.HemisphereLight('#e7f5ff','#abb88e',2.0);scene.add(hemisphere);
  const sun=new THREE.DirectionalLight('#ffefd1',2.65);
  sun.position.set(-16,30,19);sun.target.position.set(0,0,0);
  sun.castShadow=shadows;
  const res=mobile?1024:2048;
  sun.shadow.mapSize.set(res,res);
  Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:75});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-0.0004;sun.shadow.normalBias=.045;
  scene.add(sun,sun.target);
  const characters=createCharacters(THREE,scene,shadows);
  let assetReady=()=>{};const worldAssets=createWorldAssets(THREE,scene,()=>{assetReady();renderer.shadowMap.needsUpdate=shadows;},renderer);worldAssets.setShadows(shadows);
  const slimes=createSlimes(THREE,scene,PROFILE,()=>assetReady());
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:0,side:THREE.DoubleSide});
  const fadedMaterial=createHologram(THREE);
  const staticMesh=new THREE.Mesh(new THREE.BufferGeometry(),[material,fadedMaterial]);staticMesh.frustumCulled=false;
  const movingMesh=new THREE.Mesh(new THREE.BufferGeometry(),material);movingMesh.frustumCulled=false;
  const slimeTrailMaterial=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const slimeTrailMesh=new THREE.Mesh(new THREE.BufferGeometry(),slimeTrailMaterial);slimeTrailMesh.frustumCulled=false;slimeTrailMesh.visible=false;slimeTrailMesh.renderOrder=2;scene.add(slimeTrailMesh);
  const slimeProjectileMaterial=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  const slimeProjectileMesh=new THREE.Mesh(new THREE.BufferGeometry(),slimeProjectileMaterial);slimeProjectileMesh.frustumCulled=false;slimeProjectileMesh.visible=false;scene.add(slimeProjectileMesh);
  for(const m of [staticMesh,movingMesh]){m.castShadow=shadows;m.receiveShadow=shadows;scene.add(m);}
  // Each surface uses a single opaque material. Texture detail is painted into it,
  // not rendered as competing planes. Deterministic generated textures need no downloads.
  function makeTexture(kind){
    const c=document.createElement('canvas');c.width=c.height=128;
    const g=c.getContext('2d');let seed=173+kind.charCodeAt(0)*31;
    const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const palette={grass:['#71ad51','#91c663','#548d48'],dirt:['#c69b6b','#dfb88a','#a47a54'],sand:['#edd399','#f5e1b5','#d8b67e'],stone:['#a7afbd','#d0d5df','#7c8798'],water:['#32a9cf','#83d9ec','#2788b8'],snow:['#e7f2f8','#f9fdff','#bacfdc'],mud:['#78543a','#946849','#523b2b']};
    const [base,hi,lo]=palette[kind];g.fillStyle=base;g.fillRect(0,0,128,128);
    function wrap(x,y,draw){for(const dx of [-128,0,128])for(const dy of [-128,0,128])draw(x+dx,y+dy);}
    if(kind==='stone'){
      // Staggered rounded blocks; grout belongs to this texture, not geometry.
      g.fillStyle='#84909e';g.fillRect(0,0,128,128);
      for(let row=-1;row<=4;row++)for(let col=-1;col<=4;col++){
        const x=col*43+(row%2?21:0),y=row*32;
        g.fillStyle=['#aab4c3','#b7c0cc','#a1acbc'][(row+col+9)%3];g.beginPath();g.roundRect(x+1.5,y+1.5,40,29,4);g.fill();
        g.strokeStyle='#d2d7e0';g.lineWidth=1.5;g.beginPath();g.moveTo(x+5,y+4);g.lineTo(x+36,y+4);g.stroke();
      }
    }else if(kind==='water'){
      for(let i=0;i<32;i++){const x=rnd()*128,y=rnd()*128,len=14+rnd()*24;g.strokeStyle=i%3===0?lo:hi;g.globalAlpha=.16+rnd()*.23;g.lineWidth=1+rnd()*2;wrap(x,y,(a,b)=>{g.beginPath();g.moveTo(a-len/2,b);g.quadraticCurveTo(a,b+3,a+len/2,b);g.stroke();});}g.globalAlpha=1;
    }else{
      for(let i=0;i<560;i++){const x=rnd()*128,y=rnd()*128,r=1+rnd()*4;g.globalAlpha=.14+rnd()*.22;g.fillStyle=i%2?hi:lo;wrap(x,y,(a,b)=>{g.beginPath();g.ellipse(a,b,r,kind==='grass'?r*.5:r*.6,rnd()*Math.PI,0,Math.PI*2);g.fill();});}g.globalAlpha=1;
      if(kind==='grass'){for(let i=0;i<95;i++){let x=rnd()*128,y=rnd()*128;g.strokeStyle=i%2?hi:lo;g.globalAlpha=.35;g.lineWidth=1.3;wrap(x,y,(a,b)=>{g.beginPath();g.moveTo(a,b+3);g.quadraticCurveTo(a-1,b,a+2,b-3);g.stroke();});}g.globalAlpha=1;}
    }
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return t;
  }
  const groundKinds=['grass','dirt','sand','stone','water','snow','mud'];
  const textures=Object.fromEntries(groundKinds.map(k=>[k,makeTexture(k)]));
  // A single opaque MeshStandardMaterial samples six texture layers and two
  // linear weight maps. No extra geometry, transparency or coplanar overlays.
  function weightTexture(){
    const t=new THREE.DataTexture(new Uint8Array([255,0,0,0]),1,1,THREE.RGBAFormat,THREE.UnsignedByteType);
    t.colorSpace=THREE.NoColorSpace;t.minFilter=t.magFilter=THREE.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;
  }
  const weightsA=weightTexture(),weightsB=weightTexture();
  weightsB.image.data.fill(0);
  const mapSize={value:1},worldSize={value:23};
  const bakedLight=weightTexture();bakedLight.image.data.set([255,255,0,0]);
  const lightMix={value:new THREE.Vector3()},lightRes={value:1};let lightWorld=null,lightTerrain=null,lightObjects=null,lightCache=null,lightBakeCount=0,lightStats={res:0,casters:0,glows:0,ms:0};
  function updateLightMix(){const p=lightSettings(visual,advancedLighting);lightMix.value.set(p.ao,0,p.glow);}
  function setLightingWorld(world,T,O){
    worldSize.value=world.terrain?.size||23;if(!advancedLighting)return;lightWorld=world;lightTerrain=T;lightObjects=O;refreshLightBake();
  }
  function refreshLightBake(){
    if(!advancedLighting||!lightWorld||visual==='classic')return;
    const w=lightWorld,T=lightTerrain,O=lightObjects,look=visualLook(visual),sig=lightingSignature(w);
    if(lightCache&&lightCache.world===w&&lightCache.size===T.SIZE&&lightCache.style===visual&&lightCache.sig===sig&&equalHeights(lightCache.heights,w.terrain.heights))return;
    const start=performance.now(),res=PROFILE.safe?96:128;
    const result=bakeGround(w,T.heightAt,O.dims,look.position,{res,min:T.MIN,max:T.MAX,water:T.WATER});
    bakedLight.image={data:result.data,width:res,height:res};bakedLight.needsUpdate=true;lightRes.value=res;
    lightCache={world:w,size:T.SIZE,style:visual,sig,heights:w.terrain.heights.slice()};lightBakeCount++;lightStats={res,casters:result.casters,glows:result.glows,ms:Math.round((performance.now()-start)*10)/10};
  }
  const terrainMaterial=new THREE.MeshStandardMaterial({map:textures.grass,roughness:.94,side:THREE.FrontSide});
  terrainMaterial.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{wfWeightsA:{value:weightsA},wfWeightsB:{value:weightsB},wfMapSize:mapSize,wfWorldSize:worldSize,wfGrass:{value:textures.grass},wfDirt:{value:textures.dirt},wfSand:{value:textures.sand},wfStone:{value:textures.stone},wfSnow:{value:textures.snow},wfMud:{value:textures.mud},wfBakedLight:{value:bakedLight},wfLightMix:lightMix,wfLightRes:lightRes});
    shader.vertexShader='varying float wfHeight;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwfHeight=position.y;');
    shader.fragmentShader='varying float wfHeight;\nuniform sampler2D wfWeightsA,wfWeightsB,wfGrass,wfDirt,wfSand,wfStone,wfSnow,wfMud;\nuniform float wfMapSize;\nuniform float wfWorldSize;\nuniform sampler2D wfBakedLight;\nuniform vec3 wfLightMix;\nuniform float wfLightRes;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 wfUV=(clamp((vMapUv+vec2(wfWorldSize*0.5))/wfWorldSize,0.0,1.0)*(wfMapSize-1.0)+0.5)/wfMapSize;
      vec4 wa=texture2D(wfWeightsA,wfUV);
      vec2 wb=texture2D(wfWeightsB,wfUV).rg;
      float total=max(.0001,dot(wa,vec4(1.0))+wb.x+wb.y);
      vec2 p=vMapUv*.85;
      vec3 sand=texture2D(wfSand,p).rgb;
      vec3 ground=(texture2D(wfGrass,p).rgb*wa.x+texture2D(wfDirt,p).rgb*wa.y+sand*wa.z+texture2D(wfStone,p).rgb*wa.w+texture2D(wfSnow,p).rgb*wb.x+texture2D(wfMud,p).rgb*wb.y)/total;
      float shore=(1.0-smoothstep(.03,.31,abs(wfHeight+.51)))*.48;
      diffuseColor.rgb*=mix(ground,sand,shore);
    `).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      if(dot(wfLightMix,vec3(1.0))>0.001){
        vec2 lightUV=clamp((vMapUv+vec2(wfWorldSize*0.5))/wfWorldSize,0.5/wfLightRes,1.0-0.5/wfLightRes);
        vec4 baked=texture2D(wfBakedLight,lightUV);
        reflectedLight.indirectDiffuse*=mix(1.0,baked.r,wfLightMix.x);
        reflectedLight.directDiffuse*=mix(1.0,baked.g,wfLightMix.y);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vec3(1.0,.38,.09)*baked.b+vec3(.11,.60,1.0)*baked.a)*wfLightMix.z*.28;
      }
    `);
  };
  terrainMaterial.customProgramCacheKey=()=> 'wf-splat-light-343';
  function setPaint(data){
    for(const [tex,bytes] of [[weightsA,data.a],[weightsB,data.b]]){
      if(tex.image.width!==data.res)tex.image={data:bytes,width:data.res,height:data.res};
      else tex.image.data.set(bytes);
      tex.needsUpdate=true;
    }
    mapSize.value=data.res;worldSize.value=data.size||23;
  }
  const terrain=new THREE.Mesh(new THREE.BufferGeometry(),terrainMaterial);terrain.castShadow=shadows;terrain.receiveShadow=shadows;scene.add(terrain);
  const waterGeo=new THREE.PlaneGeometry(120,120);waterGeo.rotateX(-Math.PI/2);
  const uv=waterGeo.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*60,uv.getY(i)*60);
  const waterMat=new THREE.MeshStandardMaterial({map:textures.water,roughness:.24,metalness:0,depthWrite:true});
  const waterTime={value:0};waterMat.onBeforeCompile=shader=>{shader.uniforms.wfTime=waterTime;shader.fragmentShader='uniform float wfTime;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>\nvec2 p=vMapUv;float wave=sin(p.x*7.0+p.y*4.0+wfTime*.9)*sin(p.y*8.0-p.x*3.0-wfTime*.6);float gleam=smoothstep(.78,.97,wave);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.65,.82),.12)+gleam*.075;`);};waterMat.customProgramCacheKey=()=> 'wf-water-164';
  const water=new THREE.Mesh(waterGeo,waterMat);water.position.y=-.549;water.receiveShadow=false;scene.add(water);
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;const shadowCtx=shadowCanvas.getContext('2d');const gradient=shadowCtx.createRadialGradient(32,32,1,32,32,31);gradient.addColorStop(0,'rgba(24,33,40,1)');gradient.addColorStop(.35,'rgba(24,33,40,.75)');gradient.addColorStop(1,'rgba(24,33,40,0)');shadowCtx.fillStyle=gradient;shadowCtx.fillRect(0,0,64,64);const shadowTexture=new THREE.CanvasTexture(shadowCanvas);shadowTexture.colorSpace=THREE.SRGBColorSpace;
  const contactMat=new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});const contactMesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),contactMat);contactMesh.rotation.x=-Math.PI/2;contactMesh.visible=false;scene.add(contactMesh);
  // Instanced foliage: each population is one draw call, shared geometry.
  const decor=new THREE.Group();scene.add(decor);let environmentQuality='auto',adaptiveTier=null,adaptiveEnv=true;
  function updateAdaptiveDecor(){const v=adaptiveEnv?(adaptiveTier?.vegetation??1):1;for(const m of decor.children)if(m.userData.grassCapacity!==undefined){m.count=Math.ceil(m.userData.grassCapacity*v);m.visible=m.count>0;}if(motes)motes.visible=!adaptiveEnv||adaptiveTier?.motes!==false;}
  function setAdaptiveQuality(tier,envAuto=true){adaptiveTier=tier;adaptiveEnv=envAuto;worldAssets.setLODFactor(tier?.lod??1);slimes.setLODFactor(tier?.lod??1);updateAdaptiveDecor();}
  const wind={value:0};
  function bladeGeo(reed=false){
   const p=[],col=[],indices=[];
   for(let j=0;j<(reed?4:5);j++){const a=j*2.399,dx=Math.cos(a),dz=Math.sin(a),w=reed?.018:.025,ht=(reed?.42:.21)*( .7+(j%3)*.17),b=p.length/3;
    const sx=dx*.035,sz=dz*.035;
    for(const v of [[sx-dz*w,0,sz+dx*w],[sx+dz*w,0,sz-dx*w],[sx+dx*.045+dz*w*.6,ht*.52,sz+dz*.045-dx*w*.6],[sx+dx*.045-dz*w*.6,ht*.52,sz+dz*.045+dx*w*.6],[sx+dx*.10,ht,sz+dz*.10]]){p.push(...v);const t=v[1]/ht;col.push(.53+.47*t,.69+.31*t,.44+.56*t);}
    indices.push(b,b+1,b+2,b,b+2,b+3,b+3,b+2,b+4);
   }const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;
  }
  const grassGeo=bladeGeo(),reedGeo=bladeGeo(true);
  const bladeMat=new THREE.MeshStandardMaterial({color:'#86c65b',vertexColors:true,side:THREE.DoubleSide,roughness:1});
  bladeMat.onBeforeCompile=s=>{s.uniforms.wfWind=wind;s.vertexShader='uniform float wfWind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  #ifdef USE_INSTANCING
   float phase=instanceMatrix[3].x*1.6+instanceMatrix[3].z*.9;
   transformed.x+=sin(wfWind*1.65+phase)*position.y*.25;transformed.z+=cos(wfWind*1.2+phase)*position.y*.15;
  #endif
  `);};bladeMat.customProgramCacheKey=()=> 'wf-blade-164';
  const petalGeo=new THREE.SphereGeometry(1,7,5),petalMat=new THREE.MeshStandardMaterial({roughness:.85});
  const stemGeo=new THREE.CylinderGeometry(.012,.017,1,5),stemMat=new THREE.MeshStandardMaterial({color:'#78ac58',roughness:1});
  const foamMat=new THREE.MeshBasicMaterial({color:'#dafbff',transparent:true,opacity:.61,depthWrite:false,side:THREE.DoubleSide,vertexColors:true});
  const moteMat=new THREE.PointsMaterial({color:'#fff0a5',size:.07,transparent:true,opacity:.65,depthWrite:false,sizeAttenuation:true});
  const dummy=new THREE.Object3D(),tint=new THREE.Color();
  let motes=null,moteData=[];
  function clearDressing(){for(const m of [...decor.children]){decor.remove(m);if(m.userData.ownGeometry)m.geometry.dispose();if(m.isInstancedMesh)m.dispose();}motes=null;moteData=[];}
  function instanced(geo,mat,items,transform){if(!items.length)return;if(new URLSearchParams(location.search).get('chunks')!=='off'){for(const list of groupByChunk(items).values())instancedGroup(geo,mat,list,transform);return;}instancedGroup(geo,mat,items,transform);}
  function instancedGroup(geo,mat,items,transform){const m=new THREE.InstancedMesh(geo,mat,items.length);items.forEach((v,i)=>{transform(v,i,dummy,tint);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,tint);});m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();m.castShadow=false;m.receiveShadow=false;if(geo===grassGeo||geo===reedGeo)m.userData.grassCapacity=items.length;decor.add(m);}
  function setEnvironment(world,T,O){
   clearDressing();lastVisualTime=null;decor.visible=true;if(environmentQuality==='off')return;
   const low=PROFILE.safe||environmentQuality==='low'||(environmentQuality==='auto'&&(mobile||quality==='low'));
   const d=makeEnvironment(world,T.heightAt,T.paintWeights,O.contains,T.WATER,low);
   for(const [geo,list] of [[grassGeo,d.grass],[reedGeo,d.reeds]])instanced(geo,bladeMat,list,(v,i,t,c)=>{t.position.set(v.x,v.y-.012,v.z);t.rotation.set(0,v.rotation,0);t.scale.setScalar(v.scale);c.set(geo===reedGeo?'#9cb65b':v.tint>.5?'#b4d56e':'#81bd67');});
   instanced(stemGeo,stemMat,d.flowers,(v,i,t,c)=>{t.position.set(v.x,v.y+.09*v.scale,v.z);t.rotation.set(0,0,0);t.scale.set(1,.18*v.scale,1);c.set('#b5d68a');});
   const petals=[];for(const f of d.flowers){for(let j=0;j<5;j++){const a=f.rotation+j*Math.PI*2/5;petals.push({x:f.x+Math.cos(a)*.045*f.scale,y:f.y+.19*f.scale,z:f.z+Math.sin(a)*.045*f.scale,s:f.scale,c:f.tint>.55?'#edb6e4':'#fff3c9'});}petals.push({x:f.x,y:f.y+.20*f.scale,z:f.z,s:f.scale,c:'#f6c454'});}
   instanced(petalGeo,petalMat,petals,(v,i,t,c)=>{t.position.set(v.x,v.y,v.z);t.rotation.set(0,0,0);t.scale.set(.042*v.s,.022*v.s,.042*v.s);c.set(v.c);});
   const pos=[],colors=[];
   for(const q of d.shore){const a=[q.ax+q.nx*.012,T.WATER+.008,q.az+q.nz*.012],b=[q.bx+q.nx*.012,T.WATER+.008,q.bz+q.nz*.012],c=[q.bx+q.nx*.09,T.WATER+.008,q.bz+q.nz*.09],d=[q.ax+q.nx*.09,T.WATER+.008,q.az+q.nz*.09];for(const [v,k] of [[a,1],[b,1],[c,.25],[a,1],[c,.25],[d,.25]]){pos.push(...v);colors.push(k,k,k);}}
   if(pos.length){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));const foam=new THREE.Mesh(geo,foamMat);foam.userData.ownGeometry=true;foam.renderOrder=1;decor.add(foam);}
   if(!low&&d.motes.length){moteData=d.motes;const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(moteData.length*3),3));motes=new THREE.Points(geo,moteMat);motes.frustumCulled=false;motes.userData.ownGeometry=true;decor.add(motes);}
   updateAdaptiveDecor();
  }
  function updateDressing(now){wind.value=now*.001;waterTime.value=now*.001;foamMat.opacity=.46+.11*Math.sin(now*.0018);if(motes&&motes.visible&&decor.visible){const p=motes.geometry.getAttribute('position');moteData.forEach((v,i)=>p.setXYZ(i,v.x+Math.sin(now*.0008+v.phase)*.15,v.y+Math.cos(now*.001+v.phase)*.12,v.z+Math.cos(now*.0007+v.phase)*.15));p.needsUpdate=true;}}
  let builder=false,visual='adventure',weather=normalizeWeather(),dayMinute=720;let weatherKey='';
  function applyWeather(){const p=weatherProfile(weather),d=dayProfile(dayMinute),look=visualLook('adventure'),l=lightSettings('adventure',advancedLighting);scene.background.set(d.sky);if(p.sky&&p.blend)scene.background.lerp(new THREE.Color(p.sky).multiplyScalar(Math.max(.12,d.hemi*d.hemi)),p.blend);hemisphere.color.set(d.hemiColor);if(p.sky&&p.blend)hemisphere.color.lerp(new THREE.Color(p.sky),p.blend*.25);hemisphere.intensity=look.hemi*(PROFILE.safe&&!PROFILE.low?.84:1)*l.hemi*d.hemi*(.75+.25*p.light);sun.color.set(d.sunColor);sun.position.fromArray(d.position);sun.intensity=look.intensity*(PROFILE.safe&&!PROFILE.low?.96:1)*l.sun*d.sun*p.light;renderer.toneMappingExposure=look.exposure*l.exposure*d.exposure*(.88+.12*p.light);updateLightMix();}
  function setTimeOfDay(minute){const n=wrapDay(Number.isFinite(minute)?minute:720);if(n===dayMinute)return;dayMinute=n;applyWeather();if(shadows)renderer.shadowMap.needsUpdate=true;}
  function setWeather(raw){const w=normalizeWeather(raw),key=JSON.stringify(w);if(key===weatherKey)return;weatherKey=key;weather=w;applyWeather();renderer.shadowMap.needsUpdate=shadows;}
  function setVisualStyle(value){const key='adventure',look=visualLook(key),p=lightSettings(key,advancedLighting),changed=visual!==key;visual=key;scene.background.set(look.sky);scene.fog.color.set(look.fog);scene.fog.near=look.near;scene.fog.far=look.far;hemisphere.color.set(look.skyLight);hemisphere.groundColor.set(look.groundLight);hemisphere.intensity=look.hemi*(PROFILE.safe&&!PROFILE.low?.84:1)*p.hemi;sun.color.set(look.sun);sun.intensity=look.intensity*(PROFILE.safe&&!PROFILE.low?.96:1)*p.sun;sun.position.fromArray(look.position);renderer.toneMappingExposure=look.exposure*p.exposure;waterMat.color.set(look.water);foamMat.color.set(look.foam);updateLightMix();applyWeather();if(changed)refreshLightBake();renderer.shadowMap.needsUpdate=shadows;}
  function setTerrain(data){
    terrain.visible=true;
    let geo=terrain.geometry,pos=geo.getAttribute('position');
    if(pos&&pos.array.length===data.positions.length){
      pos.array.set(data.positions);pos.needsUpdate=true;
    }else{
      const next=new THREE.BufferGeometry();
      next.setAttribute('position',new THREE.BufferAttribute(data.positions,3).setUsage(THREE.DynamicDrawUsage));
      next.setAttribute('uv',new THREE.BufferAttribute(data.uvs,2));next.setIndex(new THREE.BufferAttribute(data.indices,1));
      geo.dispose();terrain.geometry=geo=next;
    }
    geo.computeVertexNormals();geo.computeBoundingSphere();
  }
  const cursorPoints=new Float32Array(64*3),cursorGeometry=new THREE.BufferGeometry();
  cursorGeometry.setAttribute('position',new THREE.BufferAttribute(cursorPoints,3));
  const cursor=new THREE.LineLoop(cursorGeometry,new THREE.LineBasicMaterial({color:'#fff4a8',depthWrite:false,depthTest:true}));
  cursor.visible=false;cursor.frustumCulled=false;cursor.renderOrder=2;scene.add(cursor);
  function setHover(hit){
    cursor.visible=!!hit;if(!hit)return;
    for(let i=0;i<64;i++){const a=i*Math.PI*2/64,x=hit.x+Math.cos(a)*hit.radius,z=hit.z+Math.sin(a)*hit.radius;cursorPoints.set([x,hit.sample(x,z)+.045,z],i*3);}
    cursorGeometry.getAttribute('position').needsUpdate=true;
  }

  // Convert the prototype's sRGB color data to linear values once per vertex.
  const srgbTable=Float32Array.from({length:256},(_,i)=>{const v=i/255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);});
  const srgb=v=>srgbTable[Math.max(0,Math.min(255,Math.round(v*255)))];
  function fill(geom,data,normalData,dynamic){
    const n=data.length/6;
    let pos=geom.getAttribute('position'),col=geom.getAttribute('color');
    if(!pos||pos.count<n){
      geom.dispose();
      const capacity=Math.max(n,Math.ceil((pos?.count||0)*1.5),Math.ceil(n*1.15),3);
      pos=new THREE.BufferAttribute(new Float32Array(capacity*3),3);
      col=new THREE.BufferAttribute(new Float32Array(capacity*3),3);
      if(dynamic){pos.setUsage(THREE.DynamicDrawUsage);col.setUsage(THREE.DynamicDrawUsage);}
      geom.setAttribute('position',pos);geom.setAttribute('color',col);
      const normals=new THREE.BufferAttribute(new Float32Array(capacity*3),3);
      if(dynamic)normals.setUsage(THREE.DynamicDrawUsage);
      geom.setAttribute('normal',normals);
    }
    const p=pos.array,c=col.array,norm=geom.getAttribute('normal');
    for(let i=0,j=0;i<data.length;i+=6,j+=3){p[j]=data[i];p[j+1]=data[i+1];p[j+2]=data[i+2];c[j]=srgb(data[i+3]);c[j+1]=srgb(data[i+4]);c[j+2]=srgb(data[i+5]);}
    // Explicit smooth ellipsoid normals; architecture retains hard edges.
    norm.array.set(normalData,0);
    if(n>0)for(const attr of [pos,col,norm]){attr.clearUpdateRanges();attr.addUpdateRange(0,n*3);attr.needsUpdate=true;}
    geom.setDrawRange(0,n);
    // Static and dynamic combined meshes deliberately skip frustum culling.
  }
  function fillUnlit(geom,data){const n=data.length/6;let pos=geom.getAttribute('position'),col=geom.getAttribute('color');if(!pos||pos.count<n){geom.dispose();const cap=Math.max(3,Math.ceil(n*1.25),Math.ceil((pos?.count||0)*1.5));pos=new THREE.BufferAttribute(new Float32Array(cap*3),3);col=new THREE.BufferAttribute(new Float32Array(cap*3),3);pos.setUsage(THREE.DynamicDrawUsage);col.setUsage(THREE.DynamicDrawUsage);geom.setAttribute('position',pos);geom.setAttribute('color',col);}for(let i=0,j=0;i<data.length;i+=6,j+=3){pos.array[j]=data[i];pos.array[j+1]=data[i+1];pos.array[j+2]=data[i+2];col.array[j]=srgb(data[i+3]);col.array[j+1]=srgb(data[i+4]);col.array[j+2]=srgb(data[i+5]);}if(n)for(const a of [pos,col]){a.clearUpdateRanges();a.addUpdateRange(0,n*3);a.needsUpdate=true;}geom.setDrawRange(0,n);}
  // Independent, exact-size GPU buffers; unchanged payload identity means no upload.
  const terrainChunks=new Map(),staticChunks=new Map();
  let chunkVisible=0,chunkHidden=new Set(),chunkCulled=new Set();
  const occlusionEnabled=new URLSearchParams(location.search).get('occlusion')!=='off'&&new URLSearchParams(location.search).get('chunks')!=='off';
  const terrainProxyCache=new WeakMap(),staticProxyCache=new WeakMap();let occlusionTerrain=null,occStats={active:false,hidden:0,ms:0,cells:0};
  const optimizeCPU=new URLSearchParams(location.search).get('cpu')!=='off',reuseMask=createMask();const chunkFrustum=new THREE.Frustum(),chunkMatrix=new THREE.Matrix4();
  function removeChunk(map,key){const old=map.get(key);if(!old)return;scene.remove(old.mesh);old.mesh.geometry.dispose();map.delete(key);}
  function syncChunks(map,list,create){
    const keys=new Set(list.map(c=>c.key));for(const key of map.keys())if(!keys.has(key))removeChunk(map,key);
    for(const c of list){if(map.get(c.key)?.data===c)continue;removeChunk(map,c.key);const mesh=create(c);if(!mesh)continue;mesh.name='chunk:'+c.key;mesh.frustumCulled=true;mesh.castShadow=shadows;mesh.receiveShadow=shadows&&!builder;scene.add(mesh);map.set(c.key,{data:c,mesh});}
  }
  function setTerrainChunks(list){
    terrain.visible=false;
    syncChunks(terrainChunks,list,c=>{const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(c.positions,3));geo.setAttribute('normal',new THREE.BufferAttribute(c.normals,3));geo.setAttribute('uv',new THREE.BufferAttribute(c.uvs,2));geo.setIndex(new THREE.BufferAttribute(c.indices,1));geo.computeBoundingSphere();return new THREE.Mesh(geo,terrainMaterial);});
    renderer.shadowMap.needsUpdate=shadows;
  }
  function groupsForChunk(entry){
    const geo=entry.mesh.geometry;geo.clearGroups();for(const g of renderGroups(entry.data.data.length/6,entry.data.ranges,chunkHidden,new Set([...chunkCulled].filter(id=>!chunkHidden.has(id)))))geo.addGroup(g.start,g.count,g.material);entry.mesh.visible=geo.groups.length>0;
  }
  function setStaticChunks(list){
    staticMesh.visible=false;
    syncChunks(staticChunks,list,c=>{if(!c.data.length)return null;const n=c.data.length/6,p=new Float32Array(n*3),col=new Float32Array(n*3);
     for(let i=0,j=0;i<c.data.length;i+=6,j+=3){p[j]=c.data[i];p[j+1]=c.data[i+1];p[j+2]=c.data[i+2];col[j]=srgb(c.data[i+3]);col[j+1]=srgb(c.data[i+4]);col[j+2]=srgb(c.data[i+5]);}
     const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(p,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.setAttribute('normal',new THREE.BufferAttribute(c.normals,3));geo.computeBoundingSphere();const mesh=new THREE.Mesh(geo,[material,fadedMaterial]);groupsForChunk({mesh,data:c});return mesh;});
    renderer.shadowMap.needsUpdate=shadows;
  }
  function setChunkHidden(next){
    const changed=new Set([...chunkHidden,...next].filter(id=>chunkHidden.has(id)!==next.has(id)));chunkHidden=next;
    if(changed.size)for(const entry of staticChunks.values())if(entry.data.ranges.some(r=>changed.has(r.id)))groupsForChunk(entry);
  }
  function setChunkCulled(next){
    const changed=new Set([...chunkCulled,...next].filter(id=>chunkCulled.has(id)!==next.has(id)));chunkCulled=next;
    if(changed.size)for(const entry of staticChunks.values())if(entry.data.ranges.some(r=>changed.has(r.id)))groupsForChunk(entry);
    worldAssets.setCulled(next);
  }
  function setOcclusionTerrain(info){occlusionTerrain=info;}
  function safeTerrainEye(eye){
    const t=occlusionTerrain;if(!t)return false;const [x,y,z]=eye;if(x<t.min+.3||x>t.max-.3||z<t.min+.3||z>t.max-.3)return false;
    const i=Math.floor((x-t.min)/t.step),j=Math.floor((z-t.min)/t.step);
    for(let b=Math.max(0,j-1);b<=Math.min(t.res-1,j+2);b++)for(let a=Math.max(0,i-1);a<=Math.min(t.res-1,i+2);a++)if(y<=t.heights[b*t.res+a]/100+.12)return false;
    return true;
  }
  function runOcclusion(cam){
    if(!occlusionEnabled||builder||shadows||!terrainChunks.size){setChunkCulled(new Set());occStats={active:false,hidden:0,ms:0,cells:0};return;}
    const start=performance.now(),mask=optimizeCPU?reuseMask:createMask(),next=new Set(),proxies=[],targets=[];mask.depth.fill(Infinity);
    if(optimizeCPU&&![...staticChunks.values()].some(({data})=>data.ranges.some(r=>TARGETS.has(r.kind)&&!chunkHidden.has(r.id)))){setChunkCulled(next);occStats={active:true,hidden:0,ms:0,cells:0};return;}
    const dist=(lo,hi)=>Math.hypot(...lo.map((x,i)=>(x+hi[i])/2-cam.eye[i]));
    // Terrain interior is guaranteed below the drawn heightfield; do not use when lens is outside/under it.
    if(safeTerrainEye(cam.eye))for(const {data} of terrainChunks.values()){
      let boxes=terrainProxyCache.get(data);if(!boxes){boxes=terrainBoxes(data);terrainProxyCache.set(data,boxes);}
      for(const b of boxes)proxies.push({...b,d:dist(b.lo,b.hi)});
    }
    proxies.sort((a,b)=>a.d-b.d);
    for(const b of proxies.slice(0,40)){if(performance.now()-start>2.5)break;addBox(mask,cam,b.lo,b.hi);}
    const blockers=[];
    for(const {data} of staticChunks.values())for(const r of data.ranges){
      if(chunkHidden.has(r.id))continue;
      if(TARGETS.has(r.kind))targets.push(r);
      if(!r.imported&&r.count&&BLOCKERS.has(r.kind))blockers.push({r,data,d:dist(r.lo,r.hi)});
    }
    blockers.sort((a,b)=>a.d-b.d);
    for(const {r,data} of blockers.slice(0,6)){
      if(performance.now()-start>3.5)break;let cache=staticProxyCache.get(data);if(!cache){cache=new Map();staticProxyCache.set(data,cache);}let list=cache.get(r.id);
      if(!list){list=largestTriangles(Math.floor(r.count/3),i=>Array.from({length:3},(_,j)=>Array.from(data.data.subarray((r.start+i*3+j)*6,(r.start+i*3+j)*6+3))),48);cache.set(r.id,list);}
      for(const tri of list){if(performance.now()-start>3.5)break;addTriangle(mask,cam,tri,true);}
    }
    if(performance.now()-start<3.5)for(const t of worldAssets.occluderTriangles(cam.eye,chunkHidden,96)){if(performance.now()-start>5)break;addTriangle(mask,cam,t.points,t.doubleSided);}
    // No stale result: recompute with current camera; fail open for untested targets.
    // Nearest bounds include a small safety margin, plus the full original model bounds.
    for(const r of targets.slice(0,120)){if(performance.now()-start>6)break;const lo=r.lo.map(v=>v-.035),hi=r.hi.map(v=>v+.035);if(hiddenBox(mask,cam,lo,hi))next.add(r.id);}
    setChunkCulled(next);occStats={active:true,hidden:next.size,ms:Math.round((performance.now()-start)*100)/100,cells:mask.depth.reduce((n,x)=>n+Number.isFinite(x),0)};
  }
  function updateChunkShadows(){for(const map of [terrainChunks,staticChunks])for(const {mesh} of map.values()){mesh.castShadow=shadows;mesh.receiveShadow=shadows&&!builder;}}
  const ghostMaterial=new THREE.MeshBasicMaterial({color:'#86ffd0',transparent:true,opacity:.43,depthWrite:false,side:THREE.DoubleSide});
  const ghost=new THREE.Mesh(new THREE.BufferGeometry(),ghostMaterial);ghost.visible=false;ghost.renderOrder=5;scene.add(ghost);
  const selectBox=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1,1,1)),new THREE.LineBasicMaterial({color:'#ffde72',depthWrite:false}));
  selectBox.visible=false;selectBox.renderOrder=4;scene.add(selectBox);
  function setPreview(data,normals,valid=true){if(!data){ghost.visible=false;return;}fill(ghost.geometry,data,normals,true);ghostMaterial.color.set(valid?'#86ffd0':'#ff6767');ghost.visible=true;ghost.frustumCulled=false;}
  function setSelection(o){selectBox.visible=!!o;if(!o)return;selectBox.position.set(o.x,o.y+o.dims[2]*o.scale/2,o.z);selectBox.rotation.y=o.rotation*Math.PI/180;selectBox.scale.set(o.dims[0]*2*o.scale,o.dims[2]*o.scale,o.dims[1]*2*o.scale);}
  movingMesh.frustumCulled=false;
  let width=0,height=0,projectionAspect=0,projectionFov=0,projectionFar=0,lastVisualTime=null;
  return {
    setTerrain,setTerrainChunks,setStaticChunks,setChunkHidden,setOcclusionTerrain,setLightingWorld,setAdaptiveQuality,setPaint,setWeather,setTimeOfDay,setHover,setPreview,setSelection,setEnvironment,setVisualStyle,
    prepareAssets(items,callback){assetReady=callback;worldAssets.prepare(items);slimes.prepare(items);},beginLevel(items,callback){assetReady=callback;worldAssets.beginLevel(items);slimes.begin(items);},endLevel(){worldAssets.endLevel();slimes.end();},levelStatus(){const a=worldAssets.levelStatus(),s=slimes.status();return {total:a.total+s.total,done:a.done+s.done,failed:[...a.failed,...s.failed],ready:a.ready&&s.ready};},hasSlime:slimes.has,prepareSlime:slimes.prepare,setSlimes:slimes.setItems,heroLoadStatus:()=>characters.getStatus?.()||null,hasAsset:worldAssets.has,assetExtent:worldAssets.extent,setAssetStatic:worldAssets.setStatic,setAssetHidden:worldAssets.setHidden,setAssetCrystals:worldAssets.setCrystals,setEnvironmentQuality(v){environmentQuality=v;},setReducedMotion(v){reducedMotion=!!v;lastVisualTime=null;},setShadows(v){shadows=shadowAllowed&&!!v;renderer.shadowMap.enabled=shadows;sun.castShadow=shadows;worldAssets.setShadows(shadows);terrain.receiveShadow=shadows&&!builder;staticMesh.receiveShadow=shadows&&!builder;movingMesh.receiveShadow=shadows&&!builder;updateChunkShadows();updateLightMix();renderer.shadowMap.needsUpdate=shadows;},setDressingVisible(v){decor.visible=v;},showPreview(value){ghost.visible=value;},
    setHero(state){characters.update(state);const s=state&&contactShadow(state.y,state.groundY,state.world?.heroScale||.5);contactMesh.visible=!!s&&s.opacity>0&&visual!=='classic'&&(!shadows||builder);if(contactMesh.visible){contactMesh.position.set(state.x,s.y,state.z);contactMesh.scale.set(s.size,s.size,1);contactMat.opacity=s.opacity;}},
    getDiagnostics(){return {adaptive:{tier:adaptiveTier?.tier??null,vegetation:adaptiveEnv?(adaptiveTier?.vegetation??1):1,lod:adaptiveTier?.lod??1},lighting:{active:advancedLighting&&visual!=='classic',bakes:lightBakeCount,...lightStats,bytes:lightStats.res*lightStats.res*4},occlusion:occStats,chunks:{terrain:terrainChunks.size,static:staticChunks.size,visible:chunkVisible},character:characters.getStatus?.()||null,assets:worldAssets.diagnostics(),slime:slimes.diagnostics(),visual,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,gpuTextures:renderer.info.memory.textures,gpuGeometries:renderer.info.memory.geometries};},
    setBuild(value){builder=value;renderer.shadowMap.autoUpdate=!value;renderer.shadowMap.needsUpdate=!value;terrain.receiveShadow=shadows&&!builder;staticMesh.receiveShadow=shadows&&!builder;movingMesh.receiveShadow=shadows&&!builder;updateChunkShadows();updateLightMix();},
    setStatic(data,normals){staticMesh.visible=true;fill(staticMesh.geometry,data,normals,false);staticMesh.geometry.clearGroups();staticMesh.geometry.addGroup(0,data.length/6,0);renderer.shadowMap.needsUpdate=true;},
    setStaticVisibility(groups){const geo=staticMesh.geometry;geo.clearGroups();for(const g of groups)geo.addGroup(g.start,g.count,g.material);},
    setDynamic(data,normals){fill(movingMesh.geometry,data,normals,true);},
    setSlimeTrail(data,normals){slimeTrailMesh.visible=data.length>0;if(data.length)fillUnlit(slimeTrailMesh.geometry,data);else slimeTrailMesh.geometry.setDrawRange(0,0);},
    setSlimeProjectiles(data,normals){slimeProjectileMesh.visible=data.length>0;if(data.length)fillUnlit(slimeProjectileMesh.geometry,data);else slimeProjectileMesh.geometry.setDrawRange(0,0);},
    draw(cam,w,h,now=0){
      if(w!==width||h!==height){renderer.setSize(w,h,false);width=w;height=h;}
      camera.position.fromArray(cam.eye);
      camera.up.set(0,1,0);
      camera.lookAt(cam.eye[0]+cam.F[0],cam.eye[1]+cam.F[1],cam.eye[2]+cam.F[2]);
      const aspect=w/h,fov=THREE.MathUtils.radToDeg(2*Math.atan(1/cam.focal));
      const far=Number.isFinite(cam.far)?cam.far:140;
      if(aspect!==projectionAspect||fov!==projectionFov||far!==projectionFar){camera.aspect=projectionAspect=aspect;camera.fov=projectionFov=fov;camera.far=projectionFar=far;camera.updateProjectionMatrix();}
      // Match the distant fog to the sky so geometry fades away before the far plane.
      const look=visualLook(visual),short=Number.isFinite(cam.fogFar);
      const fog=weatherFog(short?cam.fogNear:look.near,short?cam.fogFar:look.far,weather);scene.fog.near=fog.near;scene.fog.far=fog.far;
      scene.fog.color.copy(scene.background);
      const visualTime=reducedMotion?0:now;if(visualTime!==lastVisualTime){lastVisualTime=visualTime;textures.water.offset.set((visualTime*.000025)%1,(visualTime*.000012)%1);updateDressing(visualTime);}
      worldAssets.updateView(cam,now,builder,visualTime);slimes.update(cam,now,reducedMotion);
      runOcclusion(cam);
      camera.updateMatrixWorld();chunkFrustum.setFromProjectionMatrix(chunkMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));chunkVisible=0;for(const map of [terrainChunks,staticChunks])for(const {mesh} of map.values())if(chunkFrustum.intersectsObject(mesh))chunkVisible++;
      renderer.render(scene,camera);
    }
  };
}
