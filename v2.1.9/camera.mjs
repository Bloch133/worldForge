// WorldForge 1.9.3.4: close third-person orbit camera. World physics is unchanged.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const PLAY_PITCH=.25;
export const PLAY_DISTANCE=4.95;
export const PLAY_ZOOM=[.82,1.65];
export const PLAY_TILT=[-.08,.67];
export const RECENTER_DELAY=300;
export function behindHeading(dir){return (Number.isFinite(dir)?dir:Math.PI)+Math.PI;}
// The same focal value drives the Three.js camera, legacy projection and streaming frustum.
export function fovProfile(aspect=1.8,mode='wide'){
 const portrait=aspect<1;
 if(mode==='wide')return portrait?1.36:1.55;
 const degrees=mode==='narrow'?(portrait?60:52):(portrait?64:58);
 return 1/Math.tan(degrees*Math.PI/360);
}
// Distances are world units measured along the camera's forward axis.
export function distanceProfile(mode='wide',build=false){
 if(build||mode==='wide')return {far:140,fogNear:null,fogFar:null,prefetch:0};
 if(mode==='short')return {far:17,fogNear:7,fogFar:15,prefetch:3};
 return {far:25,fogNear:12,fogFar:23,prefetch:3};
}
export function cameraFov(focal,aspect=1.8){
 return {vertical:2*Math.atan(1/focal)*180/Math.PI,horizontal:2*Math.atan(aspect/focal)*180/Math.PI};
}
export function thirdPersonPose({x,y,z,scale=.5,yaw=0,pitch=PLAY_PITCH,zoom=1,aspect=1.8,fovMode='wide'}){
 scale=[.5,.7,1].includes(scale)?scale:.5;
 pitch=clamp(pitch,...PLAY_TILT);zoom=clamp(zoom,...PLAY_ZOOM);
 const distance=scale*PLAY_DISTANCE*zoom*(aspect<1?1.12:1);
 const back=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
 const target=[x,y+scale*1.12,z];
 return {target,eye:target.map((v,i)=>v+back[i]*distance),distance,focal:fovProfile(aspect,fovMode)};
}
// Approximate collision by walking a short segment toward the camera.
// Obstacle callback includes terrain and nearby solid object bounds.
export function safeDistance(pose,blocked,min=.30){
 const {target,eye,distance}=pose,steps=Math.max(12,Math.ceil(distance/.09));
 for(let i=1;i<=steps;i++){
  const t=i/steps,p=target.map((v,k)=>v+(eye[k]-v)*t);
  if(blocked(...p))return Math.min(distance,Math.max(min,distance*(i-1)/steps-.075));
 }
 return distance;
}
export function cameraFollow(previous,goal,dt){
 if(!previous||!Number.isFinite(dt)||dt<0||dt>.3||Math.hypot(...goal.map((v,i)=>v-previous[i]))>1.5)return goal.slice();
 const a=1-Math.exp(-dt/.055);
 return previous.map((v,i)=>v+(goal[i]-v)*a);
}
export function easeDistance(previous,desired,dt){
 if(!Number.isFinite(previous)||dt<0||dt>.3||desired<=previous)return desired;
 return previous+(desired-previous)*(1-Math.exp(-dt/.25));
}

// Camera orientation is independent of character facing while the player moves.
// Rear recentering only starts after movement and manual camera input stop.
export function angleDelta(from,to){return Math.atan2(Math.sin(to-from),Math.cos(to-from));}
export function cameraIntent({view,dir,dt,now,holdUntil=0,moving=false,manual=false}){
 if(moving||manual)return {view:{...view},holdUntil:now+RECENTER_DELAY};
 if(now<holdUntil)return {view:{...view},holdUntil};
 const step=Number.isFinite(dt)?clamp(dt,0,.05):0;
 const a=1-Math.exp(-step/.26);
 const dy=angleDelta(view.yaw,behindHeading(dir));
 const yaw=Math.abs(dy)<.003?view.yaw+dy:view.yaw+clamp(dy*a,-2.7*step,2.7*step);
 const pitch=Math.abs(view.pitch-PLAY_PITCH)<.002?PLAY_PITCH:view.pitch+(PLAY_PITCH-view.pitch)*a;
 const zoom=Math.abs(view.zoom-1)<.002?1:view.zoom+(1-view.zoom)*a;
 return {view:{yaw,pitch,zoom},holdUntil};
}
// Screen-relative control basis, used directly on every physics step.
export function movementWorld(x,z,yaw){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 return {x:x*c+z*s,z:-x*s+z*c};
}
export function orbitInput(dx,dy,prefs,gesture=false){
 const scale=clamp(Number(prefs.camera)||100,50,150)/100;
 return {yaw:-dx*(gesture?.004:.0058)*scale,pitch:dy*(gesture?.003:.0045)*scale*(prefs.invertY?-1:1)};
}

// Segment vs world-space bounds, using actual static-mesh extents.
export function segmentBox(from,to,lo,hi,pad=.035){
 let t0=0,t1=.995;
 for(let k=0;k<3;k++){
  const d=to[k]-from[k],a=lo[k]-pad,b=hi[k]+pad;
  if(Math.abs(d)<1e-8){if(from[k]<a||from[k]>b)return false;continue;}
  let x=(a-from[k])/d,y=(b-from[k])/d;if(x>y)[x,y]=[y,x];
  t0=Math.max(t0,x);t1=Math.min(t1,y);if(t0>t1)return false;
 }
 return t1>=0&&t0<=.995;
}
export function occludingRanges(ranges,eye,hero,scale){
 const targets=[.32,.82,1.30].map(h=>[hero.x,hero.y+h*scale,hero.z]);
 return new Set(ranges.filter(r=>targets.some(t=>segmentBox(eye,t,r.lo,r.hi))).map(r=>r.id));
}
// Only split the static mesh at faded ranges. Adjacent spans are merged.
export function visibilityGroups(count,ranges,hidden){
 const groups=[];let cursor=0;
 function add(start,count,material){if(count<=0)return;const last=groups[groups.length-1];if(last&&last.material===material&&last.start+last.count===start)last.count+=count;else groups.push({start,count,material});}
 for(const r of ranges){if(!hidden.has(r.id))continue;add(cursor,r.start-cursor,0);add(r.start,r.count,1);cursor=r.start+r.count;}
 add(cursor,count-cursor,0);return groups;
}
