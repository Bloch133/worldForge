// NPC conversation is based on actual NPC position, not enemy sight or render culling.
export function nearest(objects,states,player,height,blocked=()=>false){
 let best=null,dist=Infinity;
 for(const o of objects){if(o.obj!=='npc')continue;const e=states.get(o.id)||o,d=Math.hypot(e.x-player.x,e.z-player.z);if(d>1.25+.18*o.scale||d>=dist)continue;const y=height(e.x,e.z);if(Math.abs(player.y-y)>.85)continue;
 let clear=true;const a=y+.55*o.scale,b=player.y+.42;
 for(let t=.18;t<d-.18;t+=.12){const f=t/d,x=e.x+(player.x-e.x)*f,z=e.z+(player.z-e.z)*f,eye=a+(b-a)*f;if(height(x,z)>eye+.12||blocked(x,z,eye)){clear=false;break;}}
 if(clear){best=o;dist=d;}
 }return best;
}
