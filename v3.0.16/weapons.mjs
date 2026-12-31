// Original WorldForge Ruby Adventurer equipment. Independent of combat rules.
const LOADER='https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/GLTFLoader.js';
const assets=new Map();
export function equippedWeapon(s){return s?.mode==='build'?'hammer':s?.weapon==='hammer'||s?.weapon==='sword'?s.weapon:null;}
function loadWeapon(kind){
 if(!assets.has(kind)){
  const request=import(LOADER).then(({GLTFLoader})=>new GLTFLoader().loadAsync(new URL('../v2.1.13/assets/weapons/ruby-'+kind+'.glb',import.meta.url).href)).then(gltf=>{if(!gltf?.scene)throw Error('Missing weapon scene');return gltf.scene;});
  assets.set(kind,request);
  request.catch(()=>{if(assets.get(kind)===request)assets.delete(kind);});
 }
 return assets.get(kind);
}
function fallback(T,kind,shadows){
 const g=new T.Group(),steel=new T.MeshStandardMaterial({color:0xc2cfdf,roughness:.36,metalness:.25}),gold=new T.MeshStandardMaterial({color:0xd9a03c,roughness:.42,metalness:.3}),leather=new T.MeshStandardMaterial({color:0x754221,roughness:.86}),ruby=new T.MeshStandardMaterial({color:0xb91330,roughness:.25});
 function add(geo,mat,x,y,z){const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.castShadow=shadows;g.add(mesh);return mesh;}
 add(new T.CylinderGeometry(.039,.039,kind==='sword'?.264:.43,10),leather,0,kind==='sword'?-.008:.075,0);
 add(new T.DodecahedronGeometry(.055,0),gold,0,-.165,0);
 if(kind==='sword'){
  add(new T.BoxGeometry(.37,.065,.085),gold,0,.15,0);
  add(new T.BoxGeometry(.17,.49,.05),steel,0,.42,0);
  const tip=add(new T.ConeGeometry(.085,.20,4),steel,0,.765,0);tip.scale.z=.35;
  add(new T.OctahedronGeometry(.042),ruby,0,.15,.046);
 }else{
  add(new T.BoxGeometry(.49,.24,.21),steel,0,.407,0);
  add(new T.BoxGeometry(.058,.25,.23),gold,0,.407,0);
  add(new T.OctahedronGeometry(.055),ruby,0,.407,.124);
 }
 return g;
}
export function createWeaponSet(T,parent,shadows,{position=[0,-.075,.006],rotation=[Math.PI/2,Math.PI/2,0],scale=1,silent=false}={}){
 const socket=new T.Group();socket.name='WF_RightHand_WeaponSocket';socket.position.set(...position);socket.rotation.set(...rotation);socket.scale.setScalar(scale);parent.add(socket);
 const slots={},status={sword:'loading',hammer:'loading'};
 for(const kind of ['sword','hammer']){
  const slot=new T.Group();slot.name='WF_Equipment_'+kind;slot.visible=false;socket.add(slot);slots[kind]=slot;
  const proxy=fallback(T,kind,shadows);slot.add(proxy);
  loadWeapon(kind).then(source=>{
   const model=source.clone(true);model.name='Ruby_'+kind;model.traverse(o=>{if(o.isMesh){o.castShadow=!!shadows;o.receiveShadow=false;}});
   slot.add(model);slot.remove(proxy);
   const mats=new Set();proxy.traverse(o=>{if(o.isMesh){o.geometry.dispose();mats.add(o.material);}});for(const mat of mats)mat.dispose();
   status[kind]='ready';
  }).catch(err=>{status[kind]='fallback';if(!silent)console.warn('[WorldForge weapon]',kind,err);});
 }
 function update(s){socket.visible=!!s;if(!s)return;const kind=equippedWeapon(s);for(const k of Object.keys(slots))slots[k].visible=k===kind;}
 return {update,getStatus:()=>({...status}),socket};
}
