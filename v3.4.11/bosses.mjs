// WorldForge 3.4.11 — optional boss configuration, separate from ordinary enemies.
const num=(v,d,l,h)=>Number.isFinite(v)?Math.max(l,Math.min(h,v)):d;
export function config(v={}){
 v=v&&typeof v==='object'?v:{};
 return {enabled:v.enabled===true,name:typeof v.name==='string'&&v.name.trim()?v.name.trim().slice(0,40):'Boss',phases:v.phases===2?2:3,special:v.special==='none'?'none':'shockwave',radius:num(v.radius,2.4,1,5),damage:num(v.damage,2,0,5),cooldown:num(v.cooldown,7,3,20),gold:Math.round(num(v.gold,50,0,500)),potion:Math.round(num(v.potion,2,0,20)),shield:Math.round(num(v.shield,1,0,20))};
}
export function phase(hp,max,count=3){const ratio=max>0?hp/max:0;return count===2?(ratio>.5?1:2):(ratio>2/3?1:ratio>1/3?2:3);}
export function create(o,e){return {c:config(o.boss),base:{...e.config},phase:1,next:2.5,cast:null,flash:null,rewarded:false};}
export function advance(s,e,player,time,api){
 if(e.hp<=0){s.cast=null;return {hold:false,damage:0,changed:false};}
 const nextPhase=phase(e.hp,e.max,s.c.phases),changed=nextPhase!==s.phase;s.phase=nextPhase;
 const step=nextPhase-1;
 e.config={...s.base,speed:Math.min(3,s.base.speed*(1+step*.18)),damage:Math.min(10,s.base.damage*(1+step*.25)),attackSpeed:Math.min(4,s.base.attackSpeed*(1+step*.25))};
 if(s.flash&&time>=s.flash.until)s.flash=null;
 if(s.cast){
  if(time<s.cast.until)return {hold:true,damage:0,changed};
  const c=s.cast;s.cast=null;s.flash={...c,until:time+.28};s.next=time+s.c.cooldown*(nextPhase===3?.8:1);
  const close=Math.hypot(player.x-c.x,player.z-c.z)<=c.radius;
  const hit=close&&Math.abs(player.y-api.height(c.x,c.z))<.65&&api.visible(c,player);
  e.state='recover';e.until=time+.50;
  return {hold:true,damage:hit?s.c.damage:0,changed};
 }
 if(s.c.special==='shockwave'&&nextPhase>=2&&time>=s.next&&e.state!=='windup'&&!e.knockback&&Math.hypot(player.x-e.x,player.z-e.z)<=s.c.radius+1&&api.visible(e,player)){
  s.cast={x:e.x,z:e.z,radius:s.c.radius,until:time+1.15};return {hold:true,damage:0,changed};
 }
 return {hold:false,damage:0,changed};
}
export function claim(s,e){if(!s||s.rewarded||e.hp>0)return null;s.rewarded=true;return {gold:s.c.gold,potion:s.c.potion,shield:s.c.shield};}
