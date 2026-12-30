// WorldForge 2.2.0: original stylized mesh kits, shared geometry and pooled actor roots.
// Each rigid joint is one vertex-colored mesh, not a draw call per ornament.
export const MODEL_KEYS=['npc-guide','npc-merchant','npc-ranger','enemy-slime','enemy-hunter','enemy-guardian','chest'];
export function modelKey(kind,style){const k=kind==='chest'?'chest':kind+'-'+style;return MODEL_KEYS.includes(k)?k:null;}
export function actorPose(key,{now=0,moving=false,windup=0,recover=false,open=false}={}){
 const t=now*.009,w=moving?Math.sin(t)*.48:Math.sin(t*.38)*.035;
 const p={body:0,armL:-w,armR:w,legL:w,legR:-w,head:Math.sin(t*.28)*.035,lid:open?-1.48:0,squash:1};
 if(key==='enemy-slime'){p.squash=1+Math.sin(t)*.06-windup*.19;p.body=moving?Math.sin(t)*.025:0;}
 else if(key.startsWith('enemy-')){p.armL-=windup*.95;p.armR-=windup*.95;p.head+=windup*.12;p.body=windup*.04+(moving?Math.abs(Math.sin(t))*.023:0);if(recover){p.armL+=.15;p.armR+=.15;}}
 else if(key.startsWith('npc-'))p.body=moving?Math.abs(Math.sin(t))*.012:0;
 return p;
}
export function createNextActors(THREE,scene){
 const root=new THREE.Group();root.name='WorldForge Next Generation actors';scene.add(root);
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:0});
 const flashMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,emissive:'#ff583b',emissiveIntensity:.37});
 const alertMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,emissive:'#f09935',emissiveIntensity:.22});
 const primitives={sphere:new THREE.SphereGeometry(1,12,8),box:new THREE.BoxGeometry(1,1,1),cylinder:new THREE.CylinderGeometry(.5,.5,1,10),cone:new THREE.ConeGeometry(.5,1,10),gem:new THREE.OctahedronGeometry(1),torus:new THREE.TorusGeometry(1,.17,6,12)};
 const templates=new Map(),active=new Map(),pool=new Map();
 let created=0,reused=0;
 const vec=new THREE.Vector3(),normal=new THREE.Vector3(),transform=new THREE.Object3D(),normalMatrix=new THREE.Matrix3(),color=new THREE.Color();
 function part(shape,x,y,z,sx,sy,sz,col,rx=0,ry=0,rz=0){return {shape,x,y,z,sx,sy,sz,col,rx,ry,rz};}
 const S=part;
 function merged(parts){
  const pos=[],nor=[],colors=[];
  for(const p of parts){
   const source=primitives[p.shape],a=source.attributes.position,n=source.attributes.normal,idx=source.index;
   transform.position.set(p.x,p.y,p.z);transform.rotation.set(p.rx,p.ry,p.rz);transform.scale.set(p.sx,p.sy,p.sz);transform.updateMatrix();normalMatrix.getNormalMatrix(transform.matrix);color.set('#'+p.col);
   for(let j=0;j<(idx?.count||a.count);j++){const i=idx?idx.getX(j):j;vec.fromBufferAttribute(a,i).applyMatrix4(transform.matrix);normal.fromBufferAttribute(n,i).applyMatrix3(normalMatrix).normalize();pos.push(vec.x,vec.y,vec.z);nor.push(normal.x,normal.y,normal.z);colors.push(color.r,color.g,color.b);}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeBoundingSphere();return geo;
 }
 function kit(key){
  const joints=[];const joint=(name,pivot,parts)=>joints.push({name,pivot,geo:merged(parts)});
  if(key.startsWith('npc-')){
   const style=key.slice(4),p=({guide:['356c9d','6fa4c4','e7bd72','77503a','efc49a'],merchant:['79508f','b280ba','eec17b','a87442','dba77d'],ranger:['3b7751','77a96b','d7dc92','493d35','bd8a64']})[style];
   const [coat,light,trim,hair,skin]=p;
   joint('body',[0,.36,0],[S('sphere',0,0,0,.153,.185,.122,coat),S('box',0,-.116,0,.264,.05,.22,'624331'),S('box',0,-.115,.119,.076,.056,.025,trim),S('box',-.069,.026,.110,.036,.16,.026,light,0,0,-.23),S('box',.069,.026,.110,.036,.16,.026,light,0,0,.23),S('sphere',0,.136,0,.116,.044,.116,trim),S('box',0,-.02,-.133,.20,.21,.10,'91623d'),S('box',0,.056,-.174,.21,.043,.045,trim)]);
   for(const a of [-1,1]){
    joint(a<0?'legL':'legR',[a*.073,.232,0],[S('cylinder',0,-.080,0,.104,.17,.104,'46526d'),S('sphere',0,-.185,.032,.069,.049,.10,'674332'),S('box',0,-.203,.031,.13,.025,.17,'3e3341')]);
    joint(a<0?'armL':'armR',[a*.143,.47,0],[S('sphere',a*.018,-.015,0,.074,.071,.071,light),S('cylinder',a*.029,-.10,0,.091,.143,.091,coat,0,0,a*.12),S('cylinder',a*.032,-.174,0,.103,.043,.103,trim),S('sphere',a*.033,-.211,.008,.049,.052,.044,skin)]);
   }
   const head=[S('sphere',0,0,0,.149,.164,.143,skin),S('sphere',0,.089,-.025,.155,.091,.15,hair),S('sphere',0,-.02,.141,.029,.026,.031,skin),S('box',0,-.071,.133,.049,.009,.014,'865041')];
   for(const a of [-1,1])head.push(S('sphere',a*.15,-.005,0,.032,.052,.034,skin),S('sphere',a*.055,.018,.131,.026,.031,.018,'fff2dc'),S('sphere',a*.055,.018,.147,.014,.021,.009,'293b4b'),S('sphere',a*.050,.027,.154,.006,.007,.004,'ffffff'),S('box',a*.057,.058,.134,.060,.014,.016,hair,0,0,a*.1));
   if(style==='merchant')head.push(S('cylinder',0,.14,0,.365,.035,.32,coat),S('sphere',0,.18,0,.134,.074,.132,light),S('cylinder',0,.14,0,.27,.038,.27,trim));
   if(style==='ranger')head.push(S('cone',0,.17,-.014,.32,.22,.29,coat,0,0,-.12),S('gem',.115,.20,-.025,.026,.11,.029,trim,0,0,-.45));
   if(style==='guide')head.push(S('sphere',-.048,.12,.069,.095,.073,.085,hair,0,0,.3));
   joint('head',[0,.63,0],head);
  }else if(key==='enemy-slime'){
   const parts=[S('sphere',0,.28,0,.29,.28,.27,'8b58c5'),S('sphere',-.115,.39,.07,.111,.084,.084,'b890e4'),S('sphere',.145,.13,.07,.11,.095,.12,'7047ab'),S('sphere',-.18,.10,.01,.10,.084,.12,'7047ab')];
   for(const a of [-1,1])parts.push(S('sphere',a*.10,.34,.23,.053,.066,.037,'f7e9d8'),S('sphere',a*.10,.34,.263,.025,.038,.012,'352748'),S('sphere',a*.094,.36,.274,.009,.012,.006,'ffffff'));
   parts.push(S('sphere',0,.245,.253,.057,.024,.018,'553477'));joint('body',[0,0,0],parts);
  }else if(key==='enemy-hunter'){
   joint('body',[0,.29,0],[S('sphere',0,0,0,.205,.215,.19,'3a9369'),S('sphere',0,-.02,.13,.143,.15,.084,'ddcc91'),S('box',0,-.085,.129,.15,.037,.036,'9e8957')]);
   for(const a of [-1,1]){
    joint(a<0?'legL':'legR',[a*.115,.17,0],[S('sphere',0,-.052,0,.097,.097,.092,'327653'),S('sphere',0,-.121,.065,.104,.054,.123,'285a48')]);
    joint(a<0?'armL':'armR',[a*.18,.36,0],[S('sphere',a*.015,-.09,.025,.071,.127,.072,'53ad7d'),S('sphere',a*.026,-.197,.05,.079,.062,.081,'2d7554')]);
   }
   const head=[S('sphere',0,0,.02,.181,.164,.175,'53ad7d'),S('sphere',0,-.061,.158,.102,.069,.065,'98cc8a'),S('sphere',0,-.034,.215,.045,.03,.021,'324a40')];
   for(const a of [-1,1])head.push(S('cone',a*.115,.148,-.018,.12,.19,.105,'8ace91',0,0,-a*.30),S('sphere',a*.072,.016,.167,.041,.049,.027,'f3f5c7'),S('sphere',a*.072,.016,.189,.019,.027,.012,'29433a'),S('box',a*.075,.065,.167,.077,.016,.023,'32694e',0,0,a*.2));
   joint('head',[0,.49,.032],head);
  }else if(key==='enemy-guardian'){
   joint('body',[0,.33,0],[S('box',0,0,0,.40,.34,.33,'687d9b'),S('sphere',0,.06,0,.235,.20,.192,'889bb6'),S('box',0,-.04,.177,.23,.22,.055,'425774'),S('gem',0,-.025,.22,.075,.105,.041,'60dce7'),S('box',0,-.157,0,.36,.07,.32,'536783')]);
   for(const a of [-1,1]){
    joint(a<0?'legL':'legR',[a*.128,.19,0],[S('box',0,-.06,0,.175,.16,.18,'657991'),S('box',0,-.145,.035,.207,.09,.24,'425671')]);
    joint(a<0?'armL':'armR',[a*.237,.435,0],[S('sphere',a*.017,0,0,.132,.115,.12,'a2b3c8'),S('box',a*.04,-.134,.015,.19,.19,.19,'778ba7'),S('box',a*.04,-.249,.035,.203,.11,.23,'4b617e'),S('gem',a*.04,-.153,.117,.037,.061,.019,'65dce8')]);
   }
   joint('head',[0,.59,0],[S('sphere',0,0,0,.184,.128,.166,'a2b3c8'),S('box',0,-.022,.135,.27,.072,.062,'344b68'),S('box',-.071,-.014,.174,.064,.03,.018,'7ce7f1'),S('box',.071,-.014,.174,.064,.03,.018,'7ce7f1'),S('gem',0,.079,.148,.037,.046,.023,'e2bf76')]);
  }else{
   const body=[S('box',0,.16,0,.56,.27,.39,'88502d'),S('box',0,.29,0,.61,.055,.43,'cb9950'),S('box',0,.035,0,.61,.055,.43,'bb8541'),S('box',0,.286,0,.48,.012,.32,'4d332c')];
   for(const a of [-1,1]){body.push(S('box',a*.235,.16,.205,.069,.26,.035,'b58a54'),S('box',a*.286,.16,0,.035,.26,.41,'8b714e'));for(const y of [.07,.24])body.push(S('sphere',a*.235,y,.232,.021,.021,.012,'f2d18a'));}
   for(const y of [.104,.19])body.push(S('box',0,y,.198,.39,.012,.009,'5d3b2b'));
   body.push(S('box',0,.212,.233,.126,.118,.043,'e1bc6e'),S('sphere',0,.207,.259,.023,.032,.011,'3e3030'));joint('body',[0,0,0],body);
   const lid=[S('box',0,.044,.195,.60,.09,.43,'aa713d'),S('sphere',0,.075,.195,.30,.103,.205,'c58c4d'),S('box',0,.011,.401,.61,.032,.036,'e4b86e')];for(const a of [-1,1])lid.push(S('box',a*.235,.063,.20,.065,.155,.424,'c5a065'));
   joint('lid',[0,.323,-.20],lid);
  }
  return joints;
 }
 function template(key){if(!templates.has(key))templates.set(key,kit(key));return templates.get(key);}
 function acquire(key){const bucket=pool.get(key),old=bucket?.pop();if(old){reused++;return old;}const group=new THREE.Group(),joints={};for(const j of template(key)){const mesh=new THREE.Mesh(j.geo,material);mesh.position.fromArray(j.pivot);mesh.userData.restY=j.pivot[1];group.add(mesh);joints[j.name]=mesh;}created++;return {key,group,joints};}
 function release(id,a){root.remove(a.group);active.delete(id);if(!pool.has(a.key))pool.set(a.key,[]);const b=pool.get(a.key);if(b.length<8)b.push(a);}
 function update(items,now){
  const ids=new Set(items.map(o=>o.id));for(const [id,a] of active)if(!ids.has(id))release(id,a);
  for(const o of items){const key=modelKey(o.kind,o.style);if(!key)continue;let a=active.get(o.id);if(a&&a.key!==key){release(o.id,a);a=null;}if(!a){a=acquire(key);active.set(o.id,a);root.add(a.group);}
   a.group.position.set(o.x,o.y,o.z);a.group.rotation.y=o.rotation*Math.PI/180;a.group.scale.setScalar(o.scale);
   const p=actorPose(key,{now,moving:o.moving,windup:o.windup,recover:o.recover,open:o.open});
   for(const [name,m] of Object.entries(a.joints)){m.rotation.set(0,0,0);m.scale.set(1,1,1);m.position.y=m.userData.restY+(name==='lid'?0:p.body);m.material=o.flash?flashMaterial:o.windup>0?alertMaterial:material;if(name==='lid')m.rotation.x=p.lid;else if(name==='head')m.rotation.y=p.head;else if(name==='body'&&key==='enemy-slime')m.scale.set(1/Math.sqrt(p.squash),p.squash,1/Math.sqrt(p.squash));else if(name!=='body')m.rotation.x=p[name]||0;}
  }
 }
 return {update,diagnostics:()=>({active:active.size,templates:templates.size,created,reused,pooled:[...pool.values()].reduce((s,a)=>s+a.length,0)})};
}
