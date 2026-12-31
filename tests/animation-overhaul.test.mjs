import assert from 'node:assert/strict';
import {gaitWeights, approachWeights, layerTargets, chooseAnimation, attackClip} from '../character-model.mjs';
let checks=0;
function check(condition,label){assert.ok(condition,label);checks++;}
const total=m=>[...m.values()].reduce((a,b)=>a+b,0);
for(let i=0;i<=100;i++){
 const w=gaitWeights(i/100);
 check(Math.abs(total(w)-1)<1e-10,'normalized gait '+i);
}
check(gaitWeights(0).get('Idle')===1,'idle endpoint');
check(gaitWeights(1).get('Run')===1,'run endpoint');
let blended=approachWeights(new Map([['Idle',1]]),new Map([['Run',1]]),.033);
check(blended.get('Idle')>0&&blended.get('Run')>0,'non-instant blend');
check(Math.abs(total(blended)-1)<1e-10,'normalized transition');
blended=approachWeights(blended,new Map([['Walk',1]]),.033);
check(Math.abs(total(blended)-1)<1e-10,'interrupted transition');
for(let i=0;i<180;i++)blended=approachWeights(blended,new Map([['Walk',1]]),1/60);
check(blended.size===1&&blended.get('Walk')===1,'old weights removed');
const s={mode:'play',grounded:true,speed:1,attackProgress:.5};
let target=layerTargets(s);
check(target.upper.get('Attack')===1&&target.lower.get('Run')===1,'attack while running');
target=layerTargets({...s,grounded:false,vy:-2});
check(target.upper.get('Fall')===1&&target.lower.get('Fall')===1,'fall overrides attack');
check(chooseAnimation({...s,grounded:false,vy:2}).name==='Jump','rising phase');
check(chooseAnimation({...s,grounded:false,vy:-5}).progress>chooseAnimation({...s,grounded:false,vy:-2}).progress,'fall progress');
check(gaitWeights(1,true).get('Sprint')===1,'sprint preview endpoint');
check(layerTargets({...s,sprint:true,attackProgress:-1}).lower.get('Sprint')===1,'sprint layer');
for(let i=0;i<=100;i++)check(Math.abs(total(gaitWeights(i/100,true))-1)<1e-10,'normalized sprint gait '+i);
target=layerTargets({...s,attackProgress:-1,landUntil:150,now:50});
check(target.upper.get('Land')===1&&target.lower.get('Land')===1,'landing');
target=layerTargets({mode:'build',buildUntil:250,now:100});
check(target.upper.get('Build')===1&&target.lower.get('Build')===1,'build');
check(layerTargets({mode:'build',speed:1}).lower.get('Idle')===1,'builder idle');
for(let i=0;i<9;i++){check(attackClip(i)===['Attack','Attack2','Attack3'][i%3],'attack cycle '+i);check(layerTargets({...s,attackIndex:i}).upper.get(attackClip(i))===1,'attack layer '+i);}
check(chooseAnimation({...s,grounded:false,vy:0}).progress===1,'jump apex');
check(chooseAnimation({...s,grounded:false,vy:-.01}).progress<.01,'fall starts at apex');
console.log(checks+' animation logic checks passed');
