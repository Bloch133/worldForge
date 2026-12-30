// Original WorldForge geometry; regenerate with node generate.mjs.
import {writeFileSync} from 'node:fs';
function buildWeapon(kind){
 const mats=[
 ["Steel face",[.48,.57,.70],.65,.33],["Steel edge",[.82,.88,.94],.6,.24],["Steel shadow",[.25,.32,.43],.64,.42],
 ["Gold",[.82,.44,.10],.58,.32],["Gold bevel",[1,.69,.22],.55,.27],["Gold shadow",[.50,.22,.045],.52,.40],
 ["Leather",[.25,.083,.037],0,.84],["Leather wrap",[.43,.17,.072],0,.78],["Ruby",[.77,.018,.044],.24,.23],["Ruby facet",[1,.10,.12],.18,.19],["Ruby shadow",[.37,.006,.02],.22,.25]
 ];
 const parts=mats.map(()=>({p:[],n:[]}));
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),avg=a=>a[0].map((_,i)=>a.reduce((s,p)=>s+p[i],0)/a.length);
 function tri(a,b,c,mat,center){let normal=cross(sub(b,a),sub(c,a)),l=Math.hypot(...normal);if(l<1e-10)return;if(center&&dot(normal,sub(avg([a,b,c]),center))<0){[b,c]=[c,b];normal=normal.map(v=>-v);}normal=normal.map(v=>v/l);parts[mat].p.push(...a,...b,...c);parts[mat].n.push(...normal,...normal,...normal);}
 function loft(rings,material,capMat=material){for(let i=0;i<rings.length-1;i++){const a=rings[i],b=rings[i+1],center=avg([...a,...b]);for(let k=0;k<a.length;k++){const j=(k+1)%a.length,m=typeof material==="function"?material(i,k):material;tri(a[k],a[j],b[j],m,center);tri(a[k],b[j],b[k],m,center);}}const n=rings.length-1;for(const [ring,other] of [[rings[0],rings[1]],[rings[n],rings[n-1]]]){const c=avg(ring),inside=avg(other);for(let i=0;i<ring.length;i++)tri(c,ring[i],ring[(i+1)%ring.length],typeof capMat==="function"?capMat(0,i):capMat,inside);}}
 const circle=(y,r,n=10,rz=r)=>Array.from({length:n},(_,i)=>[r*Math.cos(i*2*Math.PI/n),y,rz*Math.sin(i*2*Math.PI/n)]);
 const lathe=(rows,mat,cap=mat)=>loft(rows.map(([y,r,rz])=>circle(y,r,12,rz??r)),mat,cap);
 function bevelBox(cx,cy,cz,x,y,z,b,mat,edge=mat){const rr=(zz,w,h,c)=>[[-w+c,-h], [w-c,-h],[w,-h+c],[w,h-c],[w-c,h],[-w+c,h],[-w,h-c],[-w,-h+c]].map(([a,b])=>[cx+a,cy+b,cz+zz]);loft([rr(-z+b,x-b,y-b,b*.55),rr(-z,x-b,y-b,b*.55),rr(-z+b,x,y,b),rr(z-b,x,y,b),rr(z,x-b,y-b,b*.55)],(i,k)=>i===2?mat:edge,mat);}
 // Grip: middle of handle is the model origin; same mount for both weapons.
 const top=kind==="sword"?.124:.29,bottom=-.14;
 lathe([[bottom,.034],[bottom+.015,.042],[top-.012,.039],[top,.035]],6);
 const turns=kind==="sword"?5:8,steps=turns*14;
 // A wrapped leather ribbon with raised center ridge, not just colored stripes.
 for(let i=0;i<steps;i++){
  const p=t=>{const theta=2*Math.PI*turns*t,y=bottom+.01+(top-bottom-.022)*t;return [0,1,2].map(j=>{const radius=j===1?.044:.0405;return [Math.cos(theta)*radius,y+(j-1)*.013,Math.sin(theta)*radius]})};
  const a=p(i/steps),b=p((i+1)/steps);for(let j=0;j<2;j++){const c=[0,(a[j][1]+b[j][1])/2,0];tri(a[j],b[j],b[j+1],7,c);tri(a[j],b[j+1],a[j+1],j===0?7:6,c);}
 }
 const ring=(y,r)=>lathe([[y-.013,r-.006],[y-.008,r],[y+.008,r],[y+.013,r-.006]],(i,k)=>i===1?3:4,5);
 ring(bottom,.049);ring(top,.048);
 lathe([[-.207,.005],[-.183,.041],[-.165,.060],[-.146,.045]],(i,k)=>i===0?5:k%3===0?4:3,4);
 function gem(y,z,sz,depth,front=1){const c=[0,y,z],frame=[[-sz,y,z],[0,y+sz*1.22,z],[sz,y,z],[0,y-sz*1.22,z]],outer=frame.map(p=>[p[0]*1.35,y+(p[1]-y)*1.35,z-front*.004]),base=frame.map(p=>[p[0],p[1],z+front*.012]),tip=[0,y,z+front*depth];loft([outer,base],(i,k)=>k%2?3:4,3);for(let i=0;i<4;i++)tri(base[i],base[(i+1)%4],tip,[9,8,10,8][i],c);}
 if(kind==="sword"){
  // Six-sided blade profile: bright bevels and two central steel planes.
  const row=(y,w,d)=>[[-w,y,0],[-w*.69,y,d*.62],[0,y,d],[w*.69,y,d*.62],[w,y,0],[w*.69,y,-d*.62],[0,y,-d],[-w*.69,y,-d*.62]];
  loft([[.157,.054,.024],[.208,.103,.034],[.33,.092,.032],[.53,.083,.029],[.655,.113,.035],[.765,.048,.021],[.847,.001,.001]].map(r=>row(...r)),(i,k)=>[1,0,0,1,1,2,2,1][k],1);
  // Flared gold crossguard, with beveled ends and a center ruby.
  for(const sign of [-1,1]){const section=(x,y,w,d)=>[[sign*x,y-w,-d*.67],[sign*x,y-w*.62,-d],[sign*x,y+w*.62,-d],[sign*x,y+w,-d*.67],[sign*x,y+w,d*.67],[sign*x,y+w*.62,d],[sign*x,y-w*.62,d],[sign*x,y-w,d*.67]];loft([section(0,.15,.044,.046),section(.074,.151,.030,.037),section(.135,.163,.034,.041),section(.18,.179,.052,.045),section(.194,.177,.034,.031)],(i,k)=>k===2||k===6?4:3,4);}
  for(const sign of [-1,1])gem(.155,sign*.044,.043,.027,sign);
 }else{
  // Chunky double-faced hammer. Octagonal cross sections taper to gold bands.
  const section=(x,h,d,c)=>[[-h+c,-d], [h-c,-d],[h,-d+c],[h,d-c],[h-c,d],[-h+c,d],[-h,d-c],[-h,-d+c]].map(([y,z])=>[x,.407+y,z]);
  const rows=[[-.263,.084,.085,.025],[-.235,.124,.119,.034],[-.166,.133,.123,.036],[-.139,.093,.092,.024],[-.083,.076,.085,.02],[0,.087,.089,.025],[.083,.076,.085,.02],[.139,.093,.092,.024],[.166,.133,.123,.036],[.235,.124,.119,.034],[.263,.084,.085,.025]];
  loft(rows.map(r=>section(...r)),(i,k)=>i===0||i===9?1:k===1||k===5?1:k>=4?2:0,1);
  for(const sign of [-1,1]){loft([section(sign*.131,.096,.097,.022),section(sign*.144,.108,.107,.026),section(sign*.161,.111,.109,.027),section(sign*.173,.103,.101,.024)],(i,k)=>i===1?3:4,5);}
  lathe([[.27,.044],[.286,.065],[.31,.074],[.335,.056]],(i,k)=>i===1?3:4,5);
  lathe([[.482,.059],[.508,.075],[.535,.042],[.551,.004]],(i,k)=>k%3===0?4:3,4);
  for(const sign of [-1,1]){bevelBox(0,.406,sign*.087,.041,.105,.017,.007,3,4);bevelBox(0,.406,sign*.089,.122,.028,.016,.006,3,4);gem(.406,sign*.112,.055,.036,sign);}
 }
 // glTF 2.0 binary, one mesh with material primitives, flat facet normals.
 const json={asset:{version:"2.0",generator:"WorldForge original equipment generator"},scene:0,scenes:[{nodes:[0]}],nodes:[{name:kind==="sword"?"Ruby Adventurer Sword":"Ruby Adventurer Hammer",mesh:0}],meshes:[{primitives:[]}],materials:mats.map(([name,color,metallicFactor,roughnessFactor])=>({name,pbrMetallicRoughness:{baseColorFactor:[...color,1],metallicFactor,roughnessFactor}})),accessors:[],bufferViews:[],buffers:[]};
 const floats=[];let total=0,bounds=[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]];
 for(let i=0;i<parts.length;i++){const {p,n}=parts[i];if(!p.length)continue;const count=p.length/3,indices=[];for(const [type,data] of [["POSITION",p],["NORMAL",n]]){const bv=json.bufferViews.length;json.bufferViews.push({buffer:0,byteOffset:floats.length*4,byteLength:data.length*4,target:34962});const ac={bufferView:bv,componentType:5126,count,type:"VEC3"};if(type==="POSITION"){ac.min=[Infinity,Infinity,Infinity];ac.max=[-Infinity,-Infinity,-Infinity];for(let j=0;j<data.length;j++){let k=j%3;ac.min[k]=Math.min(ac.min[k],data[j]);ac.max[k]=Math.max(ac.max[k],data[j]);bounds[0][k]=Math.min(bounds[0][k],data[j]);bounds[1][k]=Math.max(bounds[1][k],data[j]);}}indices.push(json.accessors.length);json.accessors.push(ac);for(const v of data){if(!Number.isFinite(v))throw Error("Nonfinite mesh");floats.push(v);}}
 json.meshes[0].primitives.push({attributes:{POSITION:indices[0],NORMAL:indices[1]},material:i,mode:4});total+=count/3;}
 json.buffers.push({byteLength:floats.length*4});
 const js=JSON.stringify(json),jn=Math.ceil(js.length/4)*4,bin=floats.length*4,buffer=new Uint8Array(12+8+jn+8+bin),dv=new DataView(buffer.buffer);
 dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,buffer.length,true);dv.setUint32(12,jn,true);dv.setUint32(16,0x4e4f534a,true);
 buffer.fill(32,20,20+jn);for(let i=0;i<js.length;i++)buffer[20+i]=js.charCodeAt(i);dv.setUint32(20+jn,bin,true);dv.setUint32(24+jn,0x004e4942,true);for(let i=0;i<floats.length;i++)dv.setFloat32(28+jn+i*4,floats[i],true);
 return {buffer,triangles:total,bounds,materialCount:json.meshes[0].primitives.length};
}
for(const kind of ['sword','hammer']){const a=buildWeapon(kind);writeFileSync(new URL('./ruby-'+kind+'.glb',import.meta.url),a.buffer);console.log(kind,a.triangles,a.bounds);}
