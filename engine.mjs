// WorldForge 1.3: Three.js adapter. World state and physics stay independent.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';

export function create(canvas){
  const mobile=matchMedia('(pointer:coarse)').matches;
  const quality=new URLSearchParams(location.search).get('quality');
  const shadows=quality!=='low';
  const renderer=new THREE.WebGLRenderer({canvas,antialias:!mobile,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(1);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.15;
  renderer.shadowMap.enabled=shadows;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#a9def8');
  scene.fog=new THREE.Fog('#a9def8',31,95);
  const camera=new THREE.PerspectiveCamera(42,1,.1,140);
  scene.add(new THREE.HemisphereLight('#e5f4ff','#a2ad80',2.2));
  const sun=new THREE.DirectionalLight('#fff0d3',2.65);
  sun.position.set(-16,30,19);sun.target.position.set(0,0,0);
  sun.castShadow=shadows;
  const res=mobile?1024:2048;
  sun.shadow.mapSize.set(res,res);
  Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:75});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-0.00015;sun.shadow.normalBias=.018;
  scene.add(sun,sun.target);
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88,metalness:0,side:THREE.DoubleSide});
  const staticMesh=new THREE.Mesh(new THREE.BufferGeometry(),material);
  const movingMesh=new THREE.Mesh(new THREE.BufferGeometry(),material);
  for(const m of [staticMesh,movingMesh]){m.castShadow=shadows;m.receiveShadow=shadows;scene.add(m);}
  // Convert the prototype's sRGB color data to linear values once per vertex.
  const srgb=v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);
  function fill(geom,data,dynamic){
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
    // Flat normals for architecture, with higher-resolution rounded shapes from the game.
    const a=norm.array;
    for(let j=0;j<n*3;j+=9){const ux=p[j+3]-p[j],uy=p[j+4]-p[j+1],uz=p[j+5]-p[j+2],vx=p[j+6]-p[j],vy=p[j+7]-p[j+1],vz=p[j+8]-p[j+2];let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;const l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l;for(let k=0;k<9;k+=3){a[j+k]=x;a[j+k+1]=y;a[j+k+2]=z;}}
    pos.needsUpdate=col.needsUpdate=norm.needsUpdate=true;
    geom.setDrawRange(0,n);
    if(!dynamic)geom.computeBoundingSphere();
  }
  movingMesh.frustumCulled=false;
  let width=0,height=0;
  return {
    setStatic(data){fill(staticMesh.geometry,data,false);},
    setDynamic(data){fill(movingMesh.geometry,data,true);},
    draw(cam,w,h){
      if(w!==width||h!==height){renderer.setSize(w,h,false);width=w;height=h;}
      camera.position.fromArray(cam.eye);
      camera.up.set(0,1,0);
      camera.lookAt(cam.eye[0]+cam.F[0],cam.eye[1]+cam.F[1],cam.eye[2]+cam.F[2]);
      camera.aspect=w/h;
      camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(1/cam.focal));
      camera.updateProjectionMatrix();
      renderer.render(scene,camera);
    }
  };
}
