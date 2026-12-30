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
