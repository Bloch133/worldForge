// Runtime variants for the original WorldForge V4.1 rig.
// Preserve both original GLBs. All tracks remain local to the skeleton.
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
 const walk={Hips:1.10,Chest:1.12,RightUpperArm:1.28,LeftUpperArm:1.28,RightForeArm:1.12,LeftForeArm:1.12,RightUpperLeg:1.30,LeftUpperLeg:1.30,RightLowerLeg:1.35,LeftLowerLeg:1.35,RightFoot:1.15,LeftFoot:1.15,hipBob:1.15};
 const run={Hips:1.15,Chest:1.10,RightUpperArm:1.45,LeftUpperArm:1.45,RightForeArm:1.65,LeftForeArm:1.65,RightUpperLeg:1.42,LeftUpperLeg:1.42,RightLowerLeg:1.60,LeftLowerLeg:1.60,RightFoot:1.15,LeftFoot:1.15,hipBob:1.20};
 const idle=variant('Idle','Idle',1,{Chest:2.1,Head:1.4,RightUpperArm:1.6,LeftUpperArm:1.6});
 const sway=rotationTrack('Spine',[0,.75,1.5,2.25,3],[[0,0,0],[.008,0,.025],[0,0,0],[-.008,0,-.025],[0,0,0]]);
 if(sway)idle.tracks.push(sway);
 const jump=variant('Jump','Jump',1,{Chest:1.3,RightUpperArm:1.25,LeftUpperArm:1.25,RightUpperLeg:1.18,LeftUpperLeg:1.18,RightLowerLeg:1.25,LeftLowerLeg:1.25});
 // Fall is a separately keyed pose sequence from the apex to landing readiness.
 // Angles are radians relative to the verified local V4.1 rig rest pose.
 const times=[0,.25,.60,1];
 const fallTracks=[
 rotationTrack('Chest',times,[[-.10,0,0],[-.03,0,0],[.08,0,0],[.14,0,0]]),
 rotationTrack('RightUpperArm',times,[[-.42,0,-.12],[-.24,0,.23],[-.13,0,.30],[-.38,0,.10]]),
 rotationTrack('LeftUpperArm',times,[[-.42,0,.12],[-.24,0,-.23],[-.13,0,-.30],[-.38,0,-.10]]),
 rotationTrack('RightForeArm',times,[[-.20,0,0],[-.15,0,0],[-.23,0,0],[-.30,0,0]]),
 rotationTrack('LeftForeArm',times,[[-.20,0,0],[-.15,0,0],[-.23,0,0],[-.30,0,0]]),
 rotationTrack('RightUpperLeg',times,[[-.35,0,0],[-.25,0,0],[-.10,0,0],[-.25,0,0]]),
 rotationTrack('LeftUpperLeg',times,[[-.25,0,0],[-.17,0,0],[-.10,0,0],[-.25,0,0]]),
 rotationTrack('RightLowerLeg',times,[[.50,0,0],[.35,0,0],[.16,0,0],[.35,0,0]]),
 rotationTrack('LeftLowerLeg',times,[[.42,0,0],[.30,0,0],[.16,0,0],[.35,0,0]]),
 ].filter(Boolean);
 if(fallTracks.length!==9)throw new Error('Fall rig channels unavailable');
 return [idle,variant('Walk','Walk',1,walk),variant('Run','Run',1,run),
  variant('Sprint','Run',.84,{...run,RightUpperArm:1.70,LeftUpperArm:1.70,RightUpperLeg:1.65,LeftUpperLeg:1.65,RightLowerLeg:1.80,LeftLowerLeg:1.80,hipBob:1.35}),
  jump,new T.AnimationClip('Fall',1,fallTracks),
  variant('Land','Land',1,{Chest:1.35,RightUpperLeg:1.45,LeftUpperLeg:1.45,RightLowerLeg:1.50,LeftLowerLeg:1.50,hipBob:6}),
  variant('Attack','Attack',1,{Chest:1.35,RightUpperArm:1.25,RightForeArm:1.30,LeftUpperArm:1.10}),
  variant('Build','Build',1,{Chest:1.25,RightUpperArm:1.25,RightForeArm:1.20})];
}
