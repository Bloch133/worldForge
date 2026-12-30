import assert from 'node:assert/strict';
import {blendWeights,blendDuration} from '../character-model.mjs';
import * as M from '../menu.mjs';
import {heroScale} from '../scale.mjs';
for(const t of [0,.25,.5,.75,1]){const m=blendWeights(new Map([['Idle',.6],['Walk',.4]]),'Run',t);assert.ok(Math.abs([...m.values()].reduce((a,b)=>a+b,0)-1)<1e-10);assert.ok([...m.values()].every(v=>v>=0&&v<=1));}
assert.equal(blendWeights(new Map([['Walk',.5],['Run',.5]]),'Walk',.5).get('Walk'),.75);assert.equal(blendWeights(new Map(),'Idle',0).get('Idle'),1);assert.equal(blendDuration('Walk','Run'),.18);assert.equal(blendDuration('Run','Jump'),.075);assert.equal(blendDuration('Land','Idle'),.12);assert.equal(M.accessPreferences({}).visual,'adventure');assert.equal(M.accessPreferences({visual:'classic',graphics:'performance'}).visual,'classic');assert.equal(M.accessPreferences({visual:'invalid'}).visual,'adventure');assert.ok(.80>heroScale(.5)*1.55);console.log('Visual transition and preference assertions passed.');
