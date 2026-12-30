// View-dependent asset residency. Pure camera tests, independent of gameplay.
// Bounding spheres are checked against the camera's four side planes and near/far planes.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export function sphereInView(cam,center,radius,padding=1){
 if(!cam||!center||!Number.isFinite(radius)||radius<0)return true;
 const v=center.map((p,i)=>p-cam.eye[i]),z=dot(v,cam.F),x=dot(v,cam.R),y=dot(v,cam.U);
 const ty=padding/Math.max(.01,cam.focal),tx=ty*Math.max(.01,cam.aspect);
 const far=(Number.isFinite(cam.far)?cam.far:140)+(padding>1?(cam.prefetch||0):0);
 if(z+radius<.075||z-radius>far)return false;
 return Math.abs(x)-z*tx<=radius*Math.hypot(1,tx)&&Math.abs(y)-z*ty<=radius*Math.hypot(1,ty);
}
export function objectSphere(o,y,dims,extent=null){
 const s=Number.isFinite(o.scale)?o.scale:1,d=dims||[.5,.5,1.5];
 const width=Math.max(d[0],extent?extent[0]/2:0)*s,depth=Math.max(d[1],extent?extent[2]/2:0)*s,height=Math.max(d[2],extent?extent[1]:0)*s;
 return {center:[o.x,y+height/2,o.z],radius:Math.hypot(width,depth,height/2)+.18};
}
export function selectView(items,cam,now,previous,describe,{near=null,padding=1.30,hold=1400}={}){
 const next=new Map(),ranked=[];
 for(const o of items){
  const b=describe(o),direct=sphereInView(cam,b.center,b.radius,1),buffer=direct||sphereInView(cam,b.center,b.radius,padding)||(near&&Math.hypot(o.x-near.x,o.z-near.z)<2.1+b.radius);
  const old=previous.get(o.id);
  if(buffer||old!==undefined&&now-old<hold){next.set(o.id,buffer?now:old);ranked.push({o,priority:direct?0:buffer?1:2,distance:Math.hypot(b.center[0]-cam.eye[0],b.center[1]-cam.eye[1],b.center[2]-cam.eye[2])});}
 }
 ranked.sort((a,b)=>a.priority-b.priority||a.distance-b.distance);
 return {seen:next,items:ranked.map(x=>x.o),visible:ranked.filter(x=>x.priority===0).length};
}
