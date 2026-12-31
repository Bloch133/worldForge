// WorldForge 3.0.7 – landing-latched two-handed aerial plunge. Visual only, no root motion.
// All grip positions are expressed in the 1.8 m model coordinate system.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const rad=Math.PI/180;
// time, grip height, forward reach, weapon pitch (0=up, 180=down), torso lean
const SWORD=[[0,1.22,.19,65,0],[.19,1.46,.13,-22,-9],[.30,1.43,.19,48,-3],[.42,1.15,.28,164,22],[.62,1.12,.28,176,25],[.79,1.19,.25,145,12],[1,1.22,.19,65,0]];
const HAMMER=[[0,1.23,.20,70,0],[.22,1.46,.10,-35,-12],[.32,1.45,.16,40,-5],[.42,1.15,.29,150,25],[.63,1.10,.28,167,29],[.82,1.18,.24,127,13],[1,1.23,.20,70,0]];
const FISTS=[[0,1.15,.18,0,0],[.22,1.65,.12,-20,-12],[.42,1.40,.26,80,8],[.62,1.04,.34,155,28],[.79,1.12,.25,110,15],[1,1.15,.18,0,0]];
export function plungePose(kind,p){
 const frames=kind==='fists'?FISTS:kind==='hammer'?HAMMER:SWORD;p=clamp(p);
 let i=1;while(i<frames.length-1&&p>frames[i][0])i++;
 const a=frames[i-1],b=frames[i],t=smooth((p-a[0])/(b[0]-a[0]));
 return a.slice(1).map((v,j)=>mix(v,b[j+1],t));
}
// Aerial pose is latched until the physics engine reports ground contact.
// No change to damage timing, jump physics or cooldown.
export function createPlungeState(){return {phase:'idle',p:0,weight:0,kind:'sword',consumed:false,lastProgress:-1,landTime:0};}
export function stepPlunge(state,s,dt){
 dt=clamp(Number(dt)||0,0,.1);
 const signal=s.mode==='play'&&s.airAttack===true&&Number.isFinite(s.attackProgress)&&s.attackProgress>=0&&s.attackProgress<1;
 const groundStrike=s.mode==='play'&&s.airAttack!==true&&Number.isFinite(s.attackProgress)&&s.attackProgress>=0&&s.attackProgress<1;
 if(s.mode!=='play'||groundStrike){Object.assign(state,createPlungeState());return state;}
 if(!signal)state.consumed=false;
 const fresh=signal&&(!state.consumed||s.attackProgress+.02<state.lastProgress);
 if(signal)state.lastProgress=s.attackProgress;else state.lastProgress=-1;
 if(fresh&&state.phase!=='air'){
   state.phase='air';state.consumed=true;state.kind=s.weapon==='fists'?'fists':s.weapon==='hammer'?'hammer':'sword';state.p=0;state.weight=0;state.landTime=0;
 }
 if(state.phase==='air'){
   // Play the original windup and strike, but never enter recovery while airborne.
   state.p=Math.min(.62,Math.max(state.p,signal?clamp(s.attackProgress):.62));
   state.weight=smooth(state.p/.12);
   if(s.grounded===true){
     state.phase='landing';state.p=Math.max(.42,state.p);state.weight=1;state.landTime=0;
   }
 }else if(state.phase==='landing'){
   state.landTime+=dt;
   // Brief contact hold, then blend out over 0.26 seconds.
   const recovery=clamp((state.landTime-.07)/.26);
   state.p=mix(.62,1,smooth(recovery));
   state.weight=1-smooth(recovery);
   if(recovery>=1){state.phase='idle';state.weight=0;}
 }
 return state;
}

export function createAirPlunge(T,model,equipment){
 const socket=equipment?.socket,rs=model.getObjectByName('Socket_Weapon_R'),ls=model.getObjectByName('Socket_Weapon_L');
 const find=n=>model.getObjectByName(n);
 const limbs=['R','L'].map(side=>({side,u:find(side+'_UpperArm'),l:find(side+'_LowerArm'),h:find(side+'_Hand')}));
 if(!socket||!rs||!ls||limbs.some(a=>!a.u||!a.l||!a.h))return {update(){},reset(){}};
 const chest=find('Chest'),spine=find('Spine'),head=find('Head');
 const v=()=>new T.Vector3(),q=()=>new T.Quaternion(),x=new T.Vector3(1,0,0),z=new T.Vector3(0,0,1);
 const desired=v(),wrist=v(),grip=v(),pLocal=v(),dir=v(),pole=v(),knee=v(),lower=v(),axis1=v(),axis2=v(),offset=v(),actual=v(),leftGrip=v(),modelScale=v(),modelQ=q(),weaponQ=q(),rightQ=q(),leftQ=q(),parentQ=q(),uq=q(),lq=q(),hq=q(),inv=q(),deltaQ=q();
 const relativeQ=rs.quaternion.clone().multiply(socket.quaternion),relativeInv=relativeQ.clone().invert();
 const relativeP=socket.position.clone().applyQuaternion(rs.quaternion).add(rs.position);
 const leftP=ls.position.clone();
 const leftFlip=q().setFromAxisAngle(z,Math.PI);
 let last=null,state=createPlungeState();
 function reset(){last=null;state=createPlungeState();}
 // Solve upper/lower arm in upper-arm parent coordinates. Targets are clamped to physical reach.
 // Slerp from the base pose to avoid snapping at the start/end of an aerial attack.
 function solve(a,targetWorld,handWorldQ,w){
   a.u.parent.updateWorldMatrix(true,false);
   pLocal.copy(targetWorld);a.u.parent.worldToLocal(pLocal);
   dir.copy(pLocal).sub(a.u.position);
   const L=a.l.position.length(),M=a.h.position.length(),d=clamp(dir.length(),Math.abs(L-M)+.002,L+M-.002);
   if(dir.lengthSq()<1e-10)return;
   dir.normalize();
   // Elbows stay out and slightly down, rather than crossing in front of the face.
   // Transform the model-space pole direction into shoulder-parent space.
   pole.set(a.side==='R'?-1:1,-.60,-.18).applyQuaternion(modelQ);
   a.u.parent.getWorldQuaternion(parentQ);pole.applyQuaternion(inv.copy(parentQ).invert());
   pole.addScaledVector(dir,-pole.dot(dir));
   if(pole.lengthSq()<1e-8)pole.set(0,0,1).addScaledVector(dir,-dir.z);
   pole.normalize();
   const along=(L*L-M*M+d*d)/(2*d),height=Math.sqrt(Math.max(0,L*L-along*along));
   knee.copy(dir).multiplyScalar(along).addScaledVector(pole,height);
   uq.setFromUnitVectors(axis1.copy(a.l.position).normalize(),axis2.copy(knee).normalize());
   lower.copy(dir).multiplyScalar(d).sub(knee).normalize().applyQuaternion(inv.copy(uq).invert());
   lq.setFromUnitVectors(axis1.copy(a.h.position).normalize(),lower);
   hq.copy(parentQ).multiply(uq).multiply(lq).invert().multiply(handWorldQ);
   a.u.quaternion.slerp(uq,w);a.l.quaternion.slerp(lq,w);a.h.quaternion.slerp(hq,w);
   a.u.updateWorldMatrix(true,true);
 }
 function update(s){
   const now=Number(s.now)||0,dt=last===null?0:clamp((now-last)/1000,0,.1);last=now;
   stepPlunge(state,s,dt);
   const {p,weight,kind,phase}=state;
   if(weight<.001)return phase==='idle'?null:phase;
   const [height,forward,pitch,lean]=plungePose(kind,p);
   // Base locomotion and jump already posed the legs. Add torso commitment to the plunge.
   if(chest)chest.quaternion.multiply(deltaQ.setFromAxisAngle(x,lean*rad*.60*weight));
   if(spine)spine.quaternion.multiply(deltaQ.setFromAxisAngle(x,lean*rad*.40*weight));
   if(head)head.quaternion.multiply(deltaQ.setFromAxisAngle(x,-lean*rad*.35*weight));
   model.updateWorldMatrix(true,true);
   model.getWorldQuaternion(modelQ);model.getWorldScale(modelScale);
   if(kind==='fists'){for(const a of limbs){desired.set(a.side==='R'?-.15:.15,height,forward);model.localToWorld(desired);rightQ.copy(modelQ).multiply(deltaQ.setFromAxisAngle(x,pitch*rad));solve(a,desired,rightQ,weight);}return phase;}
   // Weapon meshes use +Y along the blade/handle, confirmed from their GLB bounds.
   weaponQ.copy(modelQ).multiply(deltaQ.setFromAxisAngle(x,pitch*rad));
   // Twist the hammer head 90 degrees about its own handle axis only during the aerial pose.
   if(kind==='hammer')weaponQ.multiply(deltaQ.setFromAxisAngle(new T.Vector3(0,1,0),Math.PI/2));
   rightQ.copy(weaponQ).multiply(relativeInv);
   desired.set(-.035,height,forward);model.localToWorld(desired);
   offset.copy(relativeP).multiply(modelScale).applyQuaternion(rightQ);
   wrist.copy(desired).sub(offset);
   solve(limbs[0],wrist,rightQ,weight);
   // Left hand follows the actual weapon pose, including any reach clamp or blend.
   socket.updateWorldMatrix(true,false);socket.getWorldPosition(actual);
   socket.getWorldQuaternion(weaponQ);
   limbs[0].h.getWorldQuaternion(rightQ);leftQ.copy(rightQ).multiply(leftFlip);
   leftGrip.set(0,kind==='hammer'?-.115:-.105,0);socket.localToWorld(leftGrip);
   wrist.copy(leftGrip).sub(offset.copy(leftP).multiply(modelScale).applyQuaternion(leftQ));
   solve(limbs[1],wrist,leftQ,weight);
   return phase;
 }
 return {update,reset,getState:()=>({...state})};
}
