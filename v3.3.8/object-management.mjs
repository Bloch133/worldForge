// 3.3.8 — persistent groups and atomic bulk object transforms.
const round=n=>Math.round(n*1000)/1000;
export function groups(raw,objects){
 const known=new Set(objects.map(o=>o.id)),used=new Set(),ids=new Set(),out=[];
 for(const g of Array.isArray(raw)?raw.slice(0,529):[]){
  if(!g||typeof g.id!=='string'||!g.id||g.id.length>80||ids.has(g.id))continue;
  const members=[...new Set(Array.isArray(g.members)?g.members:[])].filter(id=>known.has(id)&&!used.has(id));
  if(members.length<2)continue;
  const name=typeof g.name==='string'?g.name.trim().slice(0,40):'';
  out.push({id:g.id,name:name||'Group '+(out.length+1),members});ids.add(g.id);members.forEach(id=>used.add(id));
 }return out;
}
export function center(objects){if(!objects.length)return null;return {x:objects.reduce((s,o)=>s+o.x,0)/objects.length,z:objects.reduce((s,o)=>s+o.z,0)/objects.length};}
export function transform(objects,action,v){
 const c=center(objects);if(!c)return [];
 if(action==='move'&&Number.isFinite(v.x)&&Number.isFinite(v.z))return objects.map(o=>({...o,x:round(o.x+v.x),z:round(o.z+v.z)}));
 if(action==='rotate'&&Number.isFinite(v)){const a=v*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a);return objects.map(o=>({...o,x:round(c.x+(o.x-c.x)*cos+(o.z-c.z)*sin),z:round(c.z-(o.x-c.x)*sin+(o.z-c.z)*cos),rotation:round(((o.rotation+v)%360+360)%360)}));}
 if(action==='scale'&&Number.isFinite(v)&&v>0)return objects.map(o=>({...o,x:round(c.x+(o.x-c.x)*v),z:round(c.z+(o.z-c.z)*v),scale:round(o.scale*v)}));
 return null;
}
export function replaceObjects(all,updated){const map=new Map(updated.map(o=>[o.id,o]));return all.map(o=>map.get(o.id)||o);}
export function validateBatch(all,updated,check,limit=529){
 if(all.length>limit)return 'Objektgrænse nået';
 if(new Set(all.map(o=>o.id)).size!==all.length)return 'Dublerede ID’er';
 for(const o of updated){if(![o.x,o.z,o.rotation,o.scale].every(Number.isFinite)||o.scale<.25||o.scale>3)return 'Størrelse uden for 25–300 %';const error=check(o,all);if(error)return error;}
 return '';
}
