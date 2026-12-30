// Local performance monitoring. All durations in milliseconds, measured on the main thread.
const round=(v)=>Math.round(v*10)/10;
const valid=v=>Number.isFinite(v)&&v>=0;
export function percentile(values,p){if(!values.length)return null;const v=values.slice().sort((a,b)=>a-b);return v[Math.max(0,Math.min(v.length-1,Math.ceil(v.length*p)-1))];}
export function summarizeFrames(frames,target=30){
 const good=frames.filter(f=>valid(f.gap)&&f.gap>0),n=good.length;if(!n)return null;
 const sum=k=>good.reduce((a,f)=>a+(valid(f[k])?f[k]:0),0),gaps=good.map(f=>f.gap),duration=sum('gap'),budget=1000/target;
 return {frames:n,durationMs:round(duration),fps:round(n*1000/duration),p50:round(percentile(gaps,.5)),p95:round(percentile(gaps,.95)),p99:round(percentile(gaps,.99)),maxGap:round(Math.max(...gaps)),slowFrames:good.filter(f=>f.gap>budget*1.5).length,stalls:good.filter(f=>f.gap>100).length,cpuMs:round(sum('cpu')/n),simulationMs:round(sum('sim')/n),streamMs:round(sum('stream')/n),renderMs:round(sum('render')/n)};
}
export function summarizeWindows(rows){
 if(!rows.length)return null;const duration=rows.reduce((n,r)=>n+r.durationMs,0),frames=rows.reduce((n,r)=>n+r.frames,0);
 const mean=k=>round(rows.reduce((n,r)=>n+r[k]*r.frames,0)/Math.max(1,frames));
 return {durationMs:round(duration),frames,fps:round(frames*1000/duration),worstWindowP95:Math.max(...rows.map(r=>r.p95)),maxGap:Math.max(...rows.map(r=>r.maxGap)),slowFrames:rows.reduce((n,r)=>n+r.slowFrames,0),stalls:rows.reduce((n,r)=>n+r.stalls,0),cpuMs:mean('cpuMs'),simulationMs:mean('simulationMs'),streamMs:mean('streamMs'),renderMs:mean('renderMs')};
}
export function createMonitor({windowMs=1000,limit=120,testMs=60000}={}){
 let last=null,frames=[],elapsed=0,history=[],capture=null,events=[],activeCPU=0,activeSim=0;
 function addCPU(cpu,sim){if(valid(cpu))activeCPU+=cpu;if(valid(sim))activeSim+=sim;}
 function flush(meta={}){
  const summary=summarizeFrames(frames,meta.target||30);frames=[];elapsed=0;if(!summary)return null;
  const row={...summary,...meta};history.push(row);if(history.length>limit)history.shift();
  if(capture?.status==='running'){capture.rows.push(row);capture.elapsed+=summary.durationMs;if(capture.elapsed>=testMs)capture.status='complete';}
  return row;
 }
 function draw(now,{cpu=0,stream=0,render=0}={},metaFn=()=>({})){
  if(last===null){last=now;activeCPU=activeSim=0;return null;}
  const gap=now-last;last=now;
  if(!valid(gap)||gap===0){activeCPU=activeSim=0;return null;}
  frames.push({gap,cpu:activeCPU+cpu,sim:activeSim,stream,render});activeCPU=activeSim=0;elapsed+=gap;
  if(elapsed>=windowMs||frames.length>=300)return flush(metaFn());return null;
 }
 function boundary(metaFn=()=>({})){if(frames.length)flush(metaFn());last=null;activeCPU=activeSim=0;}
 function start(metaFn){boundary(metaFn);capture={status:'running',elapsed:0,rows:[]};}
 function stop(metaFn){boundary(metaFn);if(capture?.status==='running')capture.status='stopped';}
 function reset(){last=null;frames=[];elapsed=0;history=[];capture=null;events=[];activeCPU=activeSim=0;}
 function event(type){events.push({type,at:new Date().toISOString()});if(events.length>40)events.shift();}
 function report(){return {history:history.slice(),capture:capture?{status:capture.status,elapsedMs:capture.elapsed,summary:summarizeWindows(capture.rows),rows:capture.rows.slice()}:null,events:events.slice()};}
 return {addCPU,draw,boundary,start,stop,reset,event,report,latest:()=>history.at(-1)||null};
}
