// Measured POSITION bounds from all 15 source GLBs, verified against the KTX2 variants.
// [source X, source Y, source Z, target height, local Y rotation in degrees].
export const MODEL_SPECS=Object.freeze({
 "tree": [
  0.8055003881454468,
  0.9818776249885559,
  1,
  1.8,
  0
 ],
 "pine": [
  0.6181384921073914,
  1,
  0.6525461077690125,
  2.18,
  0
 ],
 "rock": [
  0.9841703176498413,
  0.7563630938529968,
  1,
  0.66,
  0
 ],
 "bush": [
  0.9771507978439331,
  0.8444636464118958,
  1,
  0.65,
  0
 ],
 "flower": [
  0.7343814969062805,
  0.8601991534233093,
  1,
  0.35,
  0
 ],
 "mushroom": [
  0.8773694634437561,
  1,
  0.983047604560852,
  0.63,
  0
 ],
 "house": [
  0.8801854252815247,
  1,
  0.9926173686981201,
  3.2,
  0
 ],
 "bridge": [
  0.6456255316734314,
  0.42532914876937866,
  1,
  0.47636864662170414,
  0
 ],
 "fence": [
  0.5532808899879456,
  0.6942472457885742,
  1,
  0.7983843326568603,
  90
 ],
 "portal": [
  0.4270543158054352,
  0.8810262084007263,
  1,
  1.45,
  90
 ],
 "torch": [
  0.8297019004821777,
  1,
  0.7980483174324036,
  1.05,
  0
 ],
 "lantern": [
  0.6012405753135681,
  1,
  0.7876094579696655,
  1.35,
  0
 ],
 "barrel": [
  0.8846530914306641,
  1,
  0.9170347452163696,
  0.68,
  0
 ],
 "stall": [
  0.6706147193908691,
  0.8731216788291931,
  1,
  2.1,
  90
 ],
 "crystal": [
  0.6520659923553467,
  1,
  0.7410681247711182,
  0.62,
  0
 ]
});
export function modelFit(kind,size=null){
 const [x,y,z,h,yaw]=MODEL_SPECS[kind],s=size||[x,y,z],factor=h/s[1],turn=Math.abs(yaw)%180===90;
 return {factor,yaw,extent:[s[turn?2:0]*factor,h,s[turn?0:2]*factor]};
}
export const ASSETS=Object.freeze(Object.fromEntries(Object.keys(MODEL_SPECS).map(k=>[k,Object.freeze(modelFit(k).extent)])));
export const MODEL_DIMS=Object.freeze(Object.fromEntries(Object.entries(ASSETS).map(([k,[w,h,d]])=>[k,[w/2,d/2,h]])));
// Visual/placement bounds are conservative; collision footprints deliberately omit foliage and small overhangs.
// Torches, lanterns and other non-solid decorative assets remain passable.
export const SOLID_FOOTPRINTS=Object.freeze({tree:[.42,.42],pine:[.43,.43],fence:[MODEL_DIMS.fence[0],.25]});
export const BRIDGE_PROFILE=Object.freeze([[-.5,.10],[-.42,.12],[-.30,.155],[-.15,.247],[0,.270],[.15,.247],[.30,.158],[.42,.12],[.5,.10]]);
export const BRIDGE_SCALE=modelFit('bridge').factor;
export function bridgeDeck(x,z){
 const rawZ=z/BRIDGE_SCALE;
 if(Math.abs(x)>.22*BRIDGE_SCALE||Math.abs(rawZ)>.5)return null;
 for(let i=1;i<BRIDGE_PROFILE.length;i++){const a=BRIDGE_PROFILE[i-1],b=BRIDGE_PROFILE[i];if(rawZ<=b[0]+1e-8){const t=Math.max(0,Math.min(1,(rawZ-a[0])/(b[0]-a[0])));return (a[1]+(b[1]-a[1])*t)*BRIDGE_SCALE;}}
 return null;
}
// Align legacy procedural reserve/preview geometry to the same conservative target envelope.
export function fitReserve(vertices,normals,dims){
 if(!vertices.length)return;
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<vertices.length;i+=6)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],vertices[i+k]);hi[k]=Math.max(hi[k],vertices[i+k]);}
 const s=[2*dims[0]/Math.max(.0001,hi[0]-lo[0]),dims[2]/Math.max(.0001,hi[1]-lo[1]),2*dims[1]/Math.max(.0001,hi[2]-lo[2])],p=[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2];
 for(let i=0;i<vertices.length;i+=6)for(let k=0;k<3;k++)vertices[i+k]=(vertices[i+k]-p[k])*s[k];
 for(let i=0;i<normals.length;i+=3){const a=normals[i]/s[0],b=normals[i+1]/s[1],c=normals[i+2]/s[2],len=Math.hypot(a,b,c)||1;normals[i]=a/len;normals[i+1]=b/len;normals[i+2]=c/len;}
}
