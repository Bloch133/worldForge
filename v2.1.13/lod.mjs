// LOD choice uses distance from the active camera; larger objects retain detail longer.
// Hysteresis prevents oscillation around thresholds. Editor and ?lod=off keep LOD 0.
export const RATIOS=[1,.40,.10];
export function chooseLOD(distance,scale=1,previous=0,{low=false,high=false,editor=false,disabled=false,factor:qualityFactor=1}={}){
 if(editor||disabled||!Number.isFinite(distance))return 0;
 const factor=Math.max(.65,Math.min(2.2,Math.sqrt(Math.max(.25,scale))))*(low?.8:high?1.25:1)*Math.max(.65,Math.min(1,qualityFactor));
 const a=5*factor,b=12*factor,h=.7*factor;
 if(previous===0)return distance>b+h?2:distance>a+h?1:0;
 if(previous===1)return distance<a-h?0:distance>b+h?2:1;
 return distance<a-h?0:distance<b-h?1:2;
}
export function cameraDistance(o,eye){return Math.hypot(o.x-eye[0],(o.y||0)-eye[1],o.z-eye[2]);}
export function triangles(geometry){return Math.floor((geometry.index?.count||geometry.attributes.position?.count||0)/3);}
export function countIndices(indices,vertices){return !!indices&&indices.length>=3&&indices.length%3===0&&indices.every(i=>Number.isInteger(i)&&i>=0&&i<vertices);}
