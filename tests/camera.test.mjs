import assert from 'node:assert/strict';
import {thirdPersonPose,behindHeading,safeDistance,cameraFollow,easeDistance,PLAY_PITCH} from '../camera.mjs';
let n=0;const check=(v,m)=>{assert.ok(v,m);n++;};
for(const scale of [.5,.7,1])for(const aspect of [.6,1,1.8,2.2]){
 const p=thirdPersonPose({x:1,y:2,z:3,scale,aspect,yaw:behindHeading(Math.PI)});
 check(p.eye[2]>p.target[2],'behind spawn');
 check(p.distance<5*scale,'close camera');
 check(p.eye[1]>p.target[1]&&p.eye[1]-p.target[1]<scale,'low pitch');
 check(safeDistance(p,()=>false)===p.distance,'clear camera');
 check(safeDistance(p,(x,y,z)=>z>3.6)<p.distance,'obstruction');
}
check(cameraFollow(null,[1,2,3],.016).join()==='1,2,3','initial');
check(cameraFollow([0,0,0],[10,0,0],.016)[0]===10,'teleport');
check(cameraFollow([0,0,0],[1,0,0],.016)[0]<1,'follow smoothing');
check(easeDistance(2,1,.016)===1,'immediate collision');
check(easeDistance(1,2,.016)>1&&easeDistance(1,2,.016)<2,'gradual recovery');
console.log(n+' camera checks passed');
