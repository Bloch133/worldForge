import assert from 'node:assert/strict';
import * as M from '../menu.mjs';
import * as S from '../storage.mjs';
import * as C from '../character-model.mjs';
const keys=new Map([['KeyW','up'],['ArrowUp','up'],['KeyD','right']]);keys.delete('KeyW');assert.deepEqual(M.heldDirections(keys),{up:true,right:true});assert.equal(M.actionKey('q','azerty'),null);assert.equal(M.actionKey('r','azerty'),'weapon');assert.equal(M.actionKey('q','wasd'),'weapon');assert.equal(M.actionKey('constructor'),null);
assert.equal(C.supportsAppearance(null),true);assert.equal(C.chooseAnimation({grounded:false,vy:1}).name,'Jump');assert.equal(C.selectQuality(new URLSearchParams(),true),'mobile');
const disk=new Map();const ls={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)};
const a=await S.createStorage({ls}),b=await S.createStorage({ls});assert.equal(await a.write({'wf-profile':{xp:100}}),true);assert.equal(await b.write({'wf-menu-settings':{graphics:'performance'}}),true);const c=await S.createStorage({ls});assert.equal(c.get('wf-profile').xp,100);assert.equal(c.get('wf-menu-settings').graphics,'performance');assert.equal(await c.write(null),false);const payload={name:'Before'};const queued=c.write({world:payload});payload.name='After';assert.equal(await queued,true);assert.equal(c.get('world').name,'Before');
console.log('Release candidate stability assertions passed.');
