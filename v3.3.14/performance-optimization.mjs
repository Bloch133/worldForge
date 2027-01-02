// WorldForge 3.3.14: bounded rendering work, independent of simulation.
export function idleBuilder({mode,coarse,graphics,active,now,lastInput,measuring}){return mode==='build'&&coarse&&graphics!=='quality'&&!active&&!measuring&&now-lastInput>=1100;}
export function targetFPS(base,idle){return idle?Math.min(base||60,30):base;}
export function resolution(w,h,dpr,scale,mode,coarse,original){
 const out=original(w,h,dpr,scale,mode,coarse);
 if(!coarse||mode==='quality')return out;
 const budget=mode==='performance'?650000:1000000;
 const ratio=Math.min(out.ratio,Math.sqrt(budget/(Math.max(1,w)*Math.max(1,h))));
 return {...out,ratio,width:Math.max(1,Math.floor(w*ratio)),height:Math.max(1,Math.floor(h*ratio)),budget};
}
export function cameraChanged(a,b){if(!a||!b)return true;return Math.hypot(...a.eye.map((v,i)=>v-b.eye[i]))>.22||Math.hypot(...a.F.map((v,i)=>v-b.F[i]))>.025||Math.abs(a.aspect-b.aspect)>.01||a.focal!==b.focal||a.far!==b.far;}
export function streamDue(now,last,previous,view,mode,active){const age=now-last;if(age<220)return false;return mode!=='build'||active||age>=850||cameraChanged(previous,view);}
export function createObjectCache(){let ref=null,len=-1,items=[];return {get(all,kinds){if(ref!==all||len!==all.length){ref=all;len=all.length;items=all.filter(o=>kinds.has(o.obj));}return items;},invalidate(){ref=null;len=-1;items=[];}};}
export function projectionKey(data){if(!data)return '';const q=p=>p?[Math.round(p.x*2),Math.round(p.y*2)]:null;return JSON.stringify([data.lines.map(l=>[l.closed,l.edge,l.points.map(q)]),data.points.map(q)]);}
