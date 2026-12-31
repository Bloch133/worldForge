import {motionPose} from '../v3.1.2/slime-motion.mjs';
import {build201,COUNTS} from './slime-glb.mjs';
import {facePose,faceRole,makeJelly,makeFace} from './slime-material.mjs';
// WorldForge #201: four authored LODs, independent masked facial meshes.
const URL_201=new URL('../v3.1.0/assets/enemies/201-slime.glb?rev=3fae303',import.meta.url).href;
export {COUNTS};
export const SLIME_SCALE=.82;
export const isSlime=o=>o?.obj==='enemy'&&(o.enemy?.type||'slime')==='slime';
export function selectLevel(distance,scale=1,previous=0,factor=1){
 const d=distance/Math.max(.25,scale)/Math.max(.6,factor),cuts=[4.5,8,14];
 let l=Math.min(3,Math.max(0,previous));
 while(l<3&&d>cuts[l]*1.12)l++;
 while(l>0&&d<cuts[l-1]*.88)l--;
 return l;
}
export function createSlimes(T,scene,profile,onReady){
 const root=new T.Group();root.name='WorldForge Slime 201';scene.add(root);
 const live=new Map();let templates=null,state='idle',error='',task=null,items=[],required=false,lodFactor=1;
 function report(status,detail=''){state=status;error=status==='failed'?detail:'';window.WFSlime201Status={status,detail,error,counts:COUNTS};window.dispatchEvent(new CustomEvent('wfslime201',{detail:window.WFSlime201Status}));}
 function prepare(objects){
  if(!objects.some(isSlime)||templates||task)return;
  report('loading','Indlæser slimmonster #201…');
  task=(async()=>{
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),18000);let buf;
   try{const response=await fetch(URL_201,{signal:ctrl.signal,cache:'force-cache'});if(!response.ok)throw Error('201-slime.glb: HTTP '+response.status);buf=await response.arrayBuffer();}finally{clearTimeout(timer);}
   templates=await build201(T,buf,profile,makeJelly,makeFace);
   report('ready','Slimmonster #201 aktivt · Wet Jelly 3.2.5.1');
  })().catch(err=>{templates=null;report('failed',String(err.message||err));console.warn('Slime 201 unavailable',err);}).then(()=>{try{onReady();}catch(e){console.warn('Slime ready callback',e);}});
 }
 function begin(objects){required=objects.some(isSlime);if(state==='failed'){task=null;error='';}prepare(objects);}
 function end(){required=false;}
 function status(){return {total:required?1:0,done:required&&['ready','failed'].includes(state)?1:0,failed:required&&state==='failed'?['slime']:[],ready:!required||state==='ready'||state==='failed'};}
 function setItems(next){items=next;}
 function update(cam,now,reduce=false){
  if(!templates){for(const x of live.values())root.remove(x.root);live.clear();return;}
  const wanted=new Set(items.map(o=>o.id));for(const [id,x] of live)if(!wanted.has(id)){root.remove(x.root);live.delete(id);}
  for(const o of items){
   let x=live.get(o.id);
   if(!x){const group=new T.Group();root.add(group);x={root:group,level:-1,parts:null,phase:[...String(o.id)].reduce((a,c)=>a+c.charCodeAt(0)*137,0)%3700};live.set(o.id,x);}
   const d=Math.hypot(cam.eye[0]-o.x,cam.eye[1]-o.y,cam.eye[2]-o.z),level=selectLevel(d,o.scale,Math.max(0,x.level),lodFactor);
   if(level!==x.level){if(x.parts)x.root.remove(x.parts);x.parts=templates[level].clone(true);x.root.add(x.parts);x.level=level;x.face=[];x.parts.traverse(m=>{if(m.isMesh&&m.morphTargetInfluences?.length)x.face.push(m);});}
   const clock=Number.isFinite(o.animationTime)?o.animationTime:now;
   const pose=motionPose(o.motion,clock,x.phase,o.state,o.windup,o.hit,o.recover,reduce),k=o.scale*SLIME_SCALE;
   x.root.position.set(o.x,o.y+pose.lift*o.scale,o.z);
   x.root.rotation.y=o.rotation*Math.PI/180;
   if(o.deathPose){x.root.position.y=o.y;x.root.scale.set(k*o.deathPose.x,k*o.deathPose.y,k*o.deathPose.z);}else x.root.scale.set(k*pose.x,k*pose.y,k*pose.z);
   const p=o.deathPose?{left:.96,right:.96,mouth:1}:facePose(clock,x.phase,o.state,o.windup,o.hit,o.recover,reduce);
   const a=x.root.rotation.y,front=(cam.eye[0]-o.x)*Math.sin(a)+(cam.eye[2]-o.z)*Math.cos(a),hd=Math.hypot(cam.eye[0]-o.x,cam.eye[2]-o.z)||1;
   for(const m of x.face){m.visible=front/hd>-.12;m.morphTargetInfluences[0]=p[m.userData.wfFaceRole||faceRole(m)]??0;}
  }
 }
 return {prepare,begin,end,status,setItems,update,has:()=>!!templates,setLODFactor:n=>{lodFactor=n;},diagnostics:()=>({state,error,instances:live.size,levels:[...live.values()].map(x=>x.level)})};
}
