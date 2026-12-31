// WorldForge 3.0.1 – distance-driven procedural locomotion for the 001 rig.
// No root motion or physics changes. All targets are in model metres.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const rad=Math.PI/180;
export function gaitFoot(phase,cycle,stance,lift){
 const p=((phase%1)+1)%1,travel=cycle*stance;
 if(p<stance)return {z:travel*(.5-p/stance),y:0,plant:true};
 const t=(p-stance)/(1-stance);
 return {z:travel*(smooth(t)-.5),y:lift*Math.sin(Math.PI*t)**1.35,plant:false};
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
  target.z+=offset;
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
 let lastPose='Idle';
 function reset(){phase=speed=run=clock=land=air=attack=build=0;last=null;}
 function update(s,scale){
  const now=Number(s.now)||0,raw=last?(now-last.now)/1000:0,dt=clamp(raw,0,.1);
  const distance=last&&Number.isFinite(s.gaitDistance)&&Number.isFinite(last.gait)?Math.max(0,s.gaitDistance-last.gait):last?Math.hypot(s.x-last.x,s.z-last.z):0;
  const discontinuity=!last||raw<0||raw>.3||distance>1.5||last.mode!==s.mode||Math.abs(s.y-last.y)>2;
  if(discontinuity){reset();}
  const delta=discontinuity?0:distance;
  const grounded=s.grounded!==false,playing=s.mode!=='build';
  const wanted=playing?clamp(Number(s.speed)||0):0;
  const alpha=discontinuity?1:1-Math.exp(-dt/.09);
  speed=mix(speed,wanted,alpha);run=mix(run,smooth((speed-.40)/.38),alpha);
  if(wanted<.015&&speed<.025)speed=0;
  const movement=smooth(speed/.17),cycle=mix(.62,1.08,run),stance=mix(.64,.48,run);
  if(grounded&&playing&&scale>0&&delta>0)phase=(phase+delta/(cycle*scale))%1;
  clock+=dt;const theta=phase*Math.PI*2;
  if(last&&!last.grounded&&grounded)land=1;
  land=Math.max(0,land-dt/.24);
  air=mix(air,grounded?0:1,discontinuity?1:1-Math.exp(-dt/.055));
  const striking=playing&&Number.isFinite(s.attackProgress)&&s.attackProgress>=0&&s.attackProgress<1;
  const building=!playing&&(s.buildUntil||0)>now;
  attack=mix(attack,striking?1:0,discontinuity?1:1-Math.exp(-dt/.045));
  build=mix(build,building?1:0,discontinuity?1:1-Math.exp(-dt/.06));
  for(const n of names){b(n).position.copy(rest.get(n).p);b(n).quaternion.copy(rest.get(n).q);}
  const bob=movement*(mix(.012,.035,run)*(.5-.5*Math.cos(theta*2)));
  const crouch=.09*Math.sin(Math.PI*land);
  b('Hips').position.y=rest.get('Hips').p.y-movement*mix(.065,.105,run)+bob-crouch-.045*air;
  const sway=Math.sin(theta)*movement,stateVy=s.vy;
  pose('Spine',mix(3,14,run)*movement,0,2*sway);
  pose('Chest',mix(0,9,run)*movement,-sway*mix(7,12,run),-2*sway);
  pose('Head',-mix(2,12,run)*movement,2*sway,1*sway);
  let armL=0,armR=0,bendL=12,bendR=14,spreadL=10,spreadR=10,twistR=0;
  for(const [s,off] of [['L',0],['R',.5]]){
    const foot=gaitFoot(phase+off,cycle,stance,mix(.09,.20,run));
    let z=foot.z*movement,y=foot.y*movement,roll=foot.plant?0:12*Math.sin(Math.PI*clamp(((phase+off)%1-stance)/(1-stance)));
    // Tuck knees while rising, extend for contact while falling.
    const rising=clamp((Number(stateVy)||0)/5,0,1),falling=clamp(-(Number(stateVy)||0)/5,0,1);
    z=mix(z,(s==='L'?.10:-.10)*(1-falling*.65)+.08*rising,air);
    y=mix(y,.11+.14*rising-.08*falling,air);roll=mix(roll,12*(1-falling),air);
    leg(s,z,y,roll);
    const swing=-Math.cos((phase+off)*Math.PI*2)*mix(23,43,run)*movement;
    if(s==='L')armL=swing;else armR=swing;
  }
  bendL=bendR=mix(12,65,run)*movement+12*(1-movement);
  armL=mix(armL,25+35*clamp((Number(stateVy)||0)/5),air);
  armR=mix(armR,32+25*clamp((Number(stateVy)||0)/5),air);
  spreadL=spreadR=mix(10,27,air);
  bendL=mix(bendL,38,air);bendR=mix(bendR,48,air);
  if(attack>.002||build>.002){
    const p=striking?clamp(s.attackProgress):building?clamp(1-((s.buildUntil||now)-now)/360):1;
    const wind=p<.23?smooth(p/.23):p<.52?1-smooth((p-.23)/.29):0;
    const strike=p<.23?0:p<.52?smooth((p-.23)/.29):1-smooth((p-.52)/.48);
    const w=Math.max(attack,build);
    armR=mix(armR,-45*wind+100*strike,w);
    spreadR=mix(spreadR,32+38*wind+16*strike,w);
    bendR=mix(bendR,65*wind+15*strike+15,w);
    twistR=mix(0,30*wind-48*strike,w);
    armL=mix(armL,-12+18*strike,w);
    pose('Chest',movement*mix(0,9,run)+15*strike*w,(38*wind-42*strike)*w,-5*strike*w);
    pose('Spine',movement*mix(3,14,run)+7*strike*w,(12*wind-18*strike)*w,2*sway);
    pose('Head',-4,(-12*wind+10*strike)*w,0);
  }
  arm('L',armL,spreadL,bendL);arm('R',armR,spreadR,bendR,twistR);
  lastPose=striking?'Attack':building?'Build':!grounded?(Number(stateVy)<0?'Fall':'Jump'):land>.05?'Land':speed>.64?'Run':speed>.035?'Walk':'Idle';
  last={now,x:s.x,y:s.y,z:s.z,gait:s.gaitDistance,grounded,mode:s.mode};
  return lastPose;
 }
 return {update,reset};
}
