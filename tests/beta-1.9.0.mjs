import assert from 'node:assert/strict';
import * as R from '../runtime.mjs';
for(const hz of [60,90,120,144])for(const cap of [30,60]){let due=0,count=0;for(let i=0;i<hz*10;i++){const r=R.frameSchedule(i*1000/hz,due,cap);due=r.next;if(r.draw)count++;}assert.ok(Math.abs(count-cap*10)<=2);}
assert.equal(R.frameSchedule(10,33,30).draw,false);assert.equal(R.frameSchedule(10,33,30,true).draw,true);assert.ok(R.frameSchedule(10000,20,60).next>10000);assert.equal(R.frameSchedule(0,0,0).draw,true);
const s=R.frameSummary(Array.from({length:120},(_,i)=>({gap:i<114?16:30,cpu:5})));assert.equal(s.count,120);assert.equal(s.p95,16);assert.equal(s.cpu,5);assert.equal(R.frameSummary([]).fps,null);assert.equal(R.frameSummary([{gap:500,cpu:0}]).count,0);assert.equal(R.frameSummary(Array.from({length:200},()=>({gap:20,cpu:4}))).count,120);assert.ok(R.adaptiveScale(.8,33,30)>.8);assert.ok(R.adaptiveScale(.8,50,60)<.8);assert.equal(R.adaptiveScale(.55,90,60),.55);
console.log('Beta pacing and diagnostics assertions passed.');
