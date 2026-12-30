// Adaptive quality uses drawn-frame samples, not raw requestAnimationFrame rate.
// Larger tier = less rendering work. Only play-mode Auto graphics enables it.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const NAMES=['Høj','Balanceret','Performance','Batteri / stabilitet'];
export function initialAdaptive(mobile,now=0){return {tier:mobile?1:0,bad:0,good:0,lastChange:now,lastCheck:now,reason:'Startprofil',changes:0};}
export function qualityTier(tier,profile={}){
 const i=clamp(Math.round(tier)||0,0,3),safe=!!profile.safe;
 const scale=(safe?[.90,.80,.70,.55]:[1,.85,.70,.55])[i];
 return {tier:i,name:NAMES[i],scale:Math.min(profile.renderMax||1,scale),vegetation:[1,1,.65,.40][i],lod:[1,1,.85,.70][i],distance:i<2?null:safe?(i===2?21:17):(i===2?50:30),autoShadows:i<2,motes:i<2};
}
export function capFPS(profile,selected){return profile.safe?Math.min(30,selected||30):selected===30?30:60;}
export function stepAdaptive(state,summary,target,now){
 if(!summary||summary.count<24||now-state.lastCheck<2700)return state;
 const budget=1000/target,severe=summary.fps<target*.68||summary.p95>budget*2.15||summary.cpu>budget*1.10;
 const bad=severe||summary.fps<target*.87||summary.p95>budget*1.45||summary.cpu>budget*.82;
 const good=!bad&&summary.fps>=target*.96&&summary.p95<=budget*1.22&&summary.cpu<budget*.58;
 const next={...state,lastCheck:now,bad:bad?state.bad+1:0,good:good?state.good+1:0};
 if(state.tier<3&&(severe||next.bad>=2)&&now-state.lastChange>=3000){
  return {...next,tier:state.tier+1,bad:0,good:0,lastChange:now,changes:state.changes+1,reason:severe?'Høj belastning':'Vedvarende lav performance'};
 }
 if(state.tier>0&&next.good>=4&&now-state.lastChange>=12000){
  return {...next,tier:state.tier-1,bad:0,good:0,lastChange:now,changes:state.changes+1,reason:'Stabil performance'};
 }
 return next;
}
export function adaptiveDistance(base,tier,locked,editor){
 if(editor||locked||!tier||!tier.distance||tier.distance>=base.far)return base;
 const far=tier.distance;
 return {far,fogNear:Math.max(5,Math.round(far*.45)),fogFar:far-2,prefetch:3};
}
export function activeTier(enabled,mode,graphics,profile){return !!enabled&&mode==='play'&&graphics==='auto'&&!profile.low;}
