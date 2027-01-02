// WorldForge 1.6.4 — procedural environmental dressing, sampled against the actual terrain.
export function makeEnvironment(world,heightAt,weightsAt,contains,water,low=false){
 let seed=846321;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const grass=[],flowers=[],reeds=[],shore=[],motes=[];
 const half=(world.terrain?.size||23)/2,spacing=(low?.63:.36)*Math.sqrt(half/11.5),limit=low?850:2400;
 const occupied=(x,z)=>Math.hypot(x-world.spawn.x,z-world.spawn.z)<.65||world.placed.some(o=>Math.abs(o.x-x)<o.scale*1.1+.2&&Math.abs(o.z-z)<o.scale*1.1+.2&&contains(o,x,z,.14));
 for(let z=-half+.3;z<half-.3;z+=spacing)for(let x=-half+.3;x<half-.3;x+=spacing){
  const px=x+rnd()*spacing,pz=z+rnd()*spacing,py=heightAt(world,px,pz),weights=weightsAt(world,px,pz),chance=rnd(),rotation=rnd()*Math.PI*2;
  if(Math.abs(px)>half-.15||Math.abs(pz)>half-.15||occupied(px,pz))continue;
  const slope=Math.hypot(heightAt(world,px+.12,pz)-heightAt(world,px-.12,pz),heightAt(world,px,pz+.12)-heightAt(world,px,pz-.12))/.24;
  if(py>water+.12&&slope<.9&&weights[0]>.7&&chance<.75){
   grass.push({x:px,y:py,z:pz,rotation,scale:.65+rnd()*.65,tint:rnd()});
   if(chance<.045)flowers.push({x:px,y:py,z:pz,rotation,scale:.65+rnd()*.55,tint:rnd()});
   if(chance<.012)motes.push({x:px,y:py+.25+rnd()*.8,z:pz,phase:rnd()*6.28});
  }
  if(py>water+.025&&py<water+.16&&slope<1.4&&chance<.45)reeds.push({x:px,y:py,z:pz,rotation,scale:.6+rnd()*.6,tint:rnd()});
 }
 // Marching triangles with the same mesh diagonal as terrain. Build a water-side
 // ribbon for foam, not another coplanar land surface.
 const step=.25,level=water+.001;
 function contour(a,b,c){
  const vertices=[a,b,c],hits=[];
  for(let k=0;k<3;k++){const p=vertices[k],q=vertices[(k+1)%3];if((p[1]>level)===(q[1]>level))continue;
   const t=(level-p[1])/(q[1]-p[1]);hits.push([p[0]+(q[0]-p[0])*t,p[2]+(q[2]-p[2])*t]);}
  if(hits.length!==2)return;const [p,q]=hits;if(Math.hypot(q[0]-p[0],q[1]-p[1])<.001)return;
  const wet=vertices.find(p=>p[1]<=level);if(!wet)return;
  const dx=q[0]-p[0],dz=q[1]-p[1],n=Math.hypot(dx,dz),nx=-dz/n,nz=dx/n,sign=((wet[0]-p[0])*nx+(wet[2]-p[1])*nz)>=0?1:-1;
  shore.push({ax:p[0],az:p[1],bx:q[0],bz:q[1],nx:nx*sign,nz:nz*sign});
 }
 for(let z=-half;z<half;z+=step)for(let x=-half;x<half;x+=step){
  const a=[x,heightAt(world,x,z),z],b=[x+step,heightAt(world,x+step,z),z],c=[x+step,heightAt(world,x+step,z+step),z+step],d=[x,heightAt(world,x,z+step),z+step];
  contour(a,d,c);contour(a,c,b);
 }
 // Uniformly subsample all candidates rather than exhausting the budget in early rows.
 function budget(list,max){for(let i=list.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[list[i],list[j]]=[list[j],list[i]];}if(list.length>max)list.length=max;}
 budget(grass,limit);budget(flowers,low?45:130);budget(reeds,low?45:100);budget(motes,36);
 return {grass,flowers,reeds,shore,motes};
}
