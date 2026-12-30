// Runtime variants for the original WorldForge V4.1 rig.
// Preserve both original GLBs. All tracks remain local to the skeleton.
// Contact-to-toe-off travel and stance fraction, measured in rig-local units.
export const GAIT={Walk:{travel:.56,stance:.60},Run:{travel:.76,stance:.36},Sprint:{travel:.82,stance:.34}};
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
 function gait(name,duration,step,clearance,drop,arm,flight){
  // Feet have a linear stance travel and smooth swing. Sagittal two-link
  // IK is baked into the clip at load time; no per-frame IK or terrain claim.
  const count=48,keys=Array.from({length:count+1},(_,i)=>i/count);
  const tracks={},hips=[];
  function put(b,v){(tracks[b]??=[]).push(v);}
  const stance=GAIT[name].stance;
  for(const p of keys){
   const phase=2*Math.PI*p, bob=flight?.018*Math.cos(2*phase):.012*Math.cos(2*phase);
   const shift=flight?.008:.015;
   const hipY=-drop+bob;hips.push([shift*Math.sin(phase),hipY,0]);
   put('Hips',[0,0,0]);
   put('Spine',[flight?6:1,0,0]);
   put('Chest',[flight?7:2,-(flight?9:5)*Math.cos(phase),-(flight?3:2)*Math.sin(phase)]);
   put('Head',[-(flight?8:2),3*Math.cos(phase),1.2*Math.sin(phase)]);
   for(const side of ['Right','Left']){
    const sign=side==='Right'?1:-1,q=(p+(side==='Right'?0:.5))%1;
    const leg=rest(side+'LowerLeg').position,foot=rest(side+'Foot').position;
    const l1=Math.hypot(leg.y,leg.z),l2=Math.hypot(foot.y,foot.z);
    const swing=q>=stance?(q-stance)/(1-stance):0;
    const ease=swing*swing*(3-2*swing);
    const z=q<stance?step*(.5-q/stance):step*(-.5+ease);
    const lift=q<stance?0:clearance*Math.sin(Math.PI*swing)**1.5;
    const yy=leg.y+foot.y-hipY+lift,zz=leg.z+foot.z+z;
    const distance=Math.max(.12,Math.min(l1+l2-.003,Math.hypot(yy,zz)));
    const a=Math.acos(Math.max(-1,Math.min(1,(l1*l1+distance*distance-l2*l2)/(2*l1*distance))));
    const bend=Math.PI-Math.acos(Math.max(-1,Math.min(1,(l1*l1+l2*l2-distance*distance)/(2*l1*l2))));
    const upper=Math.atan2(-zz,-yy)-a-Math.atan2(-leg.z,-leg.y);
    const lower=bend+Math.atan2(-leg.z,-leg.y)-Math.atan2(-foot.z,-foot.y);
    const toe=q<stance?0:rad(12)*Math.sin(2*Math.PI*swing);
    put(side+'UpperLeg',upper*180/Math.PI);put(side+'LowerLeg',lower*180/Math.PI);
    put(side+'Foot',(-upper-lower+toe)*180/Math.PI);
    const swingArm=arm*Math.cos(2*Math.PI*q);
    put(side+'UpperArm',[swingArm-(flight?9:3),0,sign*(flight?-4:-2)]);
    put(side+'ForeArm',-(flight?46:14)-Math.max(0,-swingArm)*(flight?.6:.3));
   }
  }
  return keyed(name,duration,keys,tracks,hips);
 }
 const walk=gait('Walk',1.04,GAIT.Walk.travel,.10,.105,25,false);
 const run=gait('Run',.72,GAIT.Run.travel,.21,.165,43,true);
 const sprint=gait('Sprint',.61,GAIT.Sprint.travel,.24,.185,50,true);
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
