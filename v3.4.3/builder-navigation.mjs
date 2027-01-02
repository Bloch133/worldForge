import {terrain} from './terrain.mjs';
// WorldForge 3.3.5: pure editor camera math, independent of gameplay.
export const LIMITS={get zoom(){return [.18,2.1*terrain.SIZE/23];},pitch:[.35,1.52],get pan(){return [-17-(terrain.SIZE-23)/2,17+(terrain.SIZE-23)/2];}};
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export function angleDelta(a,b){return Math.atan2(Math.sin(b-a),Math.cos(b-a));}
export function normalize(v){return {yaw:Math.atan2(Math.sin(v.yaw),Math.cos(v.yaw)),pitch:clamp(v.pitch,...LIMITS.pitch),zoom:clamp(v.zoom,...LIMITS.zoom),panX:clamp(v.panX,...LIMITS.pan),panZ:clamp(v.panZ,...LIMITS.pan)};}
export function pair(points){if(points.length<2)return null;const [a,b]=points,dx=b.x-a.x,dy=b.y-a.y;return {ids:[a.id,b.id],x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(dx,dy)),angle:Math.atan2(dy,dx)};}
export function plane(v,p,box,flat=false){
 const w=Math.max(1,box.width),h=Math.max(1,box.height),x=p.x-box.left-w/2,y=p.y-box.top-h/2,cy=Math.cos(v.yaw),sy=Math.sin(v.yaw);
 if(flat){const scale=32*v.zoom/Math.min(w,h);return {x:v.panX+(x*cy+y*sy)*scale,z:v.panZ+(-x*sy+y*cy)*scale};}
 const cp=Math.cos(v.pitch),sp=Math.sin(v.pitch),radius=32*v.zoom,eyeX=v.panX+sy*cp*radius,eyeZ=v.panZ+cy*cp*radius;
 const rx=2*x/h/1.75,uy=-2*y/h/1.75;
 const dx=-sy*cp+cy*rx-sy*sp*uy,dy=-sp+cp*uy,dz=-cy*cp-sy*rx-cy*sp*uy;
 if(dy>=-.10)return null;
 const t=-sp*radius/dy;if(!Number.isFinite(t)||t<0||t>radius*5)return null;
 return {x:eyeX+dx*t,z:eyeZ+dz*t};
}
export function anchor(before,after,from,to,box,flat=false){
 const v=normalize(after),a=plane(before,from,box,flat),b=plane(v,to,box,flat);
 if(a&&b){v.panX+=a.x-b.x;v.panZ+=a.z-b.z;}
 else{const unit=32*v.zoom/Math.max(1,box.height),dx=-(to.x-from.x)*unit,dz=-(to.y-from.y)*unit;v.panX+=dx*Math.cos(v.yaw)+dz*Math.sin(v.yaw);v.panZ+=-dx*Math.sin(v.yaw)+dz*Math.cos(v.yaw);}
 return normalize(v);
}
export function gesture(v,a,b,box,flat=false){
 if(!a||!b||a.ids.some((id,i)=>id!==b.ids[i]))return normalize(v);
 const next={...v,zoom:v.zoom*a.d/b.d,yaw:v.yaw+angleDelta(a.angle,b.angle)};
 return anchor(v,next,a,b,box,flat);
}
export function panKeys(v,x,z,dt){const len=Math.max(1,Math.hypot(x,z)),step=clamp(dt,0,.05)*Math.max(3,10*v.zoom);return normalize({...v,panX:v.panX+(x*Math.cos(v.yaw)+z*Math.sin(v.yaw))*step/len,panZ:v.panZ+(-x*Math.sin(v.yaw)+z*Math.cos(v.yaw))*step/len});}
