// 3.3.3 — scale-aware conversation range and stable target selection.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export function range(npcScale=1,heroScale=1){
 const n=clamp(Number(npcScale)||1,.25,3),h=clamp(Number(heroScale)||1,.25,3);
 return clamp(1.45+.23*n+.18*h,1.55,2.4);
}
export function nearest(objects,states,player,height,blocked=()=>false,opts={}){
 if(!player||![player.x,player.y,player.z].every(Number.isFinite))return null;
 const hero=clamp(Number(opts.heroScale)||1,.25,3),previous=opts.previousId;
 let best=null,dist=Infinity,retained=null,retainedDist=Infinity;
 for(const o of objects){
  if(o.obj!=='npc')continue;
  const e=states.get(o.id)||o,d=Math.hypot(e.x-player.x,e.z-player.z),scale=clamp(Number(o.scale)||1,.25,3);
  const limit=range(scale,hero)+(o.id===previous? .24:0);
  if(!Number.isFinite(d)||d>limit)continue;
  const ground=typeof opts.npcHeight==='function'?opts.npcHeight(o,e):height(e.x,e.z);
  if(!Number.isFinite(ground)||Math.abs(player.y-ground)>clamp(.65+.2*scale+.15*hero,.8,1.4))continue;
  const a=ground+.58*scale,b=player.y+.50*hero;
  let clear=true;
  for(let t=.12;t<d-.12;t+=.10){
   const f=t/d,x=e.x+(player.x-e.x)*f,z=e.z+(player.z-e.z)*f,eye=a+(b-a)*f;
   if(height(x,z)>eye+.12||blocked(x,z,eye)){clear=false;break;}
  }
  if(!clear)continue;
  if(o.id===previous){retained=o;retainedDist=d;}
  if(d<dist){best=o;dist=d;}
 }
 return retained&&retainedDist<=dist+.30?retained:best;
}
