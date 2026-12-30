import assert from 'node:assert/strict';
import {thirdPersonPose,behindHeading,safeDistance,cameraFollow,easeDistance,PLAY_PITCH,angleDelta,followOrbit,movementReference,PLAY_DISTANCE} from '../camera.mjs';
let n=0;const check=(v,m)=>{assert.ok(v,m);n++;};
for(const scale of [.5,.7,1])for(const aspect of [.6,1,1.8,2.2]){
 const p=thirdPersonPose({x:1,y:2,z:3,scale,aspect,yaw:behindHeading(Math.PI)});
 check(p.eye[2]>p.target[2],'behind spawn');
 check(p.distance<5*scale,'close camera');
 check(p.eye[1]>p.target[1]&&p.eye[1]-p.target[1]<1.3*scale,'low pitch');
 check(safeDistance(p,()=>false)===p.distance,'clear camera');
 check(safeDistance(p,(x,y,z)=>z>3.6)<p.distance,'obstruction');
}
check(cameraFollow(null,[1,2,3],.016).join()==='1,2,3','initial');
check(cameraFollow([0,0,0],[10,0,0],.016)[0]===10,'teleport');
check(cameraFollow([0,0,0],[1,0,0],.016)[0]<1,'follow smoothing');
check(easeDistance(2,1,.016)===1,'immediate collision');
check(easeDistance(1,2,.016)>1&&easeDistance(1,2,.016)<2,'gradual recovery');
check(PLAY_DISTANCE===4.25,'new distance');
for(const dir of [-7,-Math.PI,0,Math.PI,7]){
 let v={yaw:dir+1,pitch:-.08,zoom:1.55};
 const hold=followOrbit(v,dir,.016,true);
 check(hold.yaw===v.yaw&&hold.pitch===v.pitch&&hold.zoom===v.zoom,'manual hold');
 for(let i=0;i<120;i++)v=followOrbit(v,dir,1/60);
 check(Math.abs(angleDelta(v.yaw,behindHeading(dir)))<.003,'auto behind');
 check(v.pitch===PLAY_PITCH&&v.zoom===1,'default height and zoom');
}
check(Math.abs(angleDelta(Math.PI-.01,-Math.PI+.01)-.02)<1e-8,'short arc');
let v={yaw:0,pitch:PLAY_PITCH,zoom:1},ref=null;
for(let i=0;i<120;i++){
 ref=movementReference(ref,v.yaw,1,false);
 check(ref===0,'held input direction stays stable');
 v=followOrbit(v,Math.PI/2,1/60);
}
check(movementReference(ref,1,0)===null,'release resets heading');
check(movementReference(null,1,1)===1,'new gesture uses camera');
check(movementReference(1,2,1,true)===2,'manual orbit updates movement');
console.log(n+' camera checks passed');
