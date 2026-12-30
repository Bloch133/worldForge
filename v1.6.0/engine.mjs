// WorldForge 1.6.0: continuous heightfield renderer. World state and physics stay independent.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';
import {createCharacters} from './characters.mjs';

export function create(canvas){
  const mobile=matchMedia('(pointer:coarse)').matches;
  const quality=new URLSearchParams(location.search).get('quality');
  const shadows=quality!=='low';
  const renderer=new THREE.WebGLRenderer({canvas,antialias:!mobile,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(1);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.04;
  renderer.shadowMap.enabled=shadows;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#a9def8');
  scene.fog=new THREE.Fog('#a9def8',31,95);
  const camera=new THREE.PerspectiveCamera(42,1,.45,140);
  scene.add(new THREE.HemisphereLight('#e5f4ff','#a2ad80',2.2));
  const sun=new THREE.DirectionalLight('#fff0d3',2.65);
  sun.position.set(-16,30,19);sun.target.position.set(0,0,0);
  sun.castShadow=shadows;
  const res=mobile?1024:2048;
  sun.shadow.mapSize.set(res,res);
  Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:75});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-0.0004;sun.shadow.normalBias=.045;
  scene.add(sun,sun.target);
  const characters=createCharacters(THREE,scene,shadows);
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88,metalness:0,side:THREE.DoubleSide});
  const staticMesh=new THREE.Mesh(new THREE.BufferGeometry(),material);
  const movingMesh=new THREE.Mesh(new THREE.BufferGeometry(),material);
  for(const m of [staticMesh,movingMesh]){m.castShadow=shadows;m.receiveShadow=shadows;scene.add(m);}
  // Each surface uses a single opaque material. Texture detail is painted into it,
  // not rendered as competing planes. Deterministic generated textures need no downloads.
  function makeTexture(kind){
    const c=document.createElement('canvas');c.width=c.height=128;
    const g=c.getContext('2d');let seed=173+kind.charCodeAt(0)*31;
    const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const palette={grass:['#79b84d','#92ca5b','#609d3e'],dirt:['#ce9e6d','#e2b580','#a97b52'],sand:['#edd399','#f5e1b5','#d8b67e'],stone:['#a7afbd','#d0d5df','#7c8798'],water:['#36add9','#78daf2','#238fc7'],snow:['#e7f2f8','#f9fdff','#bacfdc']};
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
  const groundKinds=['grass','dirt','sand','stone','water','snow'];
  const textures=Object.fromEntries(groundKinds.map(k=>[k,makeTexture(k)]));
  // One indexed surface, smooth shared vertex normals and a single opaque material.
  // Subtle neutral texture detail is multiplied with blended material vertex colors.
  const detailCanvas=document.createElement('canvas');detailCanvas.width=detailCanvas.height=128;
  const dg=detailCanvas.getContext('2d');dg.fillStyle='#eeeeee';dg.fillRect(0,0,128,128);
  let seed=8123;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<1100;i++){dg.globalAlpha=.12+rand()*.16;dg.fillStyle=i%2?'#ffffff':'#c7c7c7';dg.beginPath();dg.ellipse(rand()*128,rand()*128,1+rand()*2,1+rand()*3,rand()*Math.PI,0,Math.PI*2);dg.fill();}dg.globalAlpha=1;
  const detail=new THREE.CanvasTexture(detailCanvas);detail.colorSpace=THREE.SRGBColorSpace;detail.wrapS=detail.wrapT=THREE.RepeatWrapping;
  detail.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const terrainMaterial=new THREE.MeshStandardMaterial({vertexColors:true,map:detail,roughness:.94,side:THREE.FrontSide});
  const terrain=new THREE.Mesh(new THREE.BufferGeometry(),terrainMaterial);terrain.castShadow=shadows;terrain.receiveShadow=shadows;scene.add(terrain);
  const waterGeo=new THREE.PlaneGeometry(120,120);waterGeo.rotateX(-Math.PI/2);
  const uv=waterGeo.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*60,uv.getY(i)*60);
  const waterMat=new THREE.MeshStandardMaterial({map:textures.water,roughness:.35,metalness:0,depthWrite:true});
  const water=new THREE.Mesh(waterGeo,waterMat);water.position.y=-.549;water.receiveShadow=false;scene.add(water);
  let builder=false;
  function setTerrain(data){
    const geo=new THREE.BufferGeometry(),linear=new Float32Array(data.colors.length);
    for(let i=0;i<linear.length;i++)linear[i]=srgb(data.colors[i]);
    geo.setAttribute('position',new THREE.BufferAttribute(data.positions,3));
    geo.setAttribute('color',new THREE.BufferAttribute(linear,3));
    geo.setAttribute('uv',new THREE.BufferAttribute(data.uvs,2));
    geo.setIndex(new THREE.BufferAttribute(data.indices,1));
    geo.computeVertexNormals();geo.computeBoundingSphere();terrain.geometry.dispose();terrain.geometry=geo;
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
  const srgb=v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);
  function fill(geom,data,normalData,dynamic){
    const n=data.length/6;
    let pos=geom.getAttribute('position'),col=geom.getAttribute('color');
    if(!pos||pos.count<n||!dynamic){
      geom.dispose();
      const capacity=dynamic?Math.max(n,Math.ceil(n*1.25),3):n;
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
    pos.needsUpdate=col.needsUpdate=norm.needsUpdate=true;
    geom.setDrawRange(0,n);
    if(!dynamic)geom.computeBoundingSphere();
  }
  movingMesh.frustumCulled=false;
  let width=0,height=0;
  return {
    setTerrain,setHover,
    setHero(state){characters.update(state);},
    setBuild(value){builder=value;terrain.receiveShadow=shadows&&!builder;staticMesh.receiveShadow=shadows&&!builder;movingMesh.receiveShadow=shadows&&!builder;},
    setStatic(data,normals){fill(staticMesh.geometry,data,normals,false);},
    setDynamic(data,normals){fill(movingMesh.geometry,data,normals,true);},
    draw(cam,w,h,now=0){
      if(w!==width||h!==height){renderer.setSize(w,h,false);width=w;height=h;}
      camera.position.fromArray(cam.eye);
      camera.up.set(0,1,0);
      camera.lookAt(cam.eye[0]+cam.F[0],cam.eye[1]+cam.F[1],cam.eye[2]+cam.F[2]);
      camera.aspect=w/h;
      camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(1/cam.focal));
      camera.updateProjectionMatrix();
      textures.water.offset.set((now*.000025)%1,(now*.000012)%1);
      renderer.render(scene,camera);
    }
  };
}
