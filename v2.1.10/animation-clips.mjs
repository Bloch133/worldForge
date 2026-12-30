// Runtime variants for the original WorldForge V4.1 rig.
// Preserve both original GLBs. All tracks remain local to the skeleton.
// Contact-to-toe-off travel and stance fraction, measured in rig-local units.
export const GAIT={Walk:{travel:.56,stance:.60},Run:{travel:.84,stance:.30},Sprint:{travel:.94,stance:.27}};
// Pure rig-space choreography: planted stance, eased swing, weighted pelvis.
const cap=(v,l,h)=>Math.max(l,Math.min(h,v));
// Smooth ankle trajectories and heel-to-toe roll. Stance travel is linear
// so the phase clock retains its distance-based ground contact.
const smooth01=t=>{t=cap(t,0,1);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
// Distinct run recovery: push back, fold the heel under the pelvis,
// drive the knee forward, then reach down into the next contact.
function hermite(x,a,b){
 const t=cap((x-a[0])/(b[0]-a[0]),0,1),t2=t*t,t3=t2*t,d=b[0]-a[0];
 return (2*t3-3*t2+1)*a[1]+(t3-2*t2+t)*d*a[2]+(-2*t3+3*t2)*b[1]+(t3-t2)*d*b[2];
}
export function runFoot(name,p){
 const {travel,stance}=GAIT[name],q=((p%1)+1)%1,sprint=name==='Sprint';
 const front=travel*.40,back=front-travel,toe=31,heel=6;
 let z,y=0,pitch;
 if(q<stance){
  const t=q/stance;
  z=front-travel*t;
  pitch=t<.18?-heel*(1-smooth01(t/.18)):t>.52?toe*smooth01((t-.52)/.48):0;
 }else{
  const t=(q-stance)/(1-stance),v=-travel*(1-stance)/stance;
  const keys=[[0,back,v],[.17,back-.08,0],[.45,-travel*.13,2.25*travel],[.78,front+.075,0],[1,front,v]];
  const i=keys.findIndex(k=>k[0]>=t);
  z=hermite(t,keys[Math.max(0,i-1)],keys[Math.max(1,i)]);
  y=(sprint?.48:.43)*Math.sin(Math.PI*t)**1.55*(1+.26*Math.cos(Math.PI*t));
  pitch=t<.32?mix(toe,37,smooth01(t/.32)):t<.69?mix(37,7,smooth01((t-.32)/.37)):mix(7,-heel,smooth01((t-.69)/.31));
 }
 const roll=pitch*Math.PI/180,pivot=pitch>=0?.14:-.065;
 return {z:z+pivot*(1-Math.cos(roll))+.055*Math.sin(roll),y:y+Math.max(0,pivot*Math.sin(roll)-.055*(1-Math.cos(roll))),pitch,planted:q<stance};
}
export function gaitFoot(name,p){
 if(name!=='Walk')return runFoot(name,p);
 const {travel,stance}=GAIT[name],q=((p%1)+1)%1,run=name!=='Walk';
 const heel=run?7:13,toe=run?27:23;
 if(q<stance){
  const t=q/stance;
  const pitch=t<.18?heel*(1-smooth01(t/.18)):t>.68?-toe*smooth01((t-.68)/.32):0;
  // Roll around the contacting end of the shoe, not around the ankle.
  const roll=pitch*Math.PI/180;
  const pivot=pitch>=0?-.065:.14;
  const y=Math.max(0,-pivot*Math.sin(roll)-.055*(1-Math.cos(roll)));
  return {z:travel*(.5-t)+pivot*(1-Math.cos(roll))-.055*Math.sin(roll),y,pitch,planted:true};
 }
 const t=(q-stance)/(1-stance),h=run?(name==='Sprint'?.27:.24):.135;
 // Cubic Hermite with matching backwards velocity at liftoff/contact.
 // A small natural recoil prevents a hard direction flip at either seam.
 const tangent=-travel*(1-stance)/stance;
 const z=(-.5*travel)*(2*t*t*t-3*t*t+1)+(.5*travel)*(-2*t*t*t+3*t*t)+tangent*(2*t*t*t-3*t*t+t);
 const pitch=t<.38?mix(-toe,-4,smooth01(t/.38)):mix(-4,heel,smooth01((t-.38)/.62));
 const roll=pitch*Math.PI/180,pivot=pitch>=0?-.065:.14;
 const lift=h*Math.sin(Math.PI*t)**2;
 return {z:z+pivot*(1-Math.cos(roll))-.055*Math.sin(roll),y:lift+Math.max(0,-pivot*Math.sin(roll)-.055*(1-Math.cos(roll))),pitch,planted:false};
}
export function gaitBody(name,p){
 if(name!=='Walk'){
  const a=2*Math.PI*p,sprint=name==='Sprint',stance=GAIT[name].stance;
  // Two spring-like rises per cycle, highest during the unsupported phase.
  const contact=2*a-2*Math.PI*stance;
  const drive=Math.sin(2*a-.35);
  return {x:.019*Math.cos(a+.18),y:.035-(sprint?.098:.085)*Math.cos(contact),z:.040+.014*Math.sin(2*a-.4),
   hip:[(sprint?11:9)+2.4*drive,6.5*Math.cos(a+.2),2.7*Math.sin(a+.28)],
   spine:[(sprint?12:10)+2.0*Math.sin(2*a-.5),-5*Math.cos(a-.10),-1.4*Math.sin(a+.2)],
   chest:[(sprint?16:13)+3.0*Math.sin(2*a-.8),-17*Math.cos(a-.24),-4.5*Math.sin(a-.10)],
   neck:[-5,4*Math.cos(a-.35),-.8*Math.sin(a+.28)],
   head:[(sprint?-22:-19)+2*Math.sin(2*a-1),4*Math.cos(a-.48),-.6*Math.sin(a+.28)]};
 }
 const a=2*Math.PI*p,run=name!=='Walk',sprint=name==='Sprint';
 // Smooth offset phases: pelvis leads; ribs, head and arms follow.
 const hipRoll=(run?3.5:4.7)*Math.sin(a+.28);
 const pulse=Math.cos(2*a-.52);
 return {x:(run?.026:.033)*Math.cos(a+.18),y:run?-.055-.031*pulse:-.027-.021*pulse,z:run?.025+.012*Math.sin(2*a-.35):.009*Math.sin(2*a-.35),
  hip:[(run?(sprint?11:9):1)+1.4*Math.sin(2*a-.2),(run?7:8)*Math.cos(a+.20),hipRoll],
  spine:[(run?(sprint?12:10):2)+1.8*Math.sin(2*a-.5),-(run?5:6)*Math.cos(a-.10),-hipRoll*.46],
  chest:[(run?(sprint?16:13):2)+2.4*Math.sin(2*a-.8),-(run?15:12)*Math.cos(a-.26),-(run?5:4)*Math.sin(a-.10)],
  neck:[run?-5:-1,(run?4:2.5)*Math.cos(a-.35),-hipRoll*.22],
  head:[(run?(sprint?-22:-19):-3)+1.5*Math.sin(2*a-1.0),(run?4:3)*Math.cos(a-.48),-hipRoll*.18]};
}
export function gaitKnee(name,p){
 const q=((p%1)+1)%1,stance=GAIT[name].stance;
 if(q>=stance)return 8;
 const t=q/stance;
 // Flex after contact, extend through support, then bend on push-off.
 return name==='Walk'?13+15*Math.exp(-(((t-.22)/.20)**2))+12*Math.exp(-(((t-.91)/.18)**2)):13+28*Math.exp(-(((t-.27)/.25)**2))+8*Math.exp(-(((t-.74)/.22)**2));
}
// Smooth minimum is conservative: never raises hips above leg reach.
export function softMinimum(a,b,k=.018){
 const h=Math.max(k-Math.abs(a-b),0)/k;
 return Math.min(a,b)-h*h*k*.25;
}
// Maximum pelvis height for a given ankle target and intended knee bend.
// The actual lower/upper leg lengths, lateral offsets and rotated hip joint
// are included; do not lower the entire character into a permanent squat.
export function pelvisLimit(ankle,joint,rootY,l1,l2,bend){
 const dx=ankle[0]-joint[0],dz=ankle[2]-joint[2];
 const reach2=l1*l1+l2*l2+2*l1*l2*Math.cos(bend*Math.PI/180);
 return ankle[1]-joint[1]-rootY+Math.sqrt(Math.max(0,reach2-dx*dx-dz*dz));
}
// Solve a two-link chain from the actual GLB leg lengths, with a forward pole.
// Returns exact knee and ankle targets in pelvis space (clamped if unreachable).
const plus=(a,b)=>a.map((v,i)=>v+b[i]),minus=(a,b)=>a.map((v,i)=>v-b[i]),times=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),len=a=>Math.hypot(...a),unit=a=>times(a,1/(len(a)||1));
export function solveGaitLeg(origin,target,l1,l2){
 const delta=minus(target,origin),raw=len(delta),axis=raw>1e-8?unit(delta):[0,-1,0];
 const d=cap(raw,Math.abs(l1-l2)+.002,l1+l2-.002);
 let pole=minus([0,0,1],times(axis,dot(axis,[0,0,1])));
 if(len(pole)<1e-6)pole=minus([0,1,0],times(axis,dot(axis,[0,1,0])));
 const along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));
 const knee=plus(origin,plus(times(axis,along),times(unit(pole),height)));
 return {knee,ankle:plus(origin,times(axis,d)),clamped:Math.abs(raw-d)>1e-6};
}
export function enhancedClips(T,model,clips){
 const original=new Map(clips.map(c=>[c.name,c]));
 const rest=node=>model.getObjectByName(node);
 function variant(name,source,rate,factors){
  const clip=original.get(source);
  if(!clip)throw new Error('Missing source clip '+source);
  const tracks=clip.tracks.map(track=>{
   const tr=track.clone(),dot=tr.name.lastIndexOf('.'),node=tr.name.slice(0,dot),property=tr.name.slice(dot+1),bone=rest(node);
   if(!bone)return tr;
   const factor=factors[node]??1;
   if(property==='quaternion'&&factor!==1){
    const base=bone.quaternion.clone(),q=new T.Quaternion(),out=new T.Quaternion();
    for(let i=0;i<tr.values.length;i+=4){
     q.fromArray(tr.values,i).normalize();
     out.copy(base).slerp(q,factor).normalize().toArray(tr.values,i);
    }
   }else if(property==='position'&&node==='Hips'&&factors.hipBob){
    for(let i=1;i<tr.values.length;i+=3)tr.values[i]=bone.position.y+(tr.values[i]-bone.position.y)*factors.hipBob;
   }
   for(let i=0;i<tr.times.length;i++)tr.times[i]*=rate;
   return tr;
  });
  return new T.AnimationClip(name,clip.duration*rate,tracks);
 }
 function rotationTrack(name,times,poses){
  const bone=rest(name);if(!bone)return null;
  const values=[],e=new T.Euler(),q=new T.Quaternion();
  for(const p of poses){
   e.set(...p,'XYZ');q.setFromEuler(e);
   bone.quaternion.clone().multiply(q).normalize().toArray(values,values.length);
  }
  return new T.QuaternionKeyframeTrack(name+'.quaternion',times,values);
 }
 const idle=variant('Idle','Idle',1,{Chest:2.1,Head:1.4,RightUpperArm:1.6,LeftUpperArm:1.6});
 const sway=rotationTrack('Spine',[0,.75,1.5,2.25,3],[[0,0,0],[.008,0,.025],[0,0,0],[-.008,0,-.025],[0,0,0]]);
 if(sway)idle.tracks.push(sway);
 // Pose tracks use rig-local X (pitch), Y (twist), Z (roll).
 // Forward is +Z; negative thigh/arm X moves the limb forward.
 const rad=d=>d*Math.PI/180;
 const pose=(x=0,y=0,z=0)=>[rad(x),rad(y),rad(z)];
 function keyed(name,duration,keys,tracks,hips){
  const times=keys.map(v=>v*duration),out=[];
  for(const [bone,values] of Object.entries(tracks)){
   const tr=rotationTrack(bone,times,values.map(v=>Array.isArray(v)?pose(...v):pose(v)));
   if(tr)out.push(tr);
  }
  if(hips){
   const b=rest('Hips'),values=[];
   for(const [x,y,z] of hips)values.push(b.position.x+x,b.position.y+y,b.position.z+z);
   out.push(new T.VectorKeyframeTrack('Hips.position',times,values));
  }
  return new T.AnimationClip(name,duration,out);
 }
 function gait(name,duration){
  const count=96,keys=Array.from({length:count+1},(_,i)=>i/count);
  const ts=keys.map(p=>p*duration),tracks={},hips=[],legTracks={};
  function put(b,v){(tracks[b]??=[]).push(v);}
  const vec=a=>new T.Vector3(...a),arr=v=>v.toArray(),qdeg=p=>new T.Quaternion().setFromEuler(new T.Euler(...p.map(rad),'XYZ'));
  const rootHip=rest('Hips').position.clone();
  for(const p of keys){
   const b=gaitBody(name,p),run=name!=='Walk',a=2*Math.PI*p;
   const hipQ=qdeg(b.hip),inv=hipQ.clone().invert();
   // Raise the pelvis as far as leg reach allows. It rises at passing pose
   // and lowers only when a long step or impact actually requires it.
   let height=b.y;
   for(const side of ['Right','Left']){
    const q=(p+(side==='Right'?0:.5))%1,foot=gaitFoot(name,q);
    const u=rest(side+'UpperLeg').position.clone(),l=rest(side+'LowerLeg').position.clone(),f=rest(side+'Foot').position.clone();
    const ankle=rootHip.clone().add(u).add(l).add(f).add(new T.Vector3(0,foot.y,foot.z));
    const joint=u.clone().applyQuaternion(hipQ).add(new T.Vector3(rootHip.x+b.x,0,rootHip.z+b.z));
    height=softMinimum(height,pelvisLimit(arr(ankle),arr(joint),rootHip.y,l.length(),f.length(),gaitKnee(name,q)),.026);
   }
   hips.push([b.x,height,b.z]);put('Hips',b.hip);put('Spine',b.spine);put('Chest',b.chest);put('Neck',b.neck);put('Head',b.head);
   const hipPos=rootHip.clone().add(new T.Vector3(b.x,height,b.z));
   for(const side of ['Right','Left']){
    const sign=side==='Right'?1:-1,q=(p+(side==='Right'?0:.5))%1,foot=gaitFoot(name,q);
    const u=rest(side+'UpperLeg').position.clone(),l=rest(side+'LowerLeg').position.clone(),f=rest(side+'Foot').position.clone();
    const neutral=rootHip.clone().add(u).add(l).add(f);
    // Keep feet at their own neutral lateral positions; pelvis can sway freely.
    const desired=neutral.add(new T.Vector3(0,foot.y,foot.z)).sub(hipPos).applyQuaternion(inv);
    const solved=solveGaitLeg(arr(u),arr(desired),l.length(),f.length());
    const q1=new T.Quaternion().setFromUnitVectors(l.clone().normalize(),vec(solved.knee).sub(u).normalize());
    const q2=new T.Quaternion().setFromUnitVectors(f.clone().normalize(),vec(solved.ankle).sub(vec(solved.knee)).applyQuaternion(q1.clone().invert()).normalize());
    const q3=hipQ.clone().multiply(q1).multiply(q2).invert().multiply(qdeg([foot.pitch,0,0])).normalize();
    for(const [bone,rot] of [[side+'UpperLeg',q1],[side+'LowerLeg',q2],[side+'Foot',q3]]){
     const values=legTracks[bone]??=[];rot.normalize().toArray(values,values.length);
    }
    const aq=2*Math.PI*q;const arm=(run?(name==='Sprint'?59:54):25)*Math.cos(aq-(run?.40:.32))+ (run?7:2.5)*Math.sin(2*aq-.45);
    // Opposite arm reaches forward on contact, with lively elbow follow-through.
    put(side+'UpperArm',[arm-(run?12:2),sign*(run?8:4)*Math.sin(aq-.20),sign*((run?-8:-4)+(run?3:2)*Math.cos(aq-.35))]);
    put(side+'ForeArm',-(run?76:15)-(run?12:9)*Math.cos(aq-.85));
    put(side+'Hand',[(run?9:7)*Math.sin(aq-.72),sign*3*Math.sin(aq-.5),sign*5*Math.cos(aq-.4)]);
   }
  }
  const clip=keyed(name,duration,keys,tracks,hips);
  for(const [bone,values] of Object.entries(legTracks))clip.tracks.push(new T.QuaternionKeyframeTrack(bone+'.quaternion',ts,values));
  return clip;
 }
 const walk=gait('Walk',1.04);
 const run=gait('Run',.72);
 const sprint=gait('Sprint',.61);
 // Launch to apex. Fall starts in the same pose to avoid a snap.
 const jump=keyed('Jump',.46,[0,.12,.30,.55,.80,1],{
  Spine:[14,-9,-11,5,10,8],Chest:[15,-8,-12,4,8,7],Head:[-8,6,9,-3,-5,-4],
  RightUpperArm:[[38,0,9],[-64,0,-12],[-112,0,-18],[-79,0,-24],[-42,0,-30],[-28,0,-30]],
  LeftUpperArm:[[32,0,-9],[-55,0,12],[-90,0,18],[-60,0,24],[-30,0,30],[-20,0,30]],
  RightForeArm:[-27,-43,-69,-52,-39,-32],LeftForeArm:[-24,-38,-56,-46,-34,-28],
  RightUpperLeg:[-25,-8,-48,-67,-55,-43],LeftUpperLeg:[-25,17,7,-24,-35,-29],
  RightLowerLeg:[52,8,56,95,84,71],LeftLowerLeg:[52,15,37,77,64,51],
  RightFoot:[-27,0,-8,-28,-29,-28],LeftFoot:[-27,-21,-31,-53,-29,-22]
 },[[0,-.11,0],[0,.008,0],[0,-.008,0],[0,-.05,0],[0,-.035,0],[0,-.025,0]]);
 const fall=keyed('Fall',.46,[0,.23,.49,.78,1],{
  Spine:[8,5,3,7,9],Chest:[7,4,2,8,12],Head:[-4,-2,-2,-5,-7],
  RightUpperArm:[[-28,0,-30],[-12,0,-43],[12,0,-52],[-8,0,-30],[-22,0,-10]],
  LeftUpperArm:[[-20,0,30],[-10,0,43],[10,0,52],[-6,0,30],[-18,0,10]],
  RightForeArm:[-32,-25,-19,-20,-24],LeftForeArm:[-28,-24,-19,-20,-24],
  RightUpperLeg:[-43,-28,-9,-12,-19],LeftUpperLeg:[-29,-19,7,-12,-19],
  RightLowerLeg:[71,48,18,21,32],LeftLowerLeg:[51,35,12,21,32],
  RightFoot:[-28,-20,-9,-9,-13],LeftFoot:[-22,-16,-19,-9,-13]
 },[[0,-.025,0],[0,-.012,0],[0,.005,0],[0,-.012,0],[0,-.04,0]]);
 const land=keyed('Land',.28,[0,.16,.38,.68,1],{
  Spine:[9,17,15,7,0],Chest:[12,19,16,6,0],Head:[-7,-11,-9,-4,0],
  RightUpperArm:[-22,-42,-32,-12,0],LeftUpperArm:[-18,-36,-26,-10,0],
  RightForeArm:[-24,-38,-30,-16,0],LeftForeArm:[-24,-34,-28,-14,0],
  RightUpperLeg:[-19,-43,-40,-22,0],LeftUpperLeg:[-19,-43,-40,-22,0],
  RightLowerLeg:[32,85,79,44,0],LeftLowerLeg:[32,85,79,44,0],
  RightFoot:[-13,-42,-39,-22,0],LeftFoot:[-13,-42,-39,-22,0]
 },[[0,-.04,0],[0,-.19,0],[0,-.17,0],[0,-.06,0],[0,0,0]]);
 // Three individual strikes. Each is one existing gameplay attack, not extra hits.
 // Wind-up, quick strike, follow-through and recovery; upper-body layer only.
 const attackKeys=[0,.18,.37,.53,.76,1];
 const attack=keyed('Attack',.32,attackKeys,{
  Spine:[[0,0,0],[0,-16,0],[5,18,0],[8,25,0],[4,9,0],[0,0,0]],
  Chest:[[0,0,0],[-8,-31,-5],[13,33,7],[11,42,7],[4,16,2],[0,0,0]],
  Head:[[0,0,0],[0,17,0],[-6,-14,0],[-4,-18,0],[0,-6,0],[0,0,0]],
  RightUpperArm:[[-14,0,0],[24,-28,24],[-68,25,-35],[-53,38,-27],[-19,10,-8],[-14,0,0]],
  RightForeArm:[-25,-78,-16,-29,-39,-25],
  LeftUpperArm:[[0,0,0],[-14,0,-12],[21,0,-14],[17,0,-10],[3,0,-4],[0,0,0]],
  LeftForeArm:[-12,-28,-18,-21,-15,-12]
 });
 const backhand=keyed('Attack2',.32,attackKeys,{
  Spine:[[0,0,0],[0,17,0],[4,-17,0],[7,-24,0],[3,-9,0],[0,0,0]],
  Chest:[[0,0,0],[-3,33,7],[10,-32,-6],[9,-42,-8],[4,-14,-2],[0,0,0]],
  Head:[[0,0,0],[0,-15,0],[-4,13,0],[-4,17,0],[0,5,0],[0,0,0]],
  RightUpperArm:[[-14,0,0],[-61,33,-38],[-56,-35,31],[-30,-44,27],[-12,-14,9],[-14,0,0]],
  RightForeArm:[-25,-83,-17,-28,-39,-25],
  LeftUpperArm:[[0,0,0],[16,0,-13],[-18,0,-16],[-13,0,-10],[0,0,-4],[0,0,0]],
  LeftForeArm:[-12,-25,-31,-24,-15,-12]
 });
 const overhead=keyed('Attack3',.32,attackKeys,{
  Spine:[0,-13,15,16,6,0],Chest:[0,-22,25,28,9,0],Head:[0,12,-12,-12,-4,0],
  RightUpperArm:[[-14,0,0],[-126,-8,12],[-59,7,-11],[-25,12,-6],[-9,0,0],[-14,0,0]],
  RightForeArm:[-25,-84,-10,-20,-35,-25],
  LeftUpperArm:[0,-72,-40,-12,-5,0],LeftForeArm:[-12,-48,-21,-14,-14,-12]
 });
 // Full-body airborne overhead strike. The impact is at 42% of the clip.
 const air=keyed('AirAttack',.44,[0,.18,.34,.42,.64,.84,1],{
  Hips:[[0,0,0],[-8,-5,0],[-6,-8,0],[9,9,0],[12,8,0],[6,0,0],[0,0,0]],
  Spine:[3,-14,-9,16,19,8,4],
  Chest:[[4,0,0],[-16,-24,-5],[-10,-32,-5],[26,18,6],[24,24,7],[9,6,2],[4,0,0]],
  Head:[-3,10,6,-14,-12,-4,-3],
  RightUpperArm:[[-36,0,-18],[-144,-12,16],[-160,-18,12],[-64,10,-16],[18,12,-15],[-15,0,-18],[-20,0,-25]],
  LeftUpperArm:[[-25,0,20],[-95,0,18],[-120,0,14],[-55,0,20],[13,0,20],[-12,0,25],[-15,0,28]],
  RightForeArm:[-40,-96,-82,-12,-19,-30,-24],LeftForeArm:[-30,-61,-55,-18,-21,-24,-24],
  RightUpperLeg:[-35,-49,-58,-19,-12,-25,-19],LeftUpperLeg:[-26,-36,-46,10,-15,-24,-19],
  RightLowerLeg:[55,85,96,23,20,45,32],LeftLowerLeg:[48,71,79,31,25,42,32],
  RightFoot:[-20,-36,-38,-4,-8,-20,-13],LeftFoot:[-22,-35,-33,-28,-10,-18,-13]
 },[[0,-.025,0],[0,-.04,0],[0,-.06,0],[0,.005,0],[0,-.015,0],[0,-.045,0],[0,-.04,0]]);
 return [idle,walk,run,sprint,jump,fall,land,attack,backhand,overhead,air,
  variant('Build','Build',1,{Chest:1.25,RightUpperArm:1.25,RightForeArm:1.20})];
}
