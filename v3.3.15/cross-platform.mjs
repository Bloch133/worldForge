// WorldForge 3.3.15 — cross-platform input and layout diagnostics.
export function editingTarget(tag,editable=false){return editable||/^(INPUT|SELECT|TEXTAREA|BUTTON|A|SUMMARY)$/.test(String(tag||'').toUpperCase());}
export function normalizedPoint(x,y,r){if(!r||![x,y,r.left,r.top,r.width,r.height].every(Number.isFinite)||r.width<=0||r.height<=0)return null;return {x:(x-r.left)/r.width,y:(y-r.top)/r.height};}
export function viewportChanged(a,b){if(!a||!b)return false;return (a.width>a.height)!==(b.width>b.height)||Math.abs(a.width-b.width)>=12||Math.abs(a.height-b.height)>=48;}
export function validPointer(button,type){return type==='touch'||type==='pen'||[0,1,2].includes(button);}
export function outside(r,v,tolerance=2){return r.left<v.left-tolerance||r.top<v.top-tolerance||r.right>v.right+tolerance||r.bottom>v.bottom+tolerance;}
export function overlap(a,b){return Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));}
export function layoutChecks({width,height,scrollWidth,clientWidth,canvas,controls=[],viewport}){
 const checks=[{name:'Skærmstørrelse',ok:width>0&&height>0},{name:'Ingen vandret dokument-overflow',ok:scrollWidth<=clientWidth+2}];
 if(canvas)checks.push({name:'Canvas har gyldig størrelse',ok:canvas.width>0&&canvas.height>0});
 if(viewport&&controls.length)checks.push({name:'Kontrolzoner inden for viewport',ok:controls.every(c=>!outside(c.rect,viewport)),details:controls.filter(c=>outside(c.rect,viewport)).map(c=>c.id)});
 return checks;
}
export function restoreStillCurrent(before,after){return before.revision===after.revision&&before.mode===after.mode&&before.world===after.world&&!after.pending;}
export function report({platform,mode,layout,storage,renderer,checks,history,perf}){return {version:'3.3.15',created:new Date().toISOString(),platform,mode,layout,storage,renderer,checks,history,performance:perf};}
