// WorldForge 1.7.7 — bounded simulation and adaptive geometry detail.
export function frameSteps(ms){
 const dt=Math.max(0,Math.min(.10,Number.isFinite(ms)?ms/1000:0));
 if(!dt)return [];
 const count=Math.ceil(dt/.025);
 return Array(count).fill(dt/count);
}
export function sphereDetail(n,r,mode,scale,mobile,dynamic){
 if(!dynamic||mode==='quality')return [Math.max(n,16),Math.max(r,10)];
 if(mode==='performance'||scale<=.75)return [Math.max(7,Math.min(12,n)),Math.max(4,Math.min(7,r))];
 if(mobile||scale<.95)return [Math.max(10,n),Math.max(6,r)];
 return [Math.max(n,16),Math.max(r,10)];
}
export function frameAllowed(now,last,paused,w,h,oldW,oldH){
 return !paused||w!==oldW||h!==oldH||now-last>=200;
}
export function damageDecision(health,immune,forceRespawn=false){
 if(immune>0)return {health,resetRun:false,respawn:forceRespawn};
 const next=health-1;return {health:next<=0?3:next,resetRun:next<=0,respawn:true};
}

// v1.9.0 beta: phase-locked frame pacing and bounded local diagnostics.
export function frameSchedule(now,due,fps,resized=false){
 if(![30,60].includes(fps))return {draw:true,next:0};
 const step=1000/fps;
 if(resized||!Number.isFinite(due)||due<=0||now-due>step*4)return {draw:true,next:now+step};
 if(now+.75<due)return {draw:false,next:due};
 return {draw:true,next:due+step*Math.max(1,Math.floor((now-due)/step)+1)};
}

export function frameSummary(samples){
 const good=(Array.isArray(samples)?samples:[]).filter(s=>s&&Number.isFinite(s.gap)&&s.gap>0&&s.gap<=250&&Number.isFinite(s.cpu)&&s.cpu>=0).slice(-120);
 if(!good.length)return {count:0,fps:null,p95:null,cpu:null};
 const gaps=good.map(s=>s.gap).sort((a,b)=>a-b),avg=gaps.reduce((a,b)=>a+b,0)/gaps.length;
 return {count:good.length,fps:Math.round(1000/avg*10)/10,p95:Math.round(gaps[Math.ceil(gaps.length*.95)-1]*10)/10,cpu:Math.round(good.reduce((a,b)=>a+b.cpu,0)/good.length*10)/10};
}

export function adaptiveScale(scale,rafMs,cap){
 const budget=cap===30?1000/30:1000/60;
 if(rafMs>budget*1.6)return Math.max(.55,scale-.1);
 if(rafMs<budget*1.12)return Math.min(1,scale+.05);
 return scale;
}

// v1.9.1: reusable sphere topology, mobile pixel budget, collected-prop skip.
export function sphereTemplate(n,r){
 const vertices=[],indices=[];
 for(let i=0;i<=r;i++){
  const t=i*Math.PI/r,st=i===0||i===r?0:Math.sin(t),ct=i===0?1:i===r?-1:Math.cos(t);
  for(let j=0;j<n;j++){const a=j*2*Math.PI/n;vertices.push(st*Math.cos(a),ct,st*Math.sin(a));}
 }
 for(let i=0;i<r;i++)for(let j=0;j<n;j++){
  const a=i*n+j,b=i*n+(j+1)%n,c=(i+1)*n+(j+1)%n,d=(i+1)*n+j;
  if(i!==0)indices.push(a,b,c);if(i!==r-1)indices.push(a,c,d);
 }
 return {vertices,indices};
}

export function appendEllipsoid(vertices,normals,template,x,y,z,rx,ry,rz,color){
 const v=template.vertices,points=new Float64Array(v.length),smooth=new Float64Array(v.length);
 for(let i=0;i<v.length;i+=3){
  const a=v[i],b=v[i+1],c=v[i+2];points[i]=x+rx*a;points[i+1]=y+ry*b;points[i+2]=z+rz*c;
  const nx=a/rx,ny=b/ry,nz=c/rz,len=Math.hypot(nx,ny,nz)||1;smooth[i]=nx/len;smooth[i+1]=ny/len;smooth[i+2]=nz/len;
 }
 for(const j of template.indices){const i=j*3;vertices.push(points[i],points[i+1],points[i+2],color[0],color[1],color[2]);normals.push(smooth[i],smooth[i+1],smooth[i+2]);}
}

export function resolutionFor(width,height,deviceRatio,scale,mode,coarse){
 const w=Math.max(1,Number(width)||1),h=Math.max(1,Number(height)||1);
 let ratio=Math.min(Math.max(.1,Number(deviceRatio)||1),1.8)*Math.min(1,Math.max(.55,Number(scale)||1));
 const budget=mode==='quality'?Infinity:mode==='performance'?(coarse?650000:1100000):coarse?1250000:Infinity;
 ratio=Math.min(ratio,Math.sqrt(budget/(w*h)));
 return {width:Math.max(1,Math.floor(w*ratio)),height:Math.max(1,Math.floor(h*ratio)),ratio,budget:Number.isFinite(budget)?budget:null};
}

export function dynamicVisible(kind,play,taken,opened){return !play||!(kind==='crystal'&&taken||kind==='loot'&&opened);}
