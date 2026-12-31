// WorldForge 3.0.5 — two-handed aerial plunge / hammer slam.
// Visual layer only: gameplay damage, jump and hit timing stay unchanged.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const rad=Math.PI/180;
// p, grip x/y/z relative to chest, blade angle around X, chest pitch,
// head pitch. The plunge reaches its lowest pose at the legacy hit marker .42.
const SWORD=[
 [0,-.06,.02,.23,65,0,0],
 [.16,-.025,.29,.12,-24,-12,8],
 [.25,-.025,.28,.16,8,-9,4],
 [.42,-.025,-.18,.27,174,25,-14],
 [.64,-.025,-.20,.26,176,22,-12],
 [.82,-.045,-.06,.26,144,8,-5],
 [1,-.06,.02,.23,65,0,0]
];
const HAMMER=[
 [0,-.06,.02,.23,65,0,0],
 [.17,-.025,.27,.12,-38,-15,8],
 [.26,-.025,.27,.16,10,-10,5],
 [.42,-.025,-.26,.28,166,34,-17],
 [.65,-.025,-.27,.26,172,28,-14],
 [.84,-.045,-.06,.26,132,10,-5],
 [1,-.06,.02,.23,65,0,0]
];
export function sampleAirStrike(p,weapon){
 p=clamp(p);const frames=weapon==='hammer'?HAMMER:SWORD;
 let i=1;while(i<frames.length-1&&p>frames[i][0])i++;
 const a=frames[i-1],b=frames[i],t=smooth((p-a[0])/(b[0]-a[0]));
 return a.slice(1).map((v,j)=>mix(v,b[j+1],t));
}
export function airStrikeWeight(p){return smooth(p/.10)*(1-smooth((p-.76)/.24));}
export function isAirStrike(s){return s?.mode==='play'&&s.airAttack===true&&Number.isFinite(s.attackProgress)&&s.attackProgress>=0&&s.attackProgress<1;}
export function createAirStrike(T,model,equipment){
 const get=n=>model.getObjectByName(n);
 const chest=get('Chest'),spine=get('Spine'),head=get('Head');
 const rightSocket=get('Socket_Weapon_R'),leftSocket=get('Socket_Weapon_L'),weaponSocket=equipment?.socket;
 const arm=s=>({upper:get(s+'_UpperArm'),lower:get(s+'_LowerArm'),hand:get(s+'_Hand')});
 const R=arm('R'),L=arm('L');
 if(!chest||!spine||!head||!rightSocket||!leftSocket||!weaponSocket||![R,L].every(a=>a.upper&&a.lower&&a.hand))return {update:()=>false};
 // The existing approved grip rotation is preserved, including its +90° local Y correction.
 const gripRot=rightSocket.quaternion.clone().multiply(weaponSocket.quaternion);
 const invGrip=gripRot.clone().invert();
 const xAxis=new T.Vector3(1,0,0),yAxis=new T.Vector3(0,1,0);
 const modelQ=new T.Quaternion(),weaponQ=new T.Quaternion(),rightQ=new T.Quaternion(),leftQ=new T.Quaternion(),flip=new T.Quaternion().setFromAxisAngle(yAxis,Math.PI);
 const aQ=new T.Quaternion(),bQ=new T.Quaternion(),cQ=new T.Quaternion(),invQ=new T.Quaternion(),q=new T.Quaternion();
 const v=()=>new T.Vector3();
 const grip=v(),wrist=v(),offset=v(),scale=v(),target=v(),direction=v(),pole=v(),elbow=v(),lowerDir=v(),v1=v(),v2=v(),leftGrip=v(),outward=v();
 // Analytic two-link arm IK. Bone rest translations are kept intact.
 function solve(a,wristWorld,handWorldQ,side,weight){
   const u=a.upper,l=a.lower,h=a.hand,parent=u.parent;
   parent.updateWorldMatrix(true,false);
   target.copy(wristWorld);parent.worldToLocal(target);target.sub(u.position);
   const length1=l.position.length(),length2=h.position.length();
   const d=clamp(target.length(),Math.abs(length1-length2)+.002,length1+length2-.002);
   direction.copy(target).normalize();
   if(direction.lengthSq()<1e-8)direction.set(0,0,1);
   // Elbows stay outward and below the grip; no elbow flip at the vertical plunge.
   outward.set(side*.85,-.65,-.15);
   pole.copy(outward).addScaledVector(direction,-outward.dot(direction));
   if(pole.lengthSq()<1e-7)pole.set(0,0,1).addScaledVector(direction,-direction.z);
   pole.normalize();
   const along=(length1*length1-length2*length2+d*d)/(2*d);
   elbow.copy(direction).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,length1*length1-along*along)));
   aQ.setFromUnitVectors(v1.copy(l.position).normalize(),v2.copy(elbow).normalize());
   lowerDir.copy(direction).multiplyScalar(d).sub(elbow).normalize().applyQuaternion(invQ.copy(aQ).invert());
   bQ.setFromUnitVectors(v1.copy(h.position).normalize(),lowerDir);
   parent.getWorldQuaternion(cQ);cQ.multiply(aQ).multiply(bQ).invert().multiply(handWorldQ);
   u.quaternion.slerp(aQ,weight);l.quaternion.slerp(bQ,weight);h.quaternion.slerp(cQ,weight);
   h.updateWorldMatrix(true,true);
 }
 function update(s){
   if(!isAirStrike(s))return false;
   const p=clamp(s.attackProgress),w=airStrikeWeight(p),kind=s.weapon==='hammer'?'hammer':'sword';
   if(w<.0001)return true;
   const [x,y,z,angle,lean,headPitch]=sampleAirStrike(p,kind);
   // Follow-through uses the torso, not just the weapon arm.
   chest.quaternion.slerp(q.setFromAxisAngle(xAxis,lean*rad),w);
   spine.quaternion.slerp(q.setFromAxisAngle(xAxis,lean*.30*rad),w);
   head.quaternion.slerp(q.setFromAxisAngle(xAxis,headPitch*rad),w);
   model.updateWorldMatrix(true,true);
   model.getWorldQuaternion(modelQ);model.getWorldScale(scale);
   // Weapon meshes are +Y along the blade/handle. At impact +Y is pointed down.
   weaponQ.copy(modelQ).multiply(q.setFromAxisAngle(xAxis,angle*rad));
   rightQ.copy(weaponQ).multiply(invGrip);
   grip.set(x,y,z);chest.localToWorld(grip);
   // Solve the wrist from the grip socket's true offset, not the wrist origin.
   offset.copy(rightSocket.position).multiply(scale).applyQuaternion(rightQ);
   wrist.copy(grip).sub(offset);
   solve(R,wrist,rightQ,-1,w);
   // Left hand follows the *actual* transformed weapon, including reach clamping.
   weaponSocket.updateWorldMatrix(true,false);weaponSocket.getWorldQuaternion(weaponQ);
   leftGrip.set(0,kind==='hammer'?-.13:-.11,0);weaponSocket.localToWorld(leftGrip);
   leftQ.copy(weaponQ).multiply(invGrip).multiply(flip);
   offset.copy(leftSocket.position).multiply(scale).applyQuaternion(leftQ);
   wrist.copy(leftGrip).sub(offset);
   solve(L,wrist,leftQ,1,w);
   return true;
 }
 return {update};
}
