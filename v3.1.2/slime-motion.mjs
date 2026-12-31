// WorldForge 3.1.2 — distance-driven elastic locomotion.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:0));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const mix=(a,b,t)=>a+(b-a)*t;
const TAU=Math.PI*2;
export function createMotion(){return {phase:0,weight:0,run:0,stopped:1};}
export function advanceMotion(m,distance,dt,scale=1,state='idle'){
 dt=clamp(dt,0,.1);scale=clamp(scale,.35,3);
 const speed=dt>0?Math.max(0,distance)/dt:0;
 const moving=distance>.00015&&speed>.025&&!['windup','recover','dead'].includes(state);
 m.run=mix(m.run,state==='chase'?1:0,1-Math.exp(-dt*12));
 if(moving){
  if(m.stopped>.22)m.phase=0;
  m.stopped=0;
  const stride=mix(.26,.39,m.run)*clamp(Math.sqrt(scale),.65,1.65);
  m.phase=(m.phase+Math.min(distance,.20)/stride)%1;
  m.weight=mix(m.weight,1,1-Math.exp(-dt*14));
 }else{
  m.stopped+=dt;
  m.weight=mix(m.weight,0,1-Math.exp(-dt*19));
  if(m.stopped>.30){m.weight=0;m.phase=0;}
 }
 return m;
}
export function hopPose(phase,run=0){
 const p=((phase%1)+1)%1,r=clamp(run),rise=.14,land=.76;
 let y=1,lift=0;
 if(p<rise){const q=p/rise;y=1-.22*Math.sin(Math.PI*q)+.10*smooth(q);}
 else if(p<land){const q=(p-rise)/(land-rise),arc=4*q*(1-q);lift=mix(.075,.145,r)*arc;y=1+.10*(1-q)+.11*Math.sin(Math.PI*q);}
 else {const q=(p-land)/(1-land);y=1-.24*Math.sin(Math.PI*Math.min(1,q*2.0))*(1-smooth(q))+.055*Math.sin(q*TAU*1.5)*(1-q);}
 return {y:clamp(y,.73,1.22),lift};
}
export function motionPose(m,now=0,seed=0,state='idle',windup=0,hit=0,recover=0,reduced=false){
 const a=m||{phase:0,weight:0,run:0};
 const w=clamp(a.weight),r=clamp(a.run),hop=hopPose(a.phase||0,r);
 const ambient=reduced?0:Math.sin((now+seed)*.0042)*.034+Math.sin((now+seed)*.009)*.009;
 let y=mix(1+ambient*(1-w),hop.y,w),lift=hop.lift*w,asym=reduced?0:Math.sin((a.phase||0)*TAU*2)*.027*w;
 if(state==='windup'){const charge=smooth(windup);y=mix(y,1-.23*charge,.90);lift*=1-charge;}
 if(state==='recover'){const q=clamp(recover);y+=.075*Math.sin(q*TAU*2)*Math.exp(-q*3);}
 const hurt=smooth(hit);y-=.14*hurt;asym+=reduced?0:.045*hurt*Math.sin((now+seed)*.065);
 if(reduced){y=1+(y-1)*.52;lift*=.60;asym=0;}
 y=clamp(y,.70,1.24);
 const width=1/Math.sqrt(y);
 return {x:width*(1+asym),y,z:width/(1+asym),lift:Math.max(0,lift)};
}
