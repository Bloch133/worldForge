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
