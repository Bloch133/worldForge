// WorldForge 3.0.3 – refined distance-driven locomotion, airborne poses and combat.
// No root motion or physics changes. All targets are in model metres.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const rad=Math.PI/180;
// A walk always has ground support; a run has two airborne intervals per cycle.
export const WALK={cycle:.94,stance:.65,lift:.115};
export const RUN={cycle:1.72,stance:.35,lift:.29};
export function gaitFoot(phase,cycle,stance,lift,running=0){
 const p=((phase%1)+1)%1,travel=cycle*stance;
 if(p<stance)return {z:travel*(.5-p/stance),y:0,plant:true,roll:0};
 const t=(p-stance)/(1-stance),t2=t*t,t3=t2*t;
 // Match stance velocity at toe-off and at heel contact. No sudden speed reversal.
 const z=(2*t3-3*t2+1)*(-travel*.5)+(-2*t3+3*t2)*(travel*.5)+(2*t3-3*t2+t)*(-cycle*(1-stance));
 const walkY=lift*Math.sin(Math.PI*t)**2;
 // Run: heel recovery peaks early, then the knee drives forward and the foot extends.
 const runY=lift*Math.sin(Math.PI*t)**1.7*(1+.42*Math.sin(2*Math.PI*t));
 return {z,y:mix(walkY,runY,running),plant:false,roll:mix(13,36,running)*Math.sin(Math.PI*t)*Math.cos(Math.PI*t)};
}
export const SWORD_ATTACKS=['Slash R-L','Slash L-R','Overhead','Rising slash','Thrust'];
export const HAMMER_ATTACKS=['Hammer sweep R-L','Hammer sweep L-R','Hammer overhead','Hammer uppercut'];
export function chooseStrike(weapon,index,previous='',random=Math.random){
 if(weapon==='fists')return Number(index)%2?'Punch L':'Punch R';
 const list=weapon==='hammer'?HAMMER_ATTACKS:SWORD_ATTACKS;
 // Start with a two-direction combo; alternate a varied finisher. Avoid repeats.
 const slot=((Number(index)||0)%3+3)%3;
 const pool=slot===0?[list[0],list[2]]:slot===1?[list[1],list[0]]:list.slice(2);
 const choices=pool.filter(x=>x!==previous);
 const pick=choices.length?choices:list.filter(x=>x!==previous);
 return pick[Math.min(pick.length-1,Math.floor(clamp(random(),0,.999999)*pick.length))];
}
// Each keyframe: forward arm pitch, arm spread, elbow bend, shoulder yaw,
// chest yaw, chest pitch, off-hand pitch. Distinct trajectories, normalized progress.
const STRIKES={
 'Punch R':[[0,18,24,85,0,0,0,25],[.25,28,20,105,6,-18,-3,30],[.53,89,9,12,-8,24,10,26],[.75,53,18,60,-4,10,4,25],[1,18,24,85,0,0,0,25]],
 'Punch L':[[0,18,24,85,0,0,0,25],[.25,28,20,105,6,-18,-3,30],[.53,89,9,12,-8,24,10,26],[.75,53,18,60,-4,10,4,25],[1,18,24,85,0,0,0,25]],
 'Slash R-L':[[0,18,18,28,0,0,0,0],[.23,-25,67,65,56,40,-7,-15],[.53,54,35,20,-72,-44,8,28],[.75,35,17,45,-38,-20,5,12],[1,18,18,28,0,0,0,0]],
 'Slash L-R':[[0,18,18,28,0,0,0,0],[.23,48,25,70,-75,-37,-5,18],[.53,32,76,15,62,43,9,-18],[.75,3,33,40,26,17,4,-8],[1,18,18,28,0,0,0,0]],
 'Overhead':[[0,18,18,28,0,0,0,0],[.27,155,27,73,4,8,-17,-25],[.52,88,16,12,-8,-10,28,25],[.75,20,19,32,0,-6,9,10],[1,18,18,28,0,0,0,0]],
 'Rising slash':[[0,18,18,28,0,0,0,0],[.24,-35,31,43,42,26,19,15],[.55,135,35,20,-43,-27,-14,-22],[.77,78,27,43,-17,-10,-4,-8],[1,18,18,28,0,0,0,0]],
 'Thrust':[[0,18,18,28,0,0,0,0],[.25,28,14,108,11,15,-9,-18],[.50,85,11,5,-4,-12,22,-34],[.65,79,12,16,0,-8,17,-24],[1,18,18,28,0,0,0,0]]
};
const HAMMER_ALIAS={'Hammer sweep R-L':'Slash R-L','Hammer sweep L-R':'Slash L-R','Hammer overhead':'Overhead','Hammer uppercut':'Rising slash','Build':'Overhead','Air slam':'Overhead'};
export function strikePose(name,p){
 const frames=STRIKES[HAMMER_ALIAS[name]||name]||STRIKES['Slash R-L'];p=clamp(p);
 let k=1;while(k<frames.length-1&&p>frames[k][0])k++;
 const a=frames[k-1],b=frames[k],t=smooth((p-a[0])/(b[0]-a[0]));
 return a.slice(1).map((v,i)=>mix(v,b[i+1],t));
}
export function createMotion(T,model){
 const names=['Hips','Spine','Chest','Neck','Head',...['L','R'].flatMap(s=>['Shoulder','UpperArm','LowerArm','Hand','UpperLeg','LowerLeg','Foot','Toes'].map(n=>s+'_'+n))];
 const bones=new Map(names.map(n=>[n,model.getObjectByName(n)]));
 if(names.some(n=>!bones.get(n)))throw Error('Asset 001 rig mismatch');
 const b=n=>bones.get(n),rest=new Map(names.map(n=>[n,{p:b(n).position.clone(),q:b(n).quaternion.clone()}]));
 const qx=new T.Quaternion(),qy=new T.Quaternion(),qz=new T.Quaternion(),xAxis=new T.Vector3(1,0,0),yAxis=new T.Vector3(0,1,0),zAxis=new T.Vector3(0,0,1);
 function pose(n,x=0,y=0,z=0){b(n).quaternion.copy(rest.get(n).q).multiply(qy.setFromAxisAngle(yAxis,y*rad)).multiply(qx.setFromAxisAngle(xAxis,x*rad)).multiply(qz.setFromAxisAngle(zAxis,z*rad));}
 const vec=()=>new T.Vector3();
 const v1=vec(),v2=vec(),target=vec(),dir=vec(),pole=vec(),knee=vec(),lower=vec(),tmp=vec();
 const inv=new T.Quaternion(),qWorld=new T.Quaternion(),qFoot=new T.Quaternion();
 // Analytic two-link leg IK in the hips' local frame. Knee pole is forward (+Z).
 function leg(s,offset,lift,roll=0){
  const u=b(s+'_UpperLeg'),l=b(s+'_LowerLeg'),f=b(s+'_Foot');
  const a=rest.get(s+'_UpperLeg').p,lv=rest.get(s+'_LowerLeg').p,fv=rest.get(s+'_Foot').p;
  const L=lv.length(),M=fv.length();
  target.copy(a).add(lv).add(fv);
  target.y+=rest.get('Hips').p.y-b('Hips').position.y+lift;
  target.z+=offset+rest.get('Hips').p.z-b('Hips').position.z;
  dir.copy(target).sub(a);const d=clamp(dir.length(),Math.abs(L-M)+.002,L+M-.001);dir.normalize();
  pole.set(0,0,1).addScaledVector(dir,-dir.z).normalize();
  const along=(L*L-M*M+d*d)/(2*d),height=Math.sqrt(Math.max(0,L*L-along*along));
  knee.copy(dir).multiplyScalar(along).addScaledVector(pole,height);
  u.quaternion.setFromUnitVectors(v1.copy(lv).normalize(),v2.copy(knee).normalize());
  lower.copy(dir).multiplyScalar(d).sub(knee).normalize().applyQuaternion(inv.copy(u.quaternion).invert());
  l.quaternion.setFromUnitVectors(v1.copy(fv).normalize(),lower);
  qWorld.copy(u.quaternion).multiply(l.quaternion);
  qFoot.setFromAxisAngle(xAxis,roll*rad);
  f.quaternion.copy(qWorld.invert()).multiply(qFoot);
 }
 function arm(s,forward,spread,bend,twist=0){const sign=s==='L'?1:-1;pose(s+'_UpperArm',-forward,twist,-sign*(90-spread));pose(s+'_LowerArm',0,-sign*bend,0);}
 let phase=0,speed=0,run=0,last=null,clock=0,land=0,air=0,attack=0,build=0;
 let lastPose='Idle',strikeName='',lastAttackP=-1,lastAttackIndex=-1,previousStrike='',lastWeapon='',strikeP=1;
 function reset(){phase=speed=run=clock=land=air=attack=build=0;last=null;strikeName='';lastAttackP=-1;lastAttackIndex=-1;strikeP=1;lastWeapon='';}
 function update(s,scale){
  const now=Number(s.now)||0,raw=last?(now-last.now)/1000:0,dt=clamp(raw,0,.1);
  const distance=last&&Number.isFinite(s.gaitDistance)&&Number.isFinite(last.gait)?Math.max(0,s.gaitDistance-last.gait):last?Math.hypot(s.x-last.x,s.z-last.z):0;
  const discontinuity=!last||raw<0||raw>.3||distance>1.5||last.mode!==s.mode||Math.abs(s.y-last.y)>2;
  if(discontinuity){reset();}
  const delta=discontinuity?0:distance;
  const grounded=s.grounded!==false,playing=s.mode!=='build';
  const wanted=playing?clamp(Number(s.speed)||0):0;
  const alpha=discontinuity?1:1-Math.exp(-dt/.09);
  speed=mix(speed,wanted,alpha);run=mix(run,smooth((speed-.42)/.38),discontinuity?1:1-Math.exp(-dt/.18));
  if(wanted<.015&&speed<.025)speed=0;
  const movement=smooth(speed/.12),cycle=mix(WALK.cycle,RUN.cycle,run),stance=mix(WALK.stance,RUN.stance,run);
  if(grounded&&playing&&scale>0&&delta>0)phase=(phase+delta/(cycle*scale))%1;
  clock+=dt;const theta=phase*Math.PI*2;
  if(last&&!last.grounded&&grounded)land=1;
  land=Math.max(0,land-dt/.24);
  air=mix(air,grounded?0:1,discontinuity?1:1-Math.exp(-dt/.055));
  const striking=playing&&Number.isFinite(s.attackProgress)&&s.attackProgress>=0&&s.attackProgress<1;
  const building=!playing&&(s.buildUntil||0)>now;
  if(striking){const p=clamp(s.attackProgress),idx=Number(s.attackIndex)||0,weapon=s.weapon==='fists'?'fists':s.weapon==='hammer'?'hammer':'sword';if(lastAttackP<0||p+0.001<lastAttackP||idx!==lastAttackIndex||weapon!==lastWeapon){strikeName=s.airAttack&&weapon!=='fists'?'Air slam':chooseStrike(weapon,idx,previousStrike);previousStrike=strikeName;}strikeP=p;lastAttackP=p;lastAttackIndex=idx;lastWeapon=weapon;}else{lastAttackP=-1;strikeP=Math.min(1,strikeP+dt/.16);}
  attack=mix(attack,striking?1:0,discontinuity?1:1-Math.exp(-dt/(striking?.045:.085)));
  build=mix(build,building?1:0,discontinuity?1:1-Math.exp(-dt/.06));
  for(const n of names){b(n).position.copy(rest.get(n).p);b(n).quaternion.copy(rest.get(n).q);}
  const f0=((phase%1)+1)%1;
  const half=f0%.5,flightT=stance<.5&&half>stance?clamp((half-stance)/(.5-stance)):0;
  const bounce=run*Math.sin(Math.PI*flightT)**2*.075;
  const bob=movement*(mix(.018,.04,run)*(.5-.5*Math.cos(theta*2))+bounce);
  const crouch=.09*Math.sin(Math.PI*land);
  const breath=(1-movement)*(1-air)*Math.sin(clock*Math.PI*2/3.2);
  // Subtle breathing, a stable walking pelvis, and a distinct running flight lift.
  b('Hips').position.y=rest.get('Hips').p.y-movement*mix(.088,.125,run)+bob-crouch-.045*air+.005*breath;
  b('Hips').position.z=rest.get('Hips').p.z+.012*run*movement;
  const sway=Math.sin(theta)*movement,stateVy=s.vy;
  pose('Spine',mix(2,17,run)*movement,2*sway,2.4*sway);
  pose('Chest',mix(1,12,run)*movement+.6*breath,-sway*mix(9,15,run),-2*sway);
  pose('L_Shoulder',0,-2.5*sway,1.5*sway);pose('R_Shoulder',0,-2.5*sway,1.5*sway);
  pose('Head',-mix(2,19,run)*movement,2*sway,1*sway);
  let armL=0,armR=0,bendL=12,bendR=14,spreadL=10,spreadR=10,twistR=0;
  for(const [s,off] of [['L',0],['R',.5]]){
    const foot=gaitFoot(phase+off,cycle,stance,mix(WALK.lift,RUN.lift,run),run);
    let z=foot.z*movement,y=foot.y*movement,roll=foot.roll;
    // Tuck knees while rising, extend for contact while falling.
    const rising=clamp((Number(stateVy)||0)/5,0,1),falling=clamp(-(Number(stateVy)||0)/5,0,1);
    // Lift both feet during the actual running flight interval, independent of gameplay jumping.
    y+=bounce*movement;
    const lead=s==='L'?1:-1;
    z=mix(z,lead*(.13-.09*falling)+.11*rising,air);
    y=mix(y,.13+.14*rising+.035*lead*(1-falling)-.095*falling,air);
    roll=mix(roll,18*rising-8*falling,air);
    leg(s,z,y,roll);
    const swing=-Math.cos((phase+off)*Math.PI*2-.25)*mix(29,53,run)*movement+run*13*movement;
    if(s==='L')armL=swing;else armR=swing;
  }
  // Elbows compress on the forward swing and extend on the return instead of locking at one angle.
  bendL=mix(18,76,run)*movement+12*(1-movement)+Math.cos(theta-.25)*mix(4,12,run)*movement;
  bendR=mix(22,72,run)*movement+14*(1-movement)-Math.cos(theta-.25)*mix(4,12,run)*movement;
  armL=mix(armL,25+35*clamp((Number(stateVy)||0)/5),air);
  armR=mix(armR,32+25*clamp((Number(stateVy)||0)/5),air);
  spreadL=spreadR=mix(10,27,air);
  bendL=mix(bendL,38,air);bendR=mix(bendR,48,air);
  if(attack>.002||build>.002){
    const p=building?clamp(1-((s.buildUntil||now)-now)/360):strikeP;
    const w=Math.max(attack,build);
    let [pitch,spread,elbow,yaw,torso,lean,offhand]=strikePose(building?'Build':strikeName,p);
    if(!building&&strikeName==='Punch L'){armL=mix(armL,pitch,w);spreadL=mix(spreadL,spread,w);bendL=mix(bendL,elbow,w);armR=mix(armR,offhand,w);bendR=mix(bendR,75,w);torso=-torso;}else{armR=mix(armR,pitch,w);spreadR=mix(spreadR,spread,w);bendR=mix(bendR,elbow,w);twistR=mix(0,yaw,w);armL=mix(armL,offhand,w);if(!building&&strikeName==='Punch R')bendL=mix(bendL,75,w);}
    pose('Chest',mix(1,12,run)*movement+lean*w,(-sway*mix(9,15,run))*(1-w)+torso*w,-3*sway);
    pose('Spine',mix(2,17,run)*movement+lean*.35*w,torso*.30*w,2*sway);
    pose('Head',-mix(2,19,run)*movement-lean*.35*w,-torso*.28*w,0);
  }
  arm('L',armL,spreadL,bendL);arm('R',armR,spreadR,bendR,twistR);
  pose('L_Hand',0,0,2*breath); // weapon hand/socket orientation stays unchanged
  lastPose=striking?strikeName:building?'Build':!grounded?(Number(stateVy)<0?'Fall':'Jump'):land>.05?'Land':run>.5?'Run':speed>.035?'Walk':'Idle';
  last={now,x:s.x,y:s.y,z:s.z,gait:s.gaitDistance,grounded,mode:s.mode};
  return lastPose;
 }
 return {update,reset};
}
