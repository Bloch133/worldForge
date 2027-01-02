'use strict';
(() => {
const $=id=>document.getElementById(id), app=$('app');const safeGraphics=!!window.WFAssetProfile?.safe;let canvas=$('scene'),gl=null,flat=null,engine=null;
try{if(!new URLSearchParams(location.search).has('2d')&&!new URLSearchParams(location.search).has('legacy')&&window.WFThree)engine=window.WFThree.create(canvas);}catch(e){console.warn('Three.js init failed',e);let replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;}
if(engine)gl={three:true};
try{if(!engine&&!new URLSearchParams(location.search).has('2d'))gl=canvas.getContext('webgl',{antialias:true,alpha:false});}catch(e){console.warn('WebGL unavailable',e);}
if(!gl)flat=canvas.getContext('2d');if(!gl&&!flat){$('notice').hidden=false;$('noticeText').textContent='Din browser understøtter ikke spillets grafik.';return;}
const VS=`attribute vec3 p;attribute vec3 c;uniform vec3 eye,R,U,F;uniform float aspect,focal;varying vec3 col;varying float depth;void main(){vec3 v=p-eye;float d=dot(v,F);gl_Position=vec4(dot(v,R)*focal/aspect,dot(v,U)*focal,1.007168*d-1.003584,d);col=c;depth=d;}`;
const FS=`precision mediump float;varying vec3 col;varying float depth;uniform float opacity;void main(){float fog=smoothstep(28.,82.,depth);vec3 sky=vec3(.70,.87,.98);vec3 surface=opacity<.99?vec3(.38,.87,1.):col;gl_FragColor=vec4(mix(surface,sky,fog*.72),opacity);}`;
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
let program,attrs,u,staticBuf,dynamicBuf;if(gl&&!engine){try{program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,VS));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);gl.enable(gl.DEPTH_TEST);attrs=['p','c'].map(k=>gl.getAttribLocation(program,k));u=Object.fromEntries(['eye','R','U','F','aspect','focal','opacity'].map(k=>[k,gl.getUniformLocation(program,k)]));staticBuf=gl.createBuffer();dynamicBuf=gl.createBuffer();}catch(e){console.warn("WebGL initialization failed",e);let replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;gl=null;flat=canvas.getContext("2d");if(!flat)throw Error("Grafik kunne ikke startes");}}let mesh=[],meshNormals=[],terrainSurfaces=[],staticCount=0,staticRanges=[],occlusionIds=new Set(),staticGroups=[];
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,n)=>a.map(v=>v*n),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1)),clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const light=norm([-0.42,1,.68]), palette=new Map();
function rgb(h){if(!palette.has(h))palette.set(h,[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255));return palette.get(h);}
function tri(a,b,c,hex,flat=false,smooth=null){const face=norm(cross(sub(b,a),sub(c,a)));if(engine&&Math.hypot(...face)<.01)return;let shade=flat?1.0:.76+.30*Math.max(0,dot(face,light));let ambient=flat?.04:.08;let color=engine?rgb(hex):rgb(hex).map(v=>Math.min(1,v*shade+ambient));for(let i=0;i<3;i++){const q=[a,b,c][i];mesh.push(...q,...color);if(engine)meshNormals.push(...(smooth?smooth[i]:face));}}
function quad(a,b,c,d,h,f=false){tri(a,b,c,h,f);tri(a,c,d,h,f);}
function box(x,y,z,w,h,d,col){const a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y,z+d/2],e=[x-w/2,y,z+d/2],t=[a,b,c,e].map(v=>add(v,[0,h,0]));quad(t[0],t[3],t[2],t[1],col);quad(b,a,t[0],t[1],col);quad(c,b,t[1],t[2],col);quad(e,c,t[2],t[3],col);quad(a,e,t[3],t[0],col);quad(a,b,c,e,col);}
// Visual Remake: clipped corners and bevelled edges, batched into the existing meshes.
function bevel(x,y,z,w,h,d,col,b=.035){
 b=Math.min(b,w*.22,h*.23,d*.22);
 if(b<.008||(coarseDevice&&b<.015)){box(x,y,z,w,h,d,col);return;}
 const ring=(yy,ww,dd,cut)=>[[-ww/2+cut,-dd/2],[ww/2-cut,-dd/2],[ww/2,-dd/2+cut],[ww/2,dd/2-cut],[ww/2-cut,dd/2],[-ww/2+cut,dd/2],[-ww/2,dd/2-cut],[-ww/2,-dd/2+cut]].map(([a,c])=>[x+a,yy,z+c]);
 const rings=[ring(y,w-b*2,d-b*2,b*.45),ring(y+b,w,d,b),ring(y+h-b,w,d,b),ring(y+h,w-b*2,d-b*2,b*.45)];
 for(let j=0;j<3;j++)for(let i=0;i<8;i++){const k=(i+1)%8;quad(rings[j][k],rings[j][i],rings[j+1][i],rings[j+1][k],col);}
 for(let i=1;i<7;i++){tri(rings[0][0],rings[0][i],rings[0][i+1],col);tri(rings[3][0],rings[3][i+1],rings[3][i],col);}
}
function limb(a,b,r1,r2,col,n=8){
 const axis=norm(sub(b,a)),u=norm(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u);
 const p=(c,r,i)=>add(c,add(mul(u,r*Math.cos(i*2*Math.PI/n)),mul(v,r*Math.sin(i*2*Math.PI/n))));
 for(let i=0;i<n;i++){let j=i+1;quad(p(a,r1,i),p(a,r1,j),p(b,r2,j),p(b,r2,i),col);tri(b,p(b,r2,i),p(b,r2,j),col);}
}
function cone(x,y,z,r,h,col,n=10,rt=0){for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,p=[x+r*Math.cos(a),y,z+r*Math.sin(a)],q=[x+r*Math.cos(b),y,z+r*Math.sin(b)],t=[x+rt*Math.cos(a),y+h,z+rt*Math.sin(a)],s=[x+rt*Math.cos(b),y+h,z+rt*Math.sin(b)];quad(p,t,s,q,col);tri([x,y+h,z],s,t,col);}}
let dynamicDetail=false;const coarseDevice=!!window.matchMedia?.('(pointer:coarse)').matches;
const sphereTemplates=new Map();
function ball(x,y,z,rx,ry,rz,col,n=10,r=6){
 if(engine){
  [n,r]=R.sphereDetail(n,r,graphicsMode,renderScale,coarseDevice,dynamicDetail);
  const key=n+'x'+r;let t=sphereTemplates.get(key);if(!t){t=R.sphereTemplate(n,r);sphereTemplates.set(key,t);}
  // Preserve the same ellipsoid surface and color; compute each smooth vertex once.
  R.appendEllipsoid(mesh,meshNormals,t,x,y,z,rx,ry,rz,rgb(col));return;
 }
 const pt=(i,j)=>{let t=i*Math.PI/r,a=j*2*Math.PI/n;return[x+rx*Math.sin(t)*Math.cos(a),y+ry*Math.cos(t),z+rz*Math.sin(t)*Math.sin(a)]};
 for(let i=0;i<r;i++)for(let j=0;j<n;j++)quad(pt(i,j),pt(i,j+1),pt(i+1,j+1),pt(i+1,j),col);
}
function disk(x,y,z,r,col){for(let i=0;i<16;i++){let a=i*Math.PI/8,b=(i+1)*Math.PI/8;tri([x,y,z],[x+r*Math.cos(b),y,z+r*Math.sin(b)],[x+r*Math.cos(a),y,z+r*Math.sin(a)],col,true);}}
function tree(x,y,z,pine=false){
 const p=(a,b,c)=>[x+a,y+b,z+c];
 limb(p(0,-.06,0),p(-.035,.82,.02),.20,.135,'79513a',10);
 limb(p(-.035,.82,.02),p(.05,1.52,-.04),.135,.06,'95613e',10);
 for(let i=0;i<5;i++){const a=i*6.283/5;limb(p(Math.cos(a)*.29,.025,Math.sin(a)*.29),p(0,.27,0),.045,.105,'8e6041',7);}
 if(pine){
  for(let i=0;i<3;i++){const r=.57-i*.14,yy=y+.52+i*.43;
   cone(x,yy,z,r,.79,['286c55','37845d','4c9c6a'][i],12,.025);
   cone(x,yy+.075,z,r*.92,.66,['459561','59ad6c','75c57b'][i],12,.02);}
 }else{
  for(const [a,b,c] of [[-.36,1.23,.04],[.32,1.34,.08],[.02,1.46,-.27]])limb(p(0,.72,0),p(a,b,c),.075,.035,'96603c',7);
  const crowns=[[-.28,1.28,.03,.35,'37864e'],[.27,1.34,.06,.36,'4ca05a'],[0,1.42,-.27,.36,'439655'],[0,1.47,.24,.35,'62b75f'],[-.14,1.73,0,.37,'70c66b'],[.24,1.69,-.04,.30,'81ce74']];
  for(const [a,b,c,r,col] of crowns)ball(x+a,y+b,z+c,r,r*.94,r*.88,col,11,7);
  for(let i=0;i<3;i++){let a=i*2.1;ball(x+Math.cos(a)*.30,y+1.50+(i%2)*.17,z+Math.sin(a)*.25,.18,.15,.17,'91d47d',8,5);}
 }
}
function house(x,y,z){
  bevel(x,y-.28,z,.94,.41,.94,'90949b');for(let i=0;i<5;i++)for(let side of [-1,1]){bevel(x-.36+i*.18,y-.09,z+side*.473,.16,.13,.035,i%2?'aeb3ba':'8995a2');bevel(x+side*.473,y-.09,z-.36+i*.18,.035,.13,.16,'a4acb5');}
  bevel(x,y+.13,z,.88,.79,.88,'f2d8af');
  for(let a of [-.40,.40])for(let b of [-.40,.40])bevel(x+a,y+.13,z+b,.11,.80,.11,'8a5736');
  bevel(x,y+.16,z+.458,.86,.10,.045,'b18250');
  bevel(x,y+.865,z+.458,.90,.055,.045,'8d5939');for(let side of [-1,1]){bevel(x+side*.455,y+.46,z,.045,.10,.89,'a7774d');bevel(x+side*.455,y+.56,z,.045,.25,.29,'835b3c');bevel(x+side*.484,y+.60,z,.025,.17,.21,'f9d68e');bevel(x+side*.502,y+.67,z,.018,.024,.22,'9b7149');}for(let j=0;j<4;j++)bevel(x-.075,y+.22+j*.16,z+.545,.25,.012,.014,'956039');
  const a=[x-.57,y+.93,z-.57],b=[x+.57,y+.93,z-.57],c=[x+.57,y+.93,z+.57],d=[x-.57,y+.93,z+.57],e=[x,y+1.48,z-.57],f=[x,y+1.48,z+.57];
  quad(a,d,f,e,'3162a9');quad(e,f,c,b,'3f78c6');tri(a,e,b,'e1c49b');tri(d,c,f,'eed3ab');
  // Shingle courses sit slightly outside the roof, with no coplanar faces.
  for(let side of [-1,1])for(let row=0;row<5;row++){
    const u=row/5,v=(row+1)/5,xx=x+side*.57*u,xx2=x+side*.57*v,yy=y+1.50-.55*u,yy2=y+1.50-.55*v;
    for(let k=0;k<6;k++){let zz=z-.56+k*.187,zz2=zz+.174;quad([xx,yy,zz],[xx2,yy2,zz],[xx2,yy2,zz2],[xx,yy,zz2],['4278ba','528bce','346bb1'][(row+k)%3]);}
  }
  bevel(x,y+1.46,z, .075,.065,1.16,'28528c');
  bevel(x+.32,y+1.02,z-.18,.18,.49,.18,'a88d7e');bevel(x+.32,y+1.50,z-.18,.25,.08,.25,'817b79');
  bevel(x-.075,y+.105,z+.47,.34,.80,.05,'805336');bevel(x-.075,y+.125,z+.505,.26,.735,.03,'ad7746');
  bevel(x-.075,y+.075,z+.54,.37,.05,.16,'a4a4a1');ball(x+.015,y+.49,z+.54,.025,.025,.025,'f4c66b',7,4);
  for(let wx of [.245,-.335]){
    bevel(x+wx,y+.49,z+.47,.15,.23,.055,'795337');bevel(x+wx,y+.52,z+.505,.11,.17,.025,'ffd989');
    bevel(x+wx,y+.52,z+.526,.020,.17,.016,'a06b44');bevel(x+wx,y+.59,z+.526,.11,.024,.016,'a06b44');
  }
  bevel(x+.34,y+.28,z+.52,.16,.13,.13,'ac7542');for(let i=0;i<3;i++)ball(x+.29+i*.045,y+.43,z+.52,.045,.04,.04,'e7b6f0',7,4);
}
function bridge(x,y,z){
  const b=Math.max(0,y+.1);
  for(let i=0;i<6;i++){const zz=z-.415+i*.166;bevel(x,b,zz,.94,.12,.155,['ad7542','c18c54','d09a62'][i%3]);for(let side of [-1,1])ball(x+side*.34,b+.124,zz,.019,.008,.019,'63504a',6,3);}for(let side of [-1,1])for(let dz of [-.32,.32])bevel(x+side*.35,b-.48,z+dz,.13,.48,.13,'76583d');
  for(let side of [-1,1]){
    bevel(x+side*.43,b-.06,z,.09,.13,.98,'795438');
    bevel(x+side*.43,b+.32,z,.075,.09,.98,'ab7846');
    for(let dz of [-.39,.39]){bevel(x+side*.43,b,z+dz,.12,.48,.12,'8c5c37');bevel(x+side*.43,b+.47,z+dz,.15,.06,.15,'d9aa67');}
  }
}
function fence(x,y,z){
 for(const a of [-.39,.39]){bevel(x+a,y,z,.15,.69,.15,'9a663f',.025);bevel(x+a,y+.63,z,.19,.09,.19,'d0a16c',.025);for(const h of [.25,.49])ball(x+a,y+h,z+.078,.025,.025,.012,'5c5350',6,4);}
 for(const h of [.21,.45])bevel(x,y+h,z,.69,.11,.09,'c28c57',.018);
}
function portal(x,y,z){
  bevel(x,y,z,.98,.14,.58,'8294a8',.035);bevel(x,y+.10,z,.90,.065,.51,'b9c9d4',.015);
  const cy=y+.85,cz=z,outer=.51,inner=.36;
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8+.025,b=(i+1)*Math.PI/8-.025;
    const p=(r,t,d)=>[x+Math.cos(t)*r,cy+Math.sin(t)*r,cz+d];
    quad(p(outer,a,.13),p(outer,b,.13),p(inner,b,.13),p(inner,a,.13),i%2?'919eb5':'b2bbcb');
    quad(p(outer,b,-.13),p(outer,a,-.13),p(inner,a,-.13),p(inner,b,-.13),'718197');
    quad(p(outer,a,-.13),p(outer,b,-.13),p(outer,b,.13),p(outer,a,.13),'8390a7');
    quad(p(inner,b,-.13),p(inner,a,-.13),p(inner,a,.13),p(inner,b,.13),'5e82a8');
    if(i%4===0){const xx=x+Math.cos((a+b)/2)*.44,yy=cy+Math.sin((a+b)/2)*.44;ball(xx,yy,z+.15,.073,.073,.03,'ccab63',8,5);ball(xx,yy,z+.18,.043,.043,.023,'65eaff',8,5);}
    tri([x,cy,z+.02],p(inner-.014,a,.02),p(inner-.014,b,.02),i%2?'27c1ed':'55e5f7',true);
  }
  box(x-.40,y+.12,z,.18,.48,.35,'a0a9ba');box(x+.40,y+.12,z,.18,.48,.35,'a0a9ba');
}
function rock(x,y,z){
 // Broken, angular stone surfaces with contrasting strata and soft moss.
 const stone=(xx,yy,zz,rx,h,rz,rot)=>{
  const rings=[[-.02,.72],[h*.28,1],[h*.76,.78],[h,.48]].map(([v,s],j)=>Array.from({length:7},(_,i)=>{const a=i*6.283/7+rot+j*.10,k=1+.09*Math.sin(i*3.1+j);return[xx+Math.cos(a)*rx*s*k,yy+v,zz+Math.sin(a)*rz*s*k];}));
  const colors=['77839a','9ca9bb','b0bbca','8796aa','69798e','a1aebf','8c9bb0'];
  for(let j=0;j<3;j++)for(let i=0;i<7;i++){let k=(i+1)%7;quad(rings[j][k],rings[j][i],rings[j+1][i],rings[j+1][k],colors[(i+j*2)%7]);}
  for(let i=1;i<6;i++)tri(rings[3][0],rings[3][i+1],rings[3][i],'b9c4ce');
 };
 stone(x-.11,y,z,.32,.61,.32,.25);stone(x+.23,y,z+.10,.23,.36,.25,1.2);
 ball(x-.18,y+.56,z-.035,.13,.04,.12,'6a9c5d',8,4);
 ball(x+.24,y+.32,z+.11,.11,.035,.10,'83ae6d',8,4);
}
function flag(x,y,z,col){box(x,y,z,.05,1.45,.05,'e4e6d9');quad([x,y+1.4,z],[x+.48,y+1.27,z],[x+.48,y+1.0,z],[x,y+1.05,z],col,true);}
function shrub(x,y,z){ball(x,y+.16,z,.18,.14,.16,'5dcf73',7,4);ball(x-.09,y+.15,z+.08,.12,.11,.12,'82ea84',6,4);ball(x+.11,y+.16,z-.05,.11,.10,.11,'49b95f',6,4);}
function cloud(x,y,z,s=1){ball(x,y,z,1.5*s,.60*s,.85*s,'f8fdff',10,5);ball(x+1.05*s,y+.15*s,z+.1*s,1.1*s,.52*s,.72*s,'ffffff',10,5);ball(x-.95*s,y+.12*s,z-.08*s,1.0*s,.48*s,.65*s,'eef9ff',9,5);}
const SW=window.WFSpawnerMath,BOSS=window.WFBossMath,LT=window.WFLootTables,WR=window.WFWeaponRules,AP=window.WFProgression;
const T=window.WFTerrain,O=window.WFObjects,S=window.WFScale,C=window.WFCombat,E=window.WFEnemies,D=window.WFNpcs,Q=window.WFQuests,I=window.WFInventory,L=window.WFLogic,A=window.WFAdventures,R=window.WFRuntime,M=window.WFMenu,P=window.WFArsenal;
const N=23,H=11,STEP=.45,WATER=T.WATER,version=1;
const groundTypes=['grass','dirt','sand','stone','water','snow','mud'];
const objects=['log','fence','portal','flower','torch','arch','chest','spring','','tree','pine','rock','block','house','bridge','crystal','goal','checkpoint','spikes','enemy','spawner','switch','gate','platform','npc','loot'];
const categories={"Terræn":[["raise","⛰","Hæv"],["lower","⛏","Sænk"],["flatten","▱","Planér"],["smooth","〰","Udglat"],["land","↑","Dræn / land"],["grass","🌿","Græs"],["dirt","🟫","Jordsti"],["sand","🟨","Sand"],["stone","◼","Stenbund"],["water","💧","Vand"],["snow","❄","Sne"],["mud","🟤","Mudder"],["paintblend","◒","Bland materialer"]],"Natur":[["tree","🌳","Løvtræ"],["pine","🌲","Grantræ"],["rock","🪨","Klippe"],["flower","✿","Blomster"],["bush","🌿","Busk"],["mushroom","🍄","Svampe"],["log","🪵","Træstamme"]],"Bygninger":[["house","🏠","Hus"],["block","🧱","Blok"],["bridge","🪵","Bro"],["fence","🪚","Hegn"],["arch","⛩","Bue"],["ruin","🏛","Tempelruin"]],"Dekoration":[["torch","🔥","Fakkel"],["chest","🎁","Kiste"],["barrel","🛢","Tønde"],["lantern","🏮","Lanterne"],["stall","⛺","Markedsbod"]],"Spillogik":[["crystal","💎","Krystal"],["loot","🪙","Genstande / loot"],["pickup-sword","⚔","Midlertidigt sværd"],["pickup-hammer","🔨","Midlertidig hammer"],["goal","🚩","Mål"],["spawn","👤","Start"],["checkpoint","🏳","Checkpoint"],["spikes","⚠","Fælde"],["enemy","👾","Fjende"],["spawner","🌀","Enemy Spawner"],["npc","💬","NPC / samtale"],["switch","🔘","Kontakt"],["gate","🚪","Port"],["platform","↕","Platform"],["spring","↑","Springplade"]],"Special":[["portal","🌀","Portal"]],"Redigér":[["select","↖","Vælg objekt"],["move","↔","Flyt objekt"],["erase","✕","Slet objekt"],["sample","◉","Pipette"]]};
const propertyTemplates=new Map();let propertyClipboard=null;let testSession=null,backupBusy=false,autoFirst=null,studioRun=null,studioDraft=null,studioDirty=false,studioBusy=false,studioEditing=null,portalArrival=null,portalTransition=null,nearPortal=null,portalScanAt=-Infinity;
let worldShapeActive=false,worldShapePoints=[],worldShapeSettings={shape:'path',width:1,edge:.4,material:'dirt',heightMode:'keep',height:0};
let terrainProfile='smooth',terrainStrokeMode='continuous',terrainHeightMode='sample',terrainHeight=0,terrainSpacing=.20;
let gridStep=.5,rotationStep=15;const multiIds=new Set();let managerMulti=false;
function snapPosition(v){return BT.snap(v,snapObjects,gridStep);}
let world,mode='build',category='Natur',tool='tree',brush=1.5,brushStrength=.65,brushSoft=.75,editorInput='edit',selectedId=null,draft=null,placementRot=0,placementScale=1,placementHeight=0,snapObjects=false,randomNature=false,panX=0,panZ=0,yaw=.65,pitch=.65,zoom=1,cam=null,hover=null,history=[],future=[],held={},player,taken=new Set(),unlocked=false,checkpoint,won=false,elapsed=0,health=10,noticePause=false,dirty=false,channel=1,channels=new Set(),opened=new Set(),currentId='',remotePlayers=[],playWorldId='',campaignRunId='',rewarded=false;
let slimeTrail=window.WFSlimeTrail.create();
const ST=window.WFSlimeTrail,SP=window.WFSlimeProjectiles;
let slimeFX=SP.create();
const SD=window.WFSlimeDeath;let slimeDeaths=SD.create();
window.WFSlimeDeathStatus=()=>({version:'3.2.5.1',active:slimeDeaths.bursts.length,total:slimeDeaths.total});
window.WFSlimeProjectileStatus=()=>({version:'3.2.5.1',shots:combat.projectiles.length,impacts:slimeFX.impacts.length,launched:slimeFX.launched,playerHits:slimeFX.hits});
window.WFSlimeTrailStatus=()=>({version:'3.2.5.1',patches:slimeTrail.patches.length,slowed:!!player&&ST.speedFactor(slimeTrail,player,elapsed,world.heroScale)<1,renderer:engine?'three':'legacy'});
const originalWeaponStats=Object.fromEntries(Object.entries(C.WEAPONS).map(([k,v])=>[k,{...v}])),originalItemNames=Object.fromEntries(Object.entries(I.ITEMS).map(([k,v])=>[k,v.name]));
let progressionBusy=false;
let activeWeaponRules=WR.config(),lootTemplates=new Map(),lootDrops=[],lootDropSerial=0;
let bossTemplate=BOSS.config(),bossStates=new Map(),bossHUDKey='';
let spawnerTemplate=SW.config(),spawnerStates=new Map(),spawned=new Map(),spawnedList=[],spawnedDeadAt=new Map(),spawnSerial=0;
let combat=C.createCombat([]),weapon='fists',permanentRunWeapons=['fists'],enemyTemplate=E.config(),npcTemplate=D.config(),npcStates=new Map(),dialogSession=null,dialogVisits=new Set(),dialogAnswers=new Map(),nearNPC=null,quests=new Map(),visitedAreas=new Set(),questOpen=false,bag=I.createInventory(),inventoryOpen=false,chestTemplate=I.loot({},true),lootTemplate=I.loot({gold:5}),logic=L.createRuntime(),switchVisits=new Set(),logicDraft=null,logicUntil=0;
const valid=(x,z)=>Number.isInteger(x)&&Number.isInteger(z)&&Math.abs(x)<=H&&Math.abs(z)<=H, idx=(x,z)=>(z+H)*N+x+H, cell=(x,z)=>world.cells[idx(x,z)], height=t=>t.ground==='water'?WATER:t.h*STEP, key=(x,z)=>`${x},${z}`, clone=v=>JSON.parse(JSON.stringify(v));
function baseWorld(demo){let w={schema:version,name:demo?'The Emerald Isles':'Min nye verden',mission:'collect',weaponRules:WR.config({mode:demo?'legacy':'local'}),hero:'adventurer',outfit:'blue',skin:'sand',hair:'brown',hat:'cap',spawn:{x:-7,z:5},cells:[]};for(let z=-H;z<=H;z++)for(let x=-H;x<=H;x++){let d=Math.hypot(x*.94,z);let g=demo&&d>10.9?'water':'grass',h=demo&&g!=='water'&&d<4&&z<0?Math.max(0,Math.round((4-d)*.75)):0;w.cells.push({ground:g,h,obj:'',channel:1});}if(demo){const t=(x,z)=>w.cells[idx(x,z)],o=(x,z,obj)=>{t(x,z).obj=obj};for(let x=-8;x<=8;x++)t(x,3).ground='dirt';for(let z=-7;z<=6;z++)t(4,z).ground='dirt';for(let z=-6;z<=1;z++)for(let x=-8;x<=-5;x++){t(x,z).ground='water';t(x,z).h=0;}for(let z=-6;z<=1;z++)t(-6,z).obj='bridge';[[-8,4],[-7,7],[-4,7],[-2,5],[1,6],[6,5],[8,2],[6,-4],[2,-7],[-2,-8],[-4,-3]].forEach(([x,z],i)=>o(x,z,i%3?'tree':'pine'));o(-3,4,'house');o(6,1,'house');o(-2,-3,'rock');o(3,0,'block');o(3,-1,'block');o(-4,1,'checkpoint');o(1,3,'switch');o(4,-3,'gate');o(2,-4,'enemy');o(5,0,'spikes');o(0,-2,'platform');[[-6,3],[-1,3],[4,2],[1,-1],[4,-5]].forEach(([x,z])=>o(x,z,'crystal'));o(4,-7,'goal');o(7,-7,'portal');o(-4,5,'fence');o(-3,5,'flower');o(7,2,'flower');o(5,5,'fence');o(6,5,'fence');t(8,5).ground='sand';t(9,5).ground='sand';t(8,6).ground='sand';}return w;}
function validate(w){if(!w||![1,2].includes(w.schema)||!Array.isArray(w.cells)||w.cells.length!==N*N||!w.spawn||!T.boundsFor(w,w.spawn.x,w.spawn.z)||(w.schema===1&&!valid(w.spawn.x,w.spawn.z)))throw Error('Ugyldig eller inkompatibel verden.');if(!w.cells.every(t=>t&&groundTypes.includes(t.ground)&&Number.isInteger(t.h)&&t.h>=-1&&t.h<=7&&objects.includes(t.obj)))throw Error('Verdens terræn eller objekter er ugyldige.');const sp=w.cells[idx(clamp(Math.round(w.spawn.x),-H,H),clamp(Math.round(w.spawn.z),-H,H))];if(w.placed===undefined&&(sp.obj||(w.schema===1&&sp.ground==='water')))throw Error('Startfelt skal være frit og tørt.');const clean={schema:1,name:String(w.name||'Min verden').slice(0,60),mission:['collect','finish','switches','time'].includes(w.mission)?w.mission:'collect',hero:w.hero==='builder'?'builder':'adventurer',heroScale:S.heroScale(w.heroScale),weapon:'fists',bothWeapons:false,levelWeaponsOnly:w.levelWeaponsOnly===true,logic:L.normalize(w.logic),skin:['sand','amber','umber'].includes(w.skin)?w.skin:'sand',hair:['brown','black','gold','pink'].includes(w.hair)?w.hair:'brown',hat:['cap','none','crown'].includes(w.hat)?w.hat:'cap',outfit:['blue','green','red','purple'].includes(w.outfit)?w.outfit:'blue',spawn:{...w.spawn},cells:w.cells.map(t=>({ground:t.ground,h:t.h,obj:w.schema===1&&t.ground==='water'&&t.obj!=='bridge'?'':t.obj,channel:[1,2,3,4].includes(t.channel)?t.channel:1}))};if(w.schema===2){clean.schema=2;clean.terrain=T.validateTerrain(w.terrain);}if(w.placed!==undefined)clean.placed=w.placed;const next=O.migrate(T.migrate(clean));next.weather=window.WFWeatherMath.normalize(w.weather);next.dayNight=window.WFDayNightMath.normalize(w.dayNight);next.weaponRules=WR.config(w.weaponRules,w.levelWeaponsOnly?'local':'legacy');const generation=window.WFBiomeMath.metadata(w.generation);if(generation)next.generation=generation;next.objectGroups=OM.groups(w.objectGroups,next.placed);if(T.heightAt(next,next.spawn.x,next.spawn.z)<=WATER+.04)throw Error('Startpositionen ligger under vand.');return next;}
// Preview data is isolated; existing 1.2 data can be read but is not overwritten.
const storage=window.WFStorage;
let recoveredId='',recoveryLoaded=false,revision=0,autoTimer=null,saving=false,autoPending=false;
function load(){
 const draft=storage.get('wf-recovery',null);
 if(draft?.world){try{const w=validate(draft.world);recoveredId=draft.id||'';recoveryLoaded=true;return w;}catch(err){console.warn('Invalid recovery draft',err);}}
 const saved=storage.get('worldforge-v1-current',null);
 if(saved){try{return validate(saved);}catch(err){console.warn('Invalid saved world',err);}}
 try{const old=JSON.parse(localStorage.getItem('worldforge-v02'));if(old)return validate(old);}catch{}
 return freshDemo();
}
function saveLabel(text){$('saveState').textContent=text;}
function restorePoints(){return SV.normalize(storage.get('wf-restore-points',[]));}
function renderRestorePoints(){const select=$('wfRestoreSelect'),old=select.value,rows=restorePoints();select.replaceChildren();const blank=document.createElement('option');blank.value='';blank.textContent=rows.length?'Vælg gendannelsespunkt':'Ingen gendannelsespunkter';select.append(blank);for(const r of rows){const o=document.createElement('option');o.value=r.key;o.textContent=(r.world.name||'Verden')+' · '+new Date(r.updated).toLocaleString('da-DK',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' · '+r.reason;select.append(o);}select.value=rows.some(r=>r.key===old)?old:'';$('wfRestoreApply').disabled=backupBusy||saving||!select.value;$('wfBackupCreate').disabled=backupBusy||saving;$('wfBackupCount').textContent=rows.length+' / '+SV.LIMIT+' lokale punkter';}
async function createRestorePoint(){if(mode!=='build'||saving||backupBusy)return;if(draft||worldShapeActive){status('Afslut objektkladde eller markering først.');return;}finishStroke();backupBusy=true;renderRestorePoints();const next=SV.add(restorePoints(),SV.record(world,currentId,'Manuel',O.newId()));const ok=await storage.write({'wf-restore-points':next});backupBusy=false;renderRestorePoints();$('wfBackupStatus').textContent=ok?'Gendannelsespunkt gemt.':'Lagring mislykkedes – eksportér JSON.';}
async function restorePoint(){if(mode!=='build'||saving||backupBusy)return;const r=restorePoints().find(v=>v.key===$('wfRestoreSelect').value);if(!r)return;let next;try{next=validate(r.world);}catch(e){$('wfBackupStatus').textContent='Punktet kunne ikke åbnes: '+e.message;return;}if(draft||worldShapeActive){status('Afslut objektkladde eller markering først.');return;}if(!confirm('Gendan '+next.name+'? Den nuværende verden sikres først.'))return;finishStroke();backupBusy=true;renderRestorePoints();const before={revision,mode,world};const rows=SV.add(restorePoints(),SV.record(world,currentId,'Før gendannelse',O.newId()));const ok=await storage.write({'wf-restore-points':rows});backupBusy=false;if(ok&&!CP.restoreStillCurrent(before,{revision,mode,world,pending:!!draft||worldShapeActive||!!stroke})){renderRestorePoints();$('wfBackupStatus').textContent='Verden blev ændret under sikring. Gendannelse afbrudt.';return;}if(!ok){renderRestorePoints();$('wfBackupStatus').textContent='Kunne ikke sikre nuværende verden. Gendannelse afbrudt.';return;}replace(next,'Gendannelsespunkt indlæst');currentId=r.id&&library.some(v=>v.id===r.id)?r.id:'';markDirty();scheduleRecovery();renderRestorePoints();$('wfBackupStatus').textContent='Gendannet som kladde · gem for at opdatere biblioteket.';}
$('wfBackupCreate').onclick=createRestorePoint;$('wfRestoreSelect').onchange=renderRestorePoints;$('wfRestoreApply').onclick=restorePoint;$('wfTestReturn').onclick=()=>{if(studioRun)endStudioTest();else setMode('build');};
function markDirty(){dirty=true;revision++;saveLabel('Ikke gemt');syncStudioReturn();}
function snapshot(){return {world:clone(world),id:currentId};}
function restoreSnapshot(s){cancelWorldShape();world=s.world;T.setActive(world);applyBuilderView(builderView());currentId=s.id||'';playWorldId='';campaignRunId='';clearObjectSelection();}
function scheduleRecovery(){if(!dirty||mode!=='build')return;const now=performance.now();if(autoFirst===null)autoFirst=now;autoPending=true;clearTimeout(autoTimer);autoTimer=setTimeout(()=>flushRecovery(),SV.delay(autoFirst,now));}
async function flushRecovery(force=false){
 clearTimeout(autoTimer);autoTimer=null;autoFirst=null;if(!R.shouldRecover(testSession?testSession.dirty:dirty,autoPending,world,mode,force))return;autoPending=false;
 const rev=revision,record=SV.recovery(world,currentId,testSession);
 // Synchronous emergency checkpoint before Safari can suspend the tab.
 if(force)storage.checkpointRecovery?.(record);
 const ok=await storage.write({'wf-recovery':record});
 if(revision===rev&&dirty)saveLabel(ok?'Kladde sikret kl. '+new Date(record.updated).toLocaleTimeString('da-DK',{hour:'2-digit',minute:'2-digit'}):'Kladde ikke gemt – eksportér JSON');if(ok&&!$('hubPanel').hidden)$('recoverDraft').hidden=false;
}

function freshDemo(){const w=T.addDemoRelief(validate(baseWorld(true)));const accents=[['stall',-6.2,3.8,15,1.15],['barrel',-5.4,3.8,10,.85],['lantern',-2.2,3.7,0,1.15],['lantern',6.3,3.7,0,1.15],['mushroom',-7.4,-3.8,45,1.2],['bush',-6.6,-4.2,30,1.05],['ruin',7.4,-5.7,20,1.1],['mushroom',6.3,-4.5,50,.9]];for(let i=0;i<accents.length;i++){const [obj,x,z,rotation,scale]=accents[i],o={id:'env-demo-'+i,obj,x,z,rotation,scale,channel:1};if(!O.placement(w,o,(x,z)=>T.heightAt(w,x,z),WATER)&&!w.placed.some(q=>O.contains(q,x,z,.5)))w.placed.push(o);}return w;}
window.addEventListener('wfslime201',e=>{if(mode==='build'){const d=e.detail;if(d.status==='failed')status('Slimmonster #201: '+d.detail);else if(d.status==='ready')status('Slimmonster #201 indlæst');}});
function status(s){$('status').textContent=s;if(!$('hubPanel').hidden)$('menuStatus').textContent=s;}
function remember(){history.push(snapshot());while(history.length>window.WFExpansionMath.historyLimit(world))history.shift();future=[];markDirty();}
function changed(s){world.objectGroups=OM.groups(world.objectGroups,world.placed);for(const id of multiIds)if(!world.placed.some(o=>o.id===id))multiIds.delete(id);simIndex=null;rebuild();sync();status(s);scheduleRecovery();}
function sync(){syncExpansion();syncWeather();syncDayNight();if(mode==='play'&&!I.equip(bag,weapon))weapon='fists';syncCombatHUD();syncObjectPanel();$('logicCount').textContent=(world.logic||[]).length+' forbindelser';$('openLogic').disabled=mode!=='build';$('quickLogic').hidden=mode!=='build'; $('worldtitle').textContent=world.name;$('worldname').value=world.name;$('mission').value=world.mission;$('outfit').value=world.outfit;$('hero').value=world.hero||'adventurer';$('heroScale').value=String(world.heroScale);syncWeaponFields('wfWorldWeapons',world.weaponRules,'legacy');syncInventoryHUD();$('combatHud').hidden=mode!=='play';$('weaponSwap').textContent=C.WEAPONS[weapon].name+' ↔';syncEnemyCount();for(const k of ['skin','hair','hat'])$(k).value=world[k]||({skin:'sand',hair:'brown',hat:'cap'})[k];$('undo').disabled=!history.length||mode==='play';$('redo').disabled=!future.length||mode==='play';$('quickUndo').disabled=$('undo').disabled;$('quickRedo').disabled=$('redo').disabled;syncStats();syncQuestHUD();$('objective').textContent=mode==='build'?'Skab, test og gem din egen verden.':({collect:'Saml alle krystaller og find det røde flag.',finish:'Find det røde flag.',switches:'Aktivér alle kontaktkanaler og find flaget.',time:'Find flaget inden 60 sekunder.'})[world.mission]+(mode==='play'&&!Q.mainComplete(quests)?' · Aflever alle hovedmissioner.':'');}
let statsSignature='';
let combatHUDSignature='';
function syncCombatHUD(){syncBossHUD();const hp=Math.max(0,Math.min(10,health)),signature=[hp,weapon,bag.fists,bag.sword,bag.hammer,mode,!!levelLoading,won,noticePause,!!dialogSession,questOpen,inventoryOpen,C.progress(combat,elapsed)>=0].join('|');if(signature===combatHUDSignature)return;combatHUDSignature=signature;$('wfHealth').setAttribute('aria-valuenow',String(hp));$('wfHealthFill').style.width=(hp*10)+'%';$('wfHealthText').textContent=Number(hp.toFixed(2))+' / 10 HP';for(const [id,k] of [['wfFists','fists'],['wfSword','sword'],['wfHammer','hammer']]){const b=$(id),owned=I.equip(bag,k);b.disabled=!owned||weapon===k||mode!=='play'||!!levelLoading||won||noticePause||!!dialogSession||questOpen||inventoryOpen||C.progress(combat,elapsed)>=0;b.setAttribute('aria-pressed',String(weapon===k));b.title=C.WEAPONS[k].name+(owned?'':' · Ikke tilgængelig');}}
function chooseWeapon(k){if(levelLoading||mode!=='play'||won||noticePause||dialogSession||questOpen||inventoryOpen||!$('hubPanel').hidden||C.progress(combat,elapsed)>=0||!I.equip(bag,k))return;weapon=k;sync();status(C.WEAPONS[k].name+' valgt');}
function syncStats(){const count=world.placed.filter(t=>t.obj==='crystal').length,items=mode==='play'?[`💎 ${taken.size} / ${count}`,`${Math.floor(elapsed)} sek.`,`Kontakter ${channels.size} / ${new Set(world.placed.filter(t=>t.obj==='switch').map(t=>t.channel||1)).size}`]:['Organisk terræn',`${world.placed.length} objekter`,`${count} krystaller`],signature=items.join('|');if(signature===statsSignature)return;statsSignature=signature;$('stats').replaceChildren();for(const text of items){const el=document.createElement('span');el.textContent=text;$('stats').append(el);}}
// Cached 3D geometry previews. No additional GPU context or remote images.
const thumbnailCache=new Map();
function makeThumbnail(kind){
 if(thumbnailCache.has(kind))return thumbnailCache.get(kind);
 if(kind==='crystal'||!O.KINDS.includes(kind))return null;
 const oldMesh=mesh,oldNormals=meshNormals;
 try{
 mesh=[];meshNormals=[];
 const o={obj:kind,x:0,z:0,rotation:0,scale:1,channel:1};
 renderObj(o,0,0,0);drawMoving(o,0,0,0,0,true);
 const data=mesh,ns=meshNormals; if(!data.length)return null;
 const cv=document.createElement('canvas');cv.width=144;cv.height=112;
 const ctx=cv.getContext('2d');if(!ctx)return null;
 const points=[],triangles=[];let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 const yaw=.68,pitch=.36,c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 for(let i=0;i<data.length;i+=6){const x=data[i],y=data[i+1],z=data[i+2],d=x*s+z*c,u=x*c-z*s,v=y*cp-d*sp;
 points.push([u,v,d*cp+y*sp]);minX=Math.min(minX,u);maxX=Math.max(maxX,u);minY=Math.min(minY,v);maxY=Math.max(maxY,v);}
 const scale=Math.min(122/Math.max(.01,maxX-minX),92/Math.max(.01,maxY-minY)),cx=(maxX+minX)/2,cy=(maxY+minY)/2;
 for(let i=0;i<points.length;i+=3){
 const a=points[i],b=points[i+1],c=points[i+2],area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 if(Math.abs(area)<1e-8)continue;
 const j=i*6;let shade=1;
 if(engine&&ns.length){const n=i*3;shade=.70+.30*Math.max(0,ns[n]*-.38+ns[n+1]*.82+ns[n+2]*.42);}
 const col=[data[j+3],data[j+4],data[j+5]].map(v=>Math.round(Math.min(1,v*shade+.045)*255));
 triangles.push({i,depth:(a[2]+b[2]+c[2])/3,col:'rgb('+col.join(',')+')'});
 }
 triangles.sort((a,b)=>a.depth-b.depth);
 ctx.clearRect(0,0,144,112);ctx.fillStyle='#08091638';ctx.beginPath();ctx.ellipse(72,101,39,7,0,0,Math.PI*2);ctx.fill();
 for(const t of triangles){ctx.fillStyle=t.col;ctx.strokeStyle=t.col;ctx.lineWidth=.45;ctx.beginPath();for(let j=0;j<3;j++){const p=points[t.i+j],x=72+(p[0]-cx)*scale,y=55-(p[1]-cy)*scale;if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.closePath();ctx.fill();ctx.stroke();}
 const url=cv.toDataURL('image/png');thumbnailCache.set(kind,url);return url;
 }catch(err){console.warn('Miniature unavailable',kind,err);return null;}finally{mesh=oldMesh;meshNormals=oldNormals;}
}
const SLIME_ICON='data:image/svg+xml;charset=utf-8,'+encodeURIComponent("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 90\"><defs><linearGradient id=\"j\" x2=\"0\" y2=\"1\"><stop stop-color=\"#19c9d4\"/><stop offset=\".7\" stop-color=\"#13c8af\"/><stop offset=\"1\" stop-color=\"#c5ef67\"/></linearGradient></defs><path d=\"M37 24Q22 21 24 11Q28 4 38 14L43 22Q35 1 50 2Q63 3 57 23Q68 10 76 16Q81 24 63 29Q88 37 94 64Q100 86 50 86Q0 86 6 64Q10 37 37 24Z\" fill=\"url(#j)\" stroke=\"#a1f9ce\" stroke-width=\"1.5\"/><ellipse cx=\"27\" cy=\"40\" rx=\"10\" ry=\"4\" fill=\"#d2fff5\" transform=\"rotate(-30 27 40)\" opacity=\".8\"/><path d=\"M24 49L41 57Q41 71 30 67Q22 65 24 49ZM76 49L59 57Q59 71 70 67Q78 65 76 49Z\" fill=\"#174c41\"/><circle cx=\"34\" cy=\"58\" r=\"3.6\" fill=\"#dfff9b\"/><circle cx=\"66\" cy=\"58\" r=\"3.6\" fill=\"#dfff9b\"/><path d=\"M39 70Q50 76 61 70Q58 83 50 83Q42 83 39 70Z\" fill=\"#54313b\"/><ellipse cx=\"50\" cy=\"78\" rx=\"6\" ry=\"3\" fill=\"#fa8186\"/></svg>");
function chooseBuilderTool(id,cat,label){if(mode!=='build')return false;cancelWorldShape();finishStroke();if(!['move','select','erase','sample'].includes(id))clearObjectSelection();if(id.startsWith('pickup-')){tool='loot';lootTemplate=I.loot({weapon:id.slice(7)});}else{tool=id;if(id==='loot')lootTemplate=I.loot({gold:5});}category=cat;$('assetSearch').value='';setEditorInput('edit');syncObjectPanel();renderTools();status(label+' valgt');if(isCompactEditor())setDrawer(null);window.dispatchEvent(new CustomEvent('wf-builder-tool',{detail:{id}}));return true;}
function renderTools(){
 const tabs=$('categories'),tools=$('tools'),query=$('assetSearch').value.trim().toLocaleLowerCase('da');
 tabs.replaceChildren();tools.replaceChildren();
 for(const name of Object.keys(categories)){const btn=document.createElement('button');btn.textContent=name;btn.classList.toggle('active',name===category&&!query);btn.setAttribute('aria-pressed',String(name===category&&!query));btn.onclick=()=>{finishStroke();clearObjectSelection();$('assetSearch').value='';category=name;tool=categories[name][0][0];setEditorInput('edit');renderTools();};tabs.append(btn);}
 const items=query?Object.entries(categories).flatMap(([cat,items])=>items.map(v=>[...v,cat])).filter(([id,icon,label,cat])=>(id+' '+label+' '+cat).toLocaleLowerCase('da').includes(query)):categories[category].map(v=>[...v,category]);
 $('assetCount').textContent=items.length+' værktøjer';
 if(!items.length){const p=document.createElement('p');p.className='empty-assets';p.textContent='Ingen match. Prøv en anden søgning.';tools.append(p);}
 for(const [id,icon,label,cat] of items){
 const btn=document.createElement('button');btn.dataset.tool=id;const active=id.startsWith('pickup-')?tool==='loot'&&lootTemplate.weapon===id.slice(7):tool===id&&!(id==='loot'&&lootTemplate.weapon!=='none');btn.classList.toggle('active',active);btn.setAttribute('aria-pressed',String(active));btn.title=label;
 const art=document.createElement('span');art.className='asset-art';const url=id==='enemy'?SLIME_ICON:makeThumbnail(id);
 if(url){const img=document.createElement('img');img.src=url;img.alt='';img.draggable=false;art.append(img);}else{const span=document.createElement('span');span.className='symbol';span.textContent=icon;art.append(span);if(T.PAINT_KINDS.includes(id))art.dataset.material=id;}
 const text=document.createElement('span');text.className='asset-label';text.textContent=label;btn.append(art,text);
 btn.onclick=()=>chooseBuilderTool(id,cat,label);tools.append(btn);
 }
 syncObjectPanel();
}
function channelColor(n){return ['f7a94b','55aef8','72da85','c792f5'][(n||1)-1]||'f7a94b';}
function platformLift(o){return DP.lift(o,logic.platforms.get(o.id)?.phase??elapsed*1.6);}
function gateOpen(o){return mode==='play'?DP.gate(o,logic.gates,channels):channels.has(o.channel||1);}
function enemyActive(o){return mode!=='play'||!logic.inactive.has(o.id);}
function environmentProp(t,x,y,z){
 switch(t){
 case'bush':for(let i=0;i<5;i++){const a=i*2.4;ball(x+Math.cos(a)*.19,y+.22+(i%2)*.08,z+Math.sin(a)*.19,.25,.24,.25,['469a54','64b45b','85cc65'][i%3],10,6);}for(let i=0;i<5;i++){let a=i*2.3;ball(x+Math.cos(a)*.31,y+.30,z+Math.sin(a)*.31,.045,.045,.045,'d76b90',7,4);}break;
 case'mushroom':for(let i=0;i<3;i++){let a=i*2.1,xx=x+Math.sin(a)*.16,zz=z+Math.cos(a)*.16,r=.12+i*.036;cone(xx,y,zz,.044,.18+i*.06,'f0d7b4',10,.034);ball(xx,y+.19+i*.06,zz,r,r*.56,r,'c46a52',12,7);for(let j=0;j<4;j++){let a=j*1.57+i;ball(xx+Math.cos(a)*r*.55,y+.19+i*.06+r*.45,zz+Math.sin(a)*r*.55,.027,.014,.026,'fff0d9',6,3);}}break;
 case'barrel':cone(x,y,z,.22,.11,'a97342',16,.27);cone(x,y+.11,z,.27,.39,'b78850',16,.27);cone(x,y+.50,z,.27,.12,'9e6d3d',16,.22);for(let v of [.12,.44])cone(x,y+v,z,.283,.048,'526476',16,.283);disk(x,y+.625,z,.21,'c49a61');break;
 case'lantern':bevel(x,y,z,.24,.09,.24,'8f99a5');cone(x,y+.09,z,.08,.91,'72513a',12,.055);bevel(x,y+.94,z,.25,.075,.25,'586278');bevel(x,y+1.015,z,.18,.18,.18,'ffd17b');for(let a of [-1,1])for(let b of [-1,1])bevel(x+a*.095,y+1.0,z+b*.095,.025,.22,.025,'69594e');cone(x,y+1.22,z,.19,.12,'62728a',4,.04);break;
 case'stall':for(let a of [-1,1])for(let b of [-1,1])bevel(x+a*.5,y-.1,z+b*.38,.10,1.45,.10,'936039');bevel(x,y+.49,z,.99,.14,.76,'c29460');bevel(x,y+.12,z+.37,.99,.40,.10,'ad794a');for(let i=0;i<8;i++){const xx=x-.57+i*.16,col=i%2?'f0c16d':'b56b91';quad([xx,y+1.43,z-.48],[xx+.155,y+1.43,z-.48],[xx+.155,y+1.24,z+.50],[xx,y+1.24,z+.50],col);bevel(xx+.077,y+1.11,z+.48,.155,.13,.035,col);}for(let i=0;i<5;i++)ball(x-.35+i*.17,y+.68,z+.10,.07,.07,.07,i%2?'d86c4e':'82b95a',8,5);break;
 case'ruin':for(let i=0;i<2;i++){let xx=x+(i? .30:-.30);bevel(xx,y-.19,z,.32,.28,.54,'9da6ac');for(let j=0;j<(i?3:5);j++){bevel(xx+(j%2?.02:-.02),y+.09+j*.24,z,.27,.225,.36,['a5b1b8','bac4c8','94a1ab'][j%3]);if(j%2===0)ball(xx-.08,y+.28+j*.24,z+.18,.10,.035,.07,'6b9c5c',8,4);}}bevel(x-.12,y+1.31,z,.45,.17,.42,'b8c5c9');break;
 }
}
function fallbackLog(x,y,z){
 const a=[x-1,y+.33,z],b=[x+1,y+.33,z];limb(a,b,.33,.32,'895335',12);limb(b,a,.32,.33,'9b633b',12);
 for(const sign of [-1,1]){const xx=x+sign*1.001;for(let k=0;k<12;k++){const a=k*Math.PI/6,b=(k+1)*Math.PI/6;for(const [r0,r1,col] of [[0,.12,'d9a25c'],[.12,.15,'b77f44'],[.15,.23,'e0aa63'],[.23,.25,'bc8649'],[.25,.29,'e5b574']]){const p=(r,t)=>[xx,y+.33+Math.cos(t)*r,z+Math.sin(t)*r];const q=[p(r0,a),p(r1,a),p(r1,b),p(r0,b)];if(sign>0)quad(q[3],q[2],q[1],q[0],col);else quad(...q,col);}}}
 limb([x+.35,y+.48,z],[x+.48,y+.72,z],.12,.07,'95623d',7);
 ball(x-.25,y+.62,z,.40,.06,.22,'72a94a',8,4);
}
function renderObj(t,x,z,y){switch(t.obj){case'spawner':cone(x,y,z,.42,.09,'36465e',12,.40);cone(x,y+.09,z,.35,.08,'76518f',12,.33);disk(x,y+.175,z,.27,'a46ee5');for(let i=0;i<4;i++){const a=i*Math.PI/2;bevel(x+Math.cos(a)*.31,y+.13,z+Math.sin(a)*.31,.10,.29,.10,'536480',.025);}ball(x,y+.35,z,.12,.17,.12,'d18aff',8,6);break;case'log':fallbackLog(x,y,z);break;case'bush':case'mushroom':case'barrel':case'lantern':case'stall':case'ruin':environmentProp(t.obj,x,y,z);break;case'tree':tree(x,y,z);break;case'pine':tree(x,y,z,true);break;case'rock':rock(x,y,z);break;case'block':bevel(x,y,z,.94,.88,.94,'879bb0',.075);bevel(x,y+.76,z,.90,.12,.90,'b9c9d6',.035);for(const a of [-1,1]){bevel(x+a*.35,y+.10,z+.465,.12,.52,.025,'aebdcc',.008);}break;case'house':house(x,y,z);break;case'bridge':bridge(x,y,z);break;case'fence':fence(x,y,z);break;case'portal':portal(x,y,z);break;case'goal':flag(x,y,z,'f66658');break;case'checkpoint':flag(x,y,z,'79d5fa');break;case'spikes':box(x,y,z,.8,.07,.8,'747988');for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)cone(x+i*.23,y+.07,z+j*.23,.085,.29,'dbdce2',5);break;case'switch':cone(x,y,z,.35,.055,'465c75',12,.33);cone(x,y+.055,z,.25,.045,channels.has(t.channel||1)?'76efb0':channelColor(t.channel),12,.23);break;case'gate':if(mode==='build'||!gateOpen(t)){box(x-.42,y,z,.13,1.5,.75,'876846');box(x+.42,y,z,.13,1.5,.75,'876846');box(x,y+1.4,z,.95,.15,.75,'d2a664');for(let i=-2;i<=2;i++)box(x+i*.16,y,z,.065,1.4,.15,channelColor(t.channel));}break;case'flower':for(let i=0;i<4;i++){const a=i*2.1,xx=x+Math.sin(a)*.26,zz=z+Math.cos(a)*.26;box(xx,y,zz,.025,.20,.025,'43864c');for(let k=0;k<5;k++){const a=k*Math.PI*2/5;ball(xx+Math.cos(a)*.062,y+.22,zz+Math.sin(a)*.062,.056,.031,.056,i%2?'fff3dc':'e7a9ef',6,4);}ball(xx,y+.244,zz,.047,.03,.047,'ffd95e',7,4);}break;case'torch':bevel(x,y,z,.13,.74,.13,'8f603d',.02);cone(x,y+.66,z,.105,.17,'505967',10,.17);cone(x,y+.81,z,.17,.055,'c99a53',10,.17);ball(x,y+.93,z,.12,.17,.11,'ef8d36',9,6);ball(x,y+.91,z+.035,.07,.12,.07,'ffdf7b',8,5);break;case'arch':for(const a of [-1,1]){bevel(x+a*.32,y,z,.27,.15,.42,'74889c',.035);for(let i=0;i<4;i++)bevel(x+a*.32,y+.15+i*.245,z,.22,.235,.34,i%2?'a4b3bd':'b9c7ce',.025);}bevel(x,y+1.13,z,.91,.22,.40,'c7d4da',.045);bevel(x,y+1.17,z+.21,.16,.15,.035,'e7b961',.015);break;case'chest':case'loot':break;case'spring':cone(x,y,z,.42,.09,'526b86',12,.40);cone(x,y+.09,z,.27,.12,'83cce6',10,.23);cone(x,y+.20,z,.29,.045,'d5e6ed',12,.26);disk(x,y+.247,z,.21,'70def4');for(let i=0;i<4;i++){const a=i*Math.PI/2;ball(x+Math.cos(a)*.33,y+.09,z+Math.sin(a)*.33,.034,.028,.034,'dfbd72',6,4);}break;}}
// Exactly one horizontal surface per cell. Sidewalls exist only where the neighbour is lower.
// Heightfield meshes replace all individual terrain boxes.
let flatGround=null;
function heightMeshLegacy(data){
  const {positions:p,colors:c,indices}=data;
  for(let k=0;k<indices.length;k+=3){
    const ids=[indices[k],indices[k+1],indices[k+2]],a=ids.map(i=>Array.from(p.subarray(i*3,i*3+3)));
    const n=norm(cross(sub(a[1],a[0]),sub(a[2],a[0]))),shade=.82+.18*Math.max(0,dot(n,light));
    for(let i=0;i<3;i++){const j=ids[i]*3;mesh.push(...a[i],c[j]*shade,c[j+1]*shade,c[j+2]*shade);}
  }
}
function objectY(t,x=t.x,z=t.z){return (t.obj==='bridge'?Math.max(0,T.heightAt(world,x,z)+.1)-.1:Math.max(T.heightAt(world,x,z),t.obj==='checkpoint'?WATER+.02:-2.5))+O.altitude(t);}
function objectNormal(o){return O.groundNormal(o,(x,z)=>T.heightAt(world,x,z));}
// All mesh parts, including normals, use the same local transform as collision.
function transformed(o,draw){const start=mesh.length,nstart=meshNormals.length,y=objectY(o),a=o.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),k=o.scale,n=objectNormal(o);draw(0,y,0);for(let i=start;i<mesh.length;i+=6){const x=mesh[i]*k,z=mesh[i+2]*k,v=O.tilt([x*c+z*s,(mesh[i+1]-y)*k,-x*s+z*c],n);mesh[i]=o.x+v[0];mesh[i+1]=y+v[1];mesh[i+2]=o.z+v[2];}for(let i=nstart;i<meshNormals.length;i+=3){const x=meshNormals[i],z=meshNormals[i+2],v=O.tilt([x*c+z*s,meshNormals[i+1],-x*s+z*c],n);meshNormals[i]=v[0];meshNormals[i+1]=v[1];meshNormals[i+2]=v[2];}}
function drawNPC(o,x,y,z,now,preview){
 const cfg=D.config(o.npc),look=D.LOOKS[cfg.look],state=!preview&&mode==='play'?npcStates.get(o.id):null;
 const stride=state?.walking?Math.sin(now*.012)*.045:0;
 for(const a of [-1,1]){box(x+a*.075,y+.025,z+stride*a,.105,.18,.12,'4e4963');box(x+a*.075,y,z+.035+stride*a,.12,.065,.16,'745138');ball(x+a*.177,y+.33,z-stride*a,.055,.12,.055,look.coat,8,5);ball(x+a*.177,y+.24,z-stride*a,.049,.048,.045,look.skin,7,4);}
 ball(x,y+.34,z,.15,.18,.12,look.coat,10,6);bevel(x,y+.23,z,.25,.045,.22,'72513e',.01);bevel(x,y+.23,z+.118,.075,.06,.03,look.trim,.012);for(const a of [-1,1]){ball(x+a*.15,y+.43,z,.065,.065,.065,look.coat,8,5);ball(x+a*.16,y+.61,z,.038,.06,.034,look.skin,8,5);bevel(x+a*.065,y+.32,z+.116,.025,.13,.025,look.trim,.006);}
 ball(x,y+.61,z,.158,.17,.145,look.skin,12,8);ball(x,y+.71,z-.025,.163,.095,.15,look.hair,10,6);
 for(const a of [-1,1]){ball(x+a*.054,y+.63,z+.133,.021,.027,.014,'f7f5e8',7,4);ball(x+a*.054,y+.63,z+.147,.012,.017,.007,'354157',6,4);}
 ball(x,y+.59,z+.143,.025,.025,.024,look.skin,7,4);for(const a of [-1,1]){bevel(x+a*.054,y+.674,z+.137,.052,.016,.018,look.hair,.004);ball(x+a*.050,y+.637,z+.153,.006,.007,.004,'ffffff',5,3);}bevel(x,y+.552,z+.139,.055,.014,.017,'9b5849',.004);
 if(cfg.look==='merchant'){cone(x,y+.746,z,.195,.09,look.coat,12,.11);box(x,y+.35,z-.13,.22,.24,.12,'ac7c4c');}
 else if(cfg.look==='ranger'){cone(x,y+.72,z,.18,.17,look.coat,12,.025);ball(x+.13,y+.44,z-.12,.06,.15,.06,look.trim,8,5);}
 else{box(x,y+.46,z+.104,.23,.045,.06,look.trim);box(x,y+.28,z-.14,.22,.20,.10,'93643f');}
 if(!preview){const cy=y+.99,quest=quests.get(o.id),clr=quest?.state==='ready'?'87f5a1':quest?.state==='active'?'82d4ff':quest?.state==='complete'||quest?.state==='locked'?'b0a7c3':'ffe5a0';ball(x,cy,z,.10,.08,.08,clr,8,5);for(let i=-1;i<=1;i++)ball(x+i*.039,cy,z+.068,.015,.015,.012,'765689',6,3);}
}
function drawMoving(o,x,y,z,now,preview=false,importedSlime=false){if(o.obj==='chest'){const open=!preview&&mode==='play'&&opened.has(o.id);bevel(x,y,z,.6,.28,.42,'9a6038',.045);bevel(x,y+.28,z,.63,.065,.45,'d3a153',.015);for(const a of [-1,1]){bevel(x+a*.20,y+.04,z+.215,.075,.22,.035,'687b8f',.012);ball(x+a*.20,y+.09,z+.237,.02,.02,.012,'e8c67f',6,4);}if(open){box(x,y+.33,z-.19,.63,.29,.07,'dba95b');box(x,y+.34,z-.146,.48,.21,.014,'78523d');}else{bevel(x,y+.34,z,.63,.13,.45,'b77f44',.04);for(const a of [-1,1])bevel(x+a*.20,y+.35,z,.075,.125,.46,'d6ad66',.016);}bevel(x,y+.14,z+.225,.14,.14,.045,'e9c779',.02);ball(x,y+.20,z+.255,.023,.032,.012,'534337',7,4);}if(o.obj==='loot'&&(preview||mode!=='play'||!opened.has(o.id))){const q=I.loot(o.loot),yy=y+.16+Math.sin(now*.004+o.x)*.055;if(o.rarity){disk(x,y+.025,z,.33,LT.COLORS[o.rarity]);}if(q.weapon!=='none'){box(x,yy,z,.07,.29,.07,'926442');if(q.weapon==='hammer')box(x,yy+.26,z,.29,.15,.13,'a7b9d1');else{box(x,yy+.24,z,.095,.25,.035,'d9ebf6');box(x,yy+.21,z,.24,.055,.08,'efc16b');}}else if(q.potion){ball(x,yy+.09,z,.13,.14,.13,'ec79a6',10,7);box(x,yy+.22,z,.075,.09,.075,'eac381');}else if(q.shield){box(x,yy,z,.23,.27,.09,'88b9d5');ball(x,yy+.14,z+.06,.055,.055,.04,'ffe2a0',7,4);}else{for(let i=0;i<3;i++)ball(x-.09+i*.09,yy+i*.035,z,.07,.045,.07,'f3c44f',10,5);}}if(o.obj==='npc')drawNPC(o,x,y,z,now,preview);if(o.obj==='enemy'){
 const active=!preview&&mode==='play',state=active?combat.enemies.get(o.id):null;if(state&&state.hp<=0)return;
 const cfg=E.config(o.enemy),warn=state?.state==='windup',recover=state?.state==='recover',flash=state&&state.flashUntil>elapsed,stats=E.TYPES[cfg.type],p=warn?Math.max(0,1-(state.until-elapsed)/stats.windup):0;
 const pulse=warn?Math.sin(p*Math.PI)*.11:0,bob=active?Math.sin(now*.009)*.025:0;
 const col=flash?'ffb4a0':warn?'f8ad65':cfg.type==='hunter'?'4fae80':cfg.type==='guardian'?'8196b5':'27bfae';
 if(cfg.type==='guardian'){
  bevel(x,y+.08,z,.51,.46,.43,col,.07);bevel(x,y+.40,z,.43,.32,.38,'a4b4c7',.065);bevel(x,y+.22,z+.225,.23,.20,.045,'4d627e',.035);ball(x,y+.32,z+.253,.07,.08,.033,'72e7f2',8,5);
  for(const a of [-1,1]){bevel(x+a*.27,y+.18+pulse,z+.03,.24,.31,.26,col,.045);bevel(x+a*.16,y,z,.22,.14,.27,'53657f',.035);bevel(x+a*.09,y+.56,z+.19,.065,.045,.025,'f4cf74',.009);}
 }else if(cfg.type==='hunter'){
  ball(x,y+.24+bob,z,.24,.21,.23,col,10,6);ball(x,y+.47+bob,z+.07,.19,.18,.18,col,10,6);ball(x,y+.24+bob,z+.17,.16,.15,.10,'d0c28a',9,5);ball(x,y+.41+bob,z+.207,.10,.065,.06,'92cb8b',8,5);ball(x,y+.445+bob,z+.256,.047,.027,.02,'475445',7,4);
  for(const a of [-1,1]){cone(x+a*.12,y+.53+bob,z,.085,.19,'7ed0a1',5);ball(x+a*.075,y+.48+bob,z+.22,.04,.05,.025,'f4ffe4',7,4);ball(x+a*.075,y+.48+bob,z+.244,.02,.031,.013,'314b3d',7,4);ball(x+a*.20,y+.21+bob,z+.11,.075,.11,.08,col,8,5);ball(x+a*.18,y+.07,z+.13,.09,.07,.12,'356e54',7,4);}
 }else if(!importedSlime){
  // Missing model marker only; the old purple character has been removed.
  const r=.20,cy=y+.20;for(let i=0;i<4;i++){const a=i*Math.PI/2,b=(i+1)*Math.PI/2;const p=[x+Math.sin(a)*r,cy,z+Math.cos(a)*r],q=[x+Math.sin(b)*r,cy,z+Math.cos(b)*r];quad(p,q,[x,cy+.18,z],p,'50d9c6',true);quad(q,p,[x,cy-.18,z],q,'269e9a',true);}

 }
 if(o.boss?.enabled){const yy=y+1.10;for(let i=0;i<5;i++){const a=i*Math.PI*2/5;cone(x+Math.cos(a)*.16,yy,z+Math.sin(a)*.16,.06,.12,'ffd278',5);}cone(x,yy-.06,z,.23,.055,'d29b53',10,.23);}
 if(active&&state){
  if(warn||recover){const r=E.attackRange(o,state)/o.scale,clr=warn?'ffb04e':'9e8cb9';for(let i=0;i<24;i++){const a=i*Math.PI/12,b=a+Math.PI/12;quad([x+Math.sin(a)*r,y+.026,z+Math.cos(a)*r],[x+Math.sin(a)*(r-.025),y+.026,z+Math.cos(a)*(r-.025)],[x+Math.sin(b)*(r-.025),y+.026,z+Math.cos(b)*(r-.025)],[x+Math.sin(b)*r,y+.026,z+Math.cos(b)*r],clr,true);}}
  const barY=y+(importedSlime ? .96 : .83);box(x,barY,z,.60,.065,.09,'42324d');box(x-.28*(1-state.hp/state.max),barY+.01,z,.56*state.hp/state.max,.04,.10,warn?'ffb04e':'8cef8c');
 }
}if(o.obj==='platform'){const py=y+(mode==='play'&&!preview?platformLift(o):DP.lift(o,0));bevel(x,py-.13,z,.92,.13,.92,'9b713e',.035);bevel(x,py,z,.88,.04,.88,'e8bf72',.008);for(const a of [-1,1])for(const b of [-1,1])ball(x+a*.35,py+.045,z+b*.35,.035,.012,.035,'8e7456',6,3);}}

// Immutable local-space geometry cache. Gate and switch variants depend on current logic state.
const propCache=new Map();
function appendStaticObject(o){
 const key=o.obj+'|'+o.channel+'|'+(o.obj==='gate'?mode+'|'+gateOpen(o):o.obj==='switch'?mode+'|'+channels.has(o.channel||1):'');
 let data=propCache.get(key);
 if(!data){const old=mesh,oldN=meshNormals;try{mesh=[];meshNormals=[];renderObj(o,0,0,0);data={vertices:new Float32Array(mesh),normals:new Float32Array(meshNormals)};propCache.set(key,data);}finally{mesh=old;meshNormals=oldN;}}
 const a=o.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),k=o.scale,y=objectY(o),v=data.vertices,n=data.normals,normal=objectNormal(o);
 for(let i=0;i<v.length;i+=6){const x=v[i]*k,z=v[i+2]*k;const q=O.tilt([x*c+z*s,v[i+1]*k,-x*s+z*c],normal);mesh.push(o.x+q[0],y+q[1],o.z+q[2],v[i+3],v[i+4],v[i+5]);}
 for(let i=0;i<n.length;i+=3){const x=n[i],z=n[i+2];meshNormals.push(...O.tilt([x*c+z*s,n[i+1],-x*s+z*c],normal));}
}
let backgroundGeometry=null;
function appendBackground(){
 if(!backgroundGeometry){const old=mesh,oldN=meshNormals;try{mesh=[];meshNormals=[];for(let i=0;i<14;i++){let a=i*2.113,x=Math.sin(a)*36,z=Math.cos(a)*36;cone(x,-1.67,z,4.2+(i%3),2.9+(i%4),'8fb6b7',7,.9);let top=i%2?'dff7e9':'d2efde';box(x,.9+(i%3)*.18,z,1.8,.16,1.8,top);if(i%3===0)tree(x,.95+(i%3)*.18,z,i%2===0);}for(let i=0;i<12;i++){let a=i*1.91;cloud(Math.sin(a)*22,8+(i%3)*1.2,Math.cos(a)*20,.75+(i%2)*.18);}for(let i=0;i<(engine?0:100);i++){let x=Math.sin(i*37.31)*50,z=Math.cos(i*17.53)*50;box(x,-1.60,z,.7+(i%5)*.45,.007,.04,'8ed9ef');}backgroundGeometry={vertices:mesh,normals:meshNormals};}finally{mesh=old;meshNormals=oldN;}}
 for(const v of backgroundGeometry.vertices)mesh.push(v);for(const n of backgroundGeometry.normals)meshNormals.push(n);
}
function rebuild(objectsOnly=false){if(!objectsOnly){dynamicObjectCache.invalidate();lastStreamView=null;lastBuilderInput=performance.now();}engine?.prepareSlime?.(SW.preload(world.placed));if(engine&&!objectsOnly)engine.setLightingWorld(world,T,O);if(engine){if(streamWorld!==world||streamMode!==mode){streamWorld=world;streamMode=mode;streamSeen=new Map();streamIds=new Set();streamLast=-Infinity;streamVisible=0;}if(!objectsOnly)streamLast=-Infinity;}if(!objectsOnly||!engine)flatGround=null;if(!gl)return;if(engine&&CHUNK_RENDER){rebuildChunked(objectsOnly);return;}mesh=[];meshNormals=[];terrainSurfaces=[];const ground=objectsOnly&&engine?null:T.makeMesh(world,!engine);if(!engine){heightMeshLegacy(ground);box(0,WATER-.059,0,120,.06,120,'5dc2de');}appendBackground();if(!engine)for(let z=-H;z<=H;z++)for(let x=-H;x<=H;x++){let y=T.heightAt(world,x,z);if(y>WATER+.10&&T.dominantMaterial(world,x,z)==='grass'&&!O.nearest(world.placed,x,z,.05)&&Math.abs(Math.sin(x*13.7+z*28.3))>.90){for(let k=0;k<3;k++)cone(x-.28+k*.18,T.heightAt(world,x-.28+k*.18,z+.27),z+.27,.045,.18,k%2?'baf47a':'9fe26e',4);if(Math.abs(Math.cos(x*9+z*5))>.94)shrub(x+.14,y,z-.14);}}staticRanges=[];const imported=[];for(const o of world.placed){if(engine&&STREAMING&&!streamIds.has(o.id))continue;const start=mesh.length/6;
 const useModel=engine?.hasAsset(o.obj)&&o.obj!=='crystal';
 if(useModel){
  imported.push({...o,y:objectY(o),groundNormal:objectNormal(o)});
  if(o.obj==='portal')transformed(o,(x,y,z)=>{const cy=y+.78;for(let i=0;i<24;i++){let a=i*Math.PI/12,b=(i+1)*Math.PI/12;tri([x,cy,z],[x+.28*Math.cos(a),cy+.43*Math.sin(a),z],[x+.28*Math.cos(b),cy+.43*Math.sin(b),z],i%2?'37c7ed':'75d9fa',true);}});
  if(o.obj==='torch')transformed(o,(x,y,z)=>{ball(x,y+.91,z,.105,.15,.105,'f6a342',9,6);ball(x,y+.89,z+.02,.055,.10,.055,'ffe1a0',7,5);});
 }else appendStaticObject(o);
 const count=mesh.length/6-start;
 if(useModel&&CAMERA_OCCLUDERS.has(o.obj)){
  const [w,h,d]=engine.assetExtent(o.obj),a=o.rotation*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),rx=(c*w+s*d)*o.scale/2,rz=(s*w+c*d)*o.scale/2,y=objectY(o);
  staticRanges.push({id:o.id,start,count,lo:[o.x-rx,y,o.z-rz],hi:[o.x+rx,y+h*o.scale,o.z+rz]});continue;
 }if(count&&CAMERA_OCCLUDERS.has(o.obj)&&!(o.obj==='gate'&&gateOpen(o))){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=start*6;i<mesh.length;i+=6)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],mesh[i+k]);hi[k]=Math.max(hi[k],mesh[i+k]);}staticRanges.push({id:o.id,start,count,lo,hi});}}if(mode==='build')flag(world.spawn.x,T.heightAt(world,world.spawn.x,world.spawn.z),world.spawn.z,'67d8ff');const a=new Float32Array(mesh);staticCount=a.length/6;occlusionIds=new Set();staticGroups=V.visibilityGroups(staticCount,staticRanges,occlusionIds);if(engine){engine.setStatic(a,new Float32Array(meshNormals));engine.setAssetStatic(imported,(x,z)=>T.heightAt(world,x,z));engine.setStaticVisibility(staticGroups);if(ground){engine.setTerrain(ground);engine.setPaint(T.paintBuffers(world));engine.setEnvironment(world,T,O);}engine.setBuild(mode==='build');return;}gl.bindBuffer(gl.ARRAY_BUFFER,staticBuf);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);}
// Cache immutable chunk payloads. Changes in one cell or object do not upload other chunks.
let chunkWorld=null,chunkTerrain=new Map(),chunkObjects=new Map(),chunkBackground=null,chunkPaint=null,chunkEnvironmentKey='',chunkEnvDirty=true;
let chunkTerrainUpdates=0,chunkObjectUpdates=0;
const staticDynamicKinds=new Set(['crystal','enemy','platform','npc','chest','loot']);
// Initialize the performance module before creating the cache (startup hotfix).
const PO=window.WFPerformanceOptimization;
const dynamicObjectCache=PO.createObjectCache();let lastStreamView=null,streamPasses=0,idleFrames=0,renderedFrames=0,skippedFrames=0,lastBuilderInput=performance.now(),idleRendering=false,benchmarkUntil=0;
function refreshChunkTerrain(){
 const result=CH.updateTerrainTiles(world.terrain.heights,T.RES,T.STEP,T.MIN,chunkTerrain);chunkTerrain=result.next;
 if(result.changed){engine.setTerrainChunks(result.tiles);chunkTerrainUpdates+=result.changed;chunkEnvDirty=true;}return result.changed;
}
function makeObjectChunk(key,items,signature){
 mesh=[];meshNormals=[];const ranges=[],imported=[];
 for(const o of items){
  const start=mesh.length/6,useModel=engine.hasAsset(o.obj)&&o.obj!=='crystal';
  if(useModel){
   imported.push({...o,y:objectY(o),groundNormal:objectNormal(o)});
   if(o.obj==='portal')transformed(o,(x,y,z)=>{const cy=y+.78;for(let i=0;i<24;i++){let a=i*Math.PI/12,b=(i+1)*Math.PI/12;tri([x,cy,z],[x+.28*Math.cos(a),cy+.43*Math.sin(a),z],[x+.28*Math.cos(b),cy+.43*Math.sin(b),z],i%2?'37c7ed':'75d9fa',true);}});
   if(o.obj==='torch')transformed(o,(x,y,z)=>{ball(x,y+.91,z,.105,.15,.105,'f6a342',9,6);ball(x,y+.89,z+.02,.055,.10,.055,'ffe1a0',7,5);});
  }else appendStaticObject(o);
  const count=mesh.length/6-start;
  if(useModel&&(CAMERA_OCCLUDERS.has(o.obj)||o.obj==='flower'||o.obj==='mushroom')){
   const [w,h,d]=engine.assetExtent(o.obj),a=o.rotation*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),rx=(c*w+s*d)*o.scale/2,rz=(s*w+c*d)*o.scale/2,y=objectY(o);
   ranges.push({id:o.id,kind:o.obj,imported:true,start,count,lo:[o.x-rx,y,o.z-rz],hi:[o.x+rx,y+h*o.scale,o.z+rz]});
  }else if(count&&(CAMERA_OCCLUDERS.has(o.obj)||o.obj==='flower'||o.obj==='mushroom')&&!(o.obj==='gate'&&gateOpen(o))){
   const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=start*6;i<mesh.length;i+=6)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],mesh[i+k]);hi[k]=Math.max(hi[k],mesh[i+k]);}ranges.push({id:o.id,kind:o.obj,imported:false,start,count,lo,hi});
  }
 }
 if(key==='spawn')flag(world.spawn.x,T.heightAt(world,world.spawn.x,world.spawn.z),world.spawn.z,'67d8ff');
 return {key,signature,data:new Float32Array(mesh),normals:new Float32Array(meshNormals),ranges,imported};
}
function rebuildChunked(objectsOnly){
 if(chunkWorld!==world){chunkWorld=world;chunkTerrain=new Map();chunkObjects=new Map();chunkPaint=null;chunkEnvironmentKey='';chunkEnvDirty=true;objectsOnly=false;}
 let dirty=0,contactDirty=chunkEnvDirty;
 if(!objectsOnly){
  dirty=refreshChunkTerrain();contactDirty=contactDirty||dirty>0;
  if(!CH.sameArray(chunkPaint,world.terrain.paint)){chunkPaint=world.terrain.paint.slice();engine.setPaint(T.paintBuffers(world));chunkEnvDirty=true;}
  const environmentKey=JSON.stringify([menuPreferences.environment,menuPreferences.graphics,world.placed.map(o=>[o.id,o.obj,o.x,o.z,o.rotation,o.scale])]);
  if(chunkEnvDirty||chunkEnvironmentKey!==environmentKey){engine.setEnvironment(world,T,O);chunkEnvironmentKey=environmentKey;chunkEnvDirty=false;}else engine.setDressingVisible(menuPreferences.environment!=='off');
 }
 if(!chunkBackground){mesh=[];meshNormals=[];appendBackground();chunkBackground=CH.splitTriangles(mesh,meshNormals);}
 const active=world.placed.filter(o=>!staticDynamicKinds.has(o.obj)&&(!STREAMING||streamIds.has(o.id))),groups=CH.groupByChunk(active),next=new Map();
 if(mode==='build')groups.set('spawn',[]);
 for(const [key,items] of groups){
  const signature=JSON.stringify(key==='spawn'?[world.spawn.x,world.spawn.z,T.heightAt(world,world.spawn.x,world.spawn.z)]:items.map(o=>[o.id,o.obj,o.x,o.z,o.rotation,o.scale,o.channel,objectY(o),objectNormal(o),o.obj==='gate'?[mode,gateOpen(o)]:o.obj==='switch'?channels.has(o.channel||1):null,engine.hasAsset(o.obj)?engine.assetExtent(o.obj):null]));
  const old=chunkObjects.get(key);if(old&&old.signature===signature)next.set(key,old);else{next.set(key,makeObjectChunk(key,items,signature));chunkObjectUpdates++;}
 }
 chunkObjects=next;const all=[...chunkBackground,...next.values()],imported=[...next.values()].flatMap(c=>c.imported);
 staticRanges=[...next.values()].flatMap(c=>c.ranges).filter(r=>CAMERA_OCCLUDERS.has(r.kind));staticCount=all.reduce((n,c)=>n+c.data.length/6,0);
 engine.setStaticChunks(all);engine.setOcclusionTerrain({min:T.MIN,max:T.MAX,step:T.STEP,res:T.RES,heights:world.terrain.heights});engine.setAssetStatic(imported,(x,z)=>T.heightAt(world,x,z),contactDirty);
 // Apply visibility immediately to new chunks without clearing still-valid hidden objects.
 occlusionIds=mode==='play'&&cam?V.occludingRanges(staticRanges,cam.eye,player,world.heroScale):new Set();
 engine.setChunkHidden(occlusionIds);engine.setAssetHidden(occlusionIds);engine.setBuild(mode==='build');
}
function drawBuffer(b,n,start=0){gl.bindBuffer(gl.ARRAY_BUFFER,b);attrs.forEach((v,i)=>{gl.enableVertexAttribArray(v);gl.vertexAttribPointer(v,3,gl.FLOAT,false,24,i*12);});gl.drawArrays(gl.TRIANGLES,start,n);}
const BN=window.WFBuilderNav,BT=window.WFBuildingTools,OM=window.WFObjectManagerMath,TT=window.WFTerrainTools,WC=window.WFWorldCreationMath,DP=window.WFDynamicPropertyMath,SV=window.WFSaveTestMath,CP=window.WFCrossPlatformMath,AS=window.WFAdventureStudioMath,MW=window.WFMultiWorldMath,PC=window.WFPortalMath;
const V=window.WFCamera,VIS=window.WFVisibility,CH=window.WFChunks,CPU=window.WFCPU,AG=window.WFAdaptive,MX=window.WFMobile,PM=window.WFMonitor;
const CPU_OPT=!!CPU&&new URLSearchParams(location.search).get('cpu')!=='off';
let simIndex=null,simWorld=null,simPlaced=null,npcChecks=0,enemyChecks=0,idleEnemySkips=0,talkAt=-Infinity;
function simData(){if(!simIndex||simWorld!==world||simPlaced!==world.placed){simWorld=world;simPlaced=world.placed;simIndex=CPU?.makeSpatialIndex(world.placed,O.dims);}return simIndex;}
function nearObjects(x,z,pad=0){return CPU_OPT&&mode==='play'?simData().near(x,z,pad):world.placed;}
function kindObjects(kind){const authored=CPU_OPT&&mode==='play'?simData().kind(kind):world.placed.filter(o=>o.obj===kind);return mode==='play'&&kind==='enemy'&&spawnedList.length?authored.concat(spawnedList):authored;}
const CHUNK_RENDER=!!CH&&new URLSearchParams(location.search).get('chunks')!=='off';
let editorView=null,followTarget=null,followTime=null,cameraHoldUntil=0,manualZoomUntil=0;
const STREAMING=!!VIS&&new URLSearchParams(location.search).get('stream')!=='off';
const fovOverride=new URLSearchParams(location.search).get('fov');
const fovMode=['wide','balanced','narrow'].includes(fovOverride)?fovOverride:(window.WFAssetProfile?.mobile||coarseDevice?'balanced':'wide');
const distanceOverride=new URLSearchParams(location.search).get('distance');
const distanceMode=['wide','balanced','short'].includes(distanceOverride)?distanceOverride:(window.WFAssetProfile?.low?'short':window.WFAssetProfile?.mobile||coarseDevice?'balanced':'wide');
let streamWorld=null,streamMode=null,streamSeen=new Map(),streamIds=new Set(),streamLast=-Infinity,streamVisible=0;
function viewBounds(o){return VIS.objectSphere(o,objectY(o),O.dims[o.obj],engine?.assetExtent(o.obj));}
function streamFrame(view,now){
 if(!engine)return;
 if(!STREAMING){if(now-streamLast>=350){streamLast=now;streamPasses++;if(mode==='build'&&tool==='enemy')engine.prepareSlime([{obj:'enemy',enemy:enemyTemplate}]);const p=mode==='build'?previewObject():null;engine.prepareAssets(p?[...world.placed,p]:world.placed,()=>{previewSignature='';rebuild(true);});}return;}
 if(!PO.streamDue(now,streamLast,lastStreamView,view,mode,!idleRendering))return;streamLast=now;lastStreamView={eye:view.eye.slice(),F:view.F.slice(),aspect:view.aspect,focal:view.focal,far:view.far};streamPasses++;if(mode==='build'&&tool==='enemy')engine.prepareSlime([{obj:'enemy',enemy:enemyTemplate}]);
 const result=VIS.selectView(world.placed,view,now,streamSeen,viewBounds,{near:mode==='play'?player:null,padding:mode==='build'?1.25:fovMode==='wide'?1.40:1.30,hold:1500});
 const next=new Set(result.items.map(o=>o.id));const changed=next.size!==streamIds.size||[...next].some(id=>!streamIds.has(id));
 streamSeen=result.seen;streamIds=next;streamVisible=result.visible;
 // Retain full world data. Only the render list and GLB residency change.
 const candidates=result.items.filter(o=>o.obj!=='crystal'||mode!=='play'||!taken.has(o.id));
 const p=mode==='build'?previewObject():null;if(p)candidates.push(p);
 engine.prepareAssets(candidates,()=>{previewSignature='';rebuild(true);});
 if(changed)rebuild(true);
}
function movingInView(o,view){if(!engine||!STREAMING||!view)return true;const b=viewBounds(o);return VIS.sphereInView(view,b.center,b.radius+.3,1.07);}

const CAMERA_OCCLUDERS=new Set(['tree','pine','rock','house','fence','portal','barrel','stall','ruin','block','gate','arch','bush','lantern','torch','goal','checkpoint','bridge']);
function resetFollow(){followTarget=followTime=null;cameraHoldUntil=manualZoomUntil=0;}
function manualOrbit(){return mode==='play'&&!flat&&canvasPointers.size>0;}
function cameraPitch(v){return mode==='build'?clamp(v,...BN.LIMITS.pitch):mode==='play'&&!flat?clamp(v,...V.PLAY_TILT):clamp(v,.25,1.35);}
function cameraZoom(v){return mode==='build'?clamp(v,...BN.LIMITS.zoom):mode==='play'&&!flat?clamp(v,...V.PLAY_ZOOM):clamp(v,.35,2.1);}
function camera(now=performance.now(),aspect=canvas.width/Math.max(1,canvas.height)){
 let target,eye,focal;
 if(mode==='build'){
  target=[panX,.2,panZ];const r=32*zoom;
  eye=add(target,[Math.sin(yaw)*Math.cos(pitch)*r,Math.sin(pitch)*r,Math.cos(yaw)*Math.cos(pitch)*r]);focal=1.75;
 }else{
  const dt=followTime===null?Infinity:(now-followTime)/1000;followTime=now;
  const input=moveVector(held,stick);
  const intent=V.cameraIntent({view:{yaw,pitch,zoom},dir:player.dir,dt,now,holdUntil:cameraHoldUntil,moving:Math.hypot(input.x,input.z)>.025,manual:manualOrbit()||now<manualZoomUntil});
  cameraHoldUntil=intent.holdUntil;({yaw,pitch,zoom}=intent.view);
  const pose=V.thirdPersonPose({...player,scale:world.heroScale,yaw,pitch,zoom,aspect,fovMode});
  const smoothed=V.cameraFollow(followTarget,pose.target,dt);
  followTarget=smoothed;
  // Follow smoothly, but never let vertical lag put the focus under terrain.
  target=smoothed.slice();target[1]=Math.max(target[1],T.heightAt(world,target[0],target[2])+.23);
  pose.eye=add(target,sub(pose.eye,pose.target));pose.target=target;
  // No collision-driven dolly/zoom: keep the full orbit radius.
  eye=pose.eye;
  // Only keep the lens above the solid ground when terrain rises behind the player.
  eye[1]=Math.max(eye[1],T.heightAt(world,eye[0],eye[2])+.12);
  focal=pose.focal;
 }
 const F=norm(sub(target,eye)),R=norm(cross(F,[0,1,0])),U=cross(R,F);
 const baseDistance=V.distanceProfile(engine?distanceMode:'wide',mode==='build');if(mode==='build')baseDistance.far=Math.max(baseDistance.far,T.SIZE*4.8);
 const distance=AG?AG.adaptiveDistance(baseDistance,currentTier(),['wide','balanced','short'].includes(distanceOverride),mode==='build'):baseDistance;
 return{eye,F,R,U,aspect,focal,...distance};
}
function updateOcclusion(cam){const next=mode==='play'?V.occludingRanges(staticRanges,cam.eye,player,world.heroScale):new Set();if(next.size===occlusionIds.size&&[...next].every(id=>occlusionIds.has(id)))return;occlusionIds=next;if(engine&&CHUNK_RENDER){engine.setChunkHidden(next);engine.setAssetHidden(next);return;}staticGroups=V.visibilityGroups(staticCount,staticRanges,next);if(engine){engine.setStaticVisibility(staticGroups);engine.setAssetHidden(next);}}
function skinColor(){return ({sand:'f1be93',amber:'c58c5a',umber:'86563c'})[world.skin]||'f1be93';}function hairColor(){return ({brown:'644633',black:'282b35',gold:'e4b85c',pink:'bd498c'})[world.hair]||'644633';}
function scaleHeroMesh(begin,x,y,z,scale){for(let i=begin;i<mesh.length;i+=6){mesh[i]=x+(mesh[i]-x)*scale;mesh[i+1]=y+(mesh[i+1]-y)*scale;mesh[i+2]=z+(mesh[i+2]-z)*scale;}}
const SR=window.WFSlimeRender;let trailRenderCache=SR.createTrailCache(),effectTriangles=0;
const trailVertices=[],trailNormals=[];
const slimeQuality=()=>SR.quality({mode:graphicsMode,scale:renderScale,mobile:coarseDevice,battery:menuPreferences.battery});
window.WFSlimePerformance=()=>({version:'3.2.5.1',trailBuilds:trailRenderCache.builds,trailUploads:trailRenderCache.uploads,trailTriangles:trailRenderCache.data.length/18,effectTriangles,quality:slimeQuality()});
function drawSlimeTrail(){
 if(engine){const batch=SR.trailBatch(trailRenderCache,mode==='play'?slimeTrail.patches:[],elapsed,slimeQuality(),(x,z)=>T.heightAt(world,x,z),ST.radius,world);if(batch.changed)engine.setSlimeTrail(batch.data,[]);return;}
 const oldMesh=mesh,oldNormals=meshNormals;
 if(engine){trailVertices.length=0;trailNormals.length=0;mesh=trailVertices;meshNormals=trailNormals;}
 if(mode==='play')for(const q of slimeTrail.patches){
  const r=ST.radius(q,elapsed);if(r<.025)continue;
  const phase=q.seed*6.28,n=12,center=[q.x,q.y+.075,q.z];
  const point=(i,k,offset=.06)=>{const a=i*2*Math.PI/n+phase,rr=r*k*(1+.10*Math.sin(i*2.7+phase)),x=q.x+Math.cos(a)*rr,z=q.z+Math.sin(a)*rr;return [x,T.heightAt(world,x,z)+offset,z];};
  for(let i=0;i<n;i++){const j=(i+1)%n;tri(center,point(j,.74,.075),point(i,.74,.075),'42ee69',true);quad(point(i,.74,.075),point(i,1),point(j,1),point(j,.74,.075),'137d47',true);}
  const hx=q.x-r*.22,hz=q.z-r*.20;disk(hx,T.heightAt(world,hx,hz)+.084,hz,r*.16,'c3ffbc');
 }
 if(engine){engine.setSlimeTrail(mesh,meshNormals);mesh=oldMesh;meshNormals=oldNormals;}
}
const shotVertices=[],shotNormals=[];
function slimeBall(x,y,z,rx,ry,rz,col,n=8,r=5){if(!engine){ball(x,y,z,rx,ry,rz,col,n,r);return;}const detail=SR.effectDetail(slimeQuality(),Math.hypot(x-player.x,z-player.z)),primary=n>=9;[n,r]=SR.sphereSegments(detail,primary);const key=n+'x'+r;let t=sphereTemplates.get(key);if(!t){t=R.sphereTemplate(n,r);sphereTemplates.set(key,t);}const color=rgb(col),v=t.vertices;for(const j of t.indices){const i=j*3;mesh.push(x+rx*v[i],y+ry*v[i+1],z+rz*v[i+2],color[0],color[1],color[2]);}}
function drawSlimeProjectiles(){
 const oldMesh=mesh,oldNormals=meshNormals;
 if(engine){shotVertices.length=0;shotNormals.length=0;mesh=shotVertices;meshNormals=shotNormals;}
 if(mode==='play'){
  for(const q of combat.projectiles){
   const r=q.r,sp=1+.09*Math.sin(q.age*19);
   // Three overlapping low-detail lobes form a stretched, wet blob with a bright highlight.
   slimeBall(q.x,q.y,q.z,r*1.12*sp,r*.92,r*1.12*sp,'35cf71',9,6);
   slimeBall(q.x-q.vx*.026,q.y-q.vy*.026,q.z-q.vz*.026,r*.72,r*.70,r*.72,'19a75c',7,4);
   slimeBall(q.x+r*.15,q.y+r*.56,q.z-r*.12,r*.34,r*.19,r*.31,'b9ffca',7,4);
   const tail=Math.min(.078,q.age*.55);if(tail>.016&&SR.effectDetail(slimeQuality(),Math.hypot(q.x-player.x,q.z-player.z))>0)slimeBall(q.x-q.vx*tail,q.y-q.vy*tail,q.z-q.vz*tail,r*.33,r*.29,r*.33,'64ef94',6,3);
  }
  for(const p of slimeFX.impacts){
   const r=SP.splatRadius(p,elapsed);
   if(r>.018){const n=10,c=[p.x,T.heightAt(world,p.x,p.z)+.079,p.z],pt=i=>{const a=i*2*Math.PI/n,rr=r*(1+.19*Math.sin(i*2.7+p.born));const x=p.x+Math.cos(a)*rr,z=p.z+Math.sin(a)*rr;return [x,T.heightAt(world,x,z)+.072,z];};for(let i=0;i<n;i++)tri(c,pt((i+1)%n),pt(i),'39df75',true);}
   for(const d of p.particles){const q=SP.particlePose(p,d,elapsed,(x,z)=>T.heightAt(world,x,z));if(q)slimeBall(q.x,q.y,q.z,q.r,q.r*1.18,q.r,'7df7a0',6,3);}
  }
 }
 if(mode==='play')drawSlimeDeaths();
 if(engine){effectTriangles=mesh.length/18;engine.setSlimeProjectiles(mesh,[]);mesh=oldMesh;meshNormals=oldNormals;}
}
function drawSlimeDeaths(){
 for(const b of slimeDeaths.bursts){
  if(elapsed-b.born<SD.SQUASH){if(!engine?.hasSlime?.()){const p=SD.squash(elapsed,b.born),r=b.scale*.31;slimeBall(b.x,b.y+r*p.y,b.z,r*p.x,r*p.y,r*p.z,'35cf71',9,5);}continue;}
  const r=SD.poolRadius(b,elapsed);
  if(r>.018){const n=12,c=[b.x,T.heightAt(world,b.x,b.z)+.09,b.z],pt=i=>{const a=i*2*Math.PI/n,rr=r*(1+.18*Math.sin(i*2.7+b.born));const x=b.x+Math.cos(a)*rr,z=b.z+Math.sin(a)*rr;return [x,T.heightAt(world,x,z)+.085,z];};for(let i=0;i<n;i++)tri(c,pt((i+1)%n),pt(i),'29bb63',true);}
  for(const p of b.parts){const q=SD.fragment(b,p,elapsed,(x,z)=>T.heightAt(world,x,z),T.inBounds);if(!q)continue;slimeBall(q.x,q.y,q.z,q.rx,q.ry,q.r,'35cf71',7,4);if(q.r>.035)slimeBall(q.x+q.r*.12,q.y+q.ry*.58,q.z-q.r*.17,q.r*.32,q.ry*.22,q.r*.29,'b9ffca',6,3);}
 }
}
const dynamicVertices=[],dynamicNormals=[];let dynamicDrawn=0,dynamicSkipped=0;
function dynamic(now){dynamicDetail=true;dynamicVertices.length=0;dynamicNormals.length=0;mesh=dynamicVertices;meshNormals=dynamicNormals;dynamicDrawn=0;dynamicSkipped=0;const importedCrystals=[],importedSlimes=[],crystalPreview=mode==='build'&&engine?previewObject():null;for(const o of (mode==='play'&&(spawnedList.length||lootDrops.length)?dynamicObjectCache.get(world.placed,staticDynamicKinds).concat(spawnedList,lootDrops):dynamicObjectCache.get(world.placed,staticDynamicKinds))){const e=mode==='play'?(o.obj==='enemy'?combat.enemies.get(o.id):o.obj==='npc'?npcStates.get(o.id):null):null;if(e&&e.hp<=0||o.obj==='enemy'&&!enemyActive(o)||!R.dynamicVisible(o.obj,mode==='play',taken.has(o.id),opened.has(o.id))){dynamicSkipped++;continue;}const pos=e?{...o,x:e.x,z:e.z,rotation:e.dir*180/Math.PI}:o;if(!movingInView(pos,cam)){dynamicSkipped++;continue;}dynamicDrawn++;if(o.obj==='crystal'){
 if(engine?.hasAsset('crystal')&&!(crystalPreview?.obj==='crystal'&&crystalPreview.id===o.id))importedCrystals.push({...pos,y:objectY(pos)+(.26+Math.sin(now*.003+o.x+o.z)*.08)*pos.scale});
 continue;
 }else if(o.obj==='enemy'&&E.config(o.enemy).type==='slime'&&engine?.hasSlime?.()){
  if(!(crystalPreview?.obj==='enemy'&&crystalPreview.id===o.id)){const windup=e?.state==='windup'?Math.max(0,1-(e.until-elapsed)/(E.TYPES.slime.windup/(e.config.attackSpeed||1))):0;const hit=e?Math.max(0,Math.min(1,(e.flashUntil-elapsed)/.20)):0,recover=e?.state==='recover'?Math.max(0,Math.min(1,1-(e.until-elapsed)/(E.TYPES.slime.recovery/(e.config.attackSpeed||1)))):0;importedSlimes.push({...pos,y:objectY(pos),state:e?.state||'idle',windup,hit,recover,motion:e?.slimeMotion,animationTime:mode==='play'?elapsed*1000:now});transformed(pos,(x,y,z)=>drawMoving(pos,x,y,z,now,false,true));}
 }else transformed(pos,(x,y,z)=>drawMoving(pos,x,y,z,now));}
 if(mode==='play'&&engine?.hasSlime?.())for(const b of slimeDeaths.bursts){if(elapsed-b.born>=SD.SQUASH)continue;const o=spawned.get(b.id)||world.placed.find(p=>p.id===b.id),e=combat.enemies.get(b.id);if(!o||!e)continue;importedSlimes.push({...o,x:b.x,y:b.y,z:b.z,rotation:e.dir*180/Math.PI,state:'dead',deathPose:SD.squash(elapsed,b.born),animationTime:elapsed*1000});}
 if(engine){if(crystalPreview?.obj==='crystal'&&engine.hasAsset('crystal')){const p=crystalPreview;importedCrystals.push({...p,id:p.id||'@crystal-preview',y:objectY(p)+(.26+Math.sin(now*.003+p.x+p.z)*.08)*p.scale});}engine.setAssetCrystals(importedCrystals);if(crystalPreview?.obj==='enemy'&&E.config(crystalPreview.enemy).type==='slime'&&engine.hasSlime()){const p=crystalPreview;importedSlimes.push({...p,id:p.id||'@slime-preview',y:objectY(p),state:'idle',windup:0,animationTime:now});}engine.setSlimes(importedSlimes);}
if(engine){engine.setHover(!worldShapeActive&&mode==='build'&&editorInput==='edit'&&hover&&isTerrainTool()?{...hover,radius:brushRadius(),sample:(x,z)=>Math.max(WATER,T.heightAt(world,x,z))}:null);}else if(mode==='build'&&hover){let {x,z}=hover,y=Math.max(WATER,T.heightAt(world,x,z))+.06;for(let [dx,dz] of [[0,-.46],[0,.46]])box(x+dx,y,z+dz,.88,.018,.025,'eafbd1');for(let dx of [-.46,.46])box(x+dx,y,z,.025,.018,.88,'eafbd1');}
drawSlimeTrail();drawSlimeProjectiles();if(mode==='play'){drawBossRings();drawSwing();}
if(engine){const spawn=world.spawn;engine.setHero(mode==='play'?{...player,groundY:terrainFloor(player.x,player.z),world,mode,now,weapon,attackProgress:C.progress(combat,elapsed),attackIndex:combat.swing?.animationIndex||0,airAttack:!!combat.swing?.air,landDuration:280}:{x:spawn.x,z:spawn.z,y:T.heightAt(world,spawn.x,spawn.z),groundY:T.heightAt(world,spawn.x,spawn.z),dir:Math.PI,walk:false,speed:0,vy:0,grounded:true,world,mode,now,weapon:'fists',buildUntil});}else if(mode==='play'){const {x,z,y}=player,begin=mesh.length;let c=world.outfit==='green'?'44cb7e':world.outfit==='red'?'f06c61':world.outfit==='purple'?'a885ee':'45a6ff';let g=player.walk?Math.sin(now*.016)*.12:0;let sx=Math.sin(player.dir),sz=Math.cos(player.dir),rx=Math.cos(player.dir),rz=-Math.sin(player.dir);const part=(dx,dz)=>[x+rx*dx+sx*dz,z+rz*dx+sz*dz];for(let side of [-1,1]){let [a,b]=part(.12*side,g*side);box(a,y+.02,b,.19,.34,.20,side<0?'2e4068':'314872');[a,b]=part(.27*side,-g*side);box(a,y+.36,b,.13,.42,.13,skinColor());}ball(x,y+.56,z,.27,.33,.20,c,10,5);ball(x,y+.93,z,.27,.28,.25,skinColor());ball(x,y+1.09,z,.28,.12,.25,hairColor());let [a,b]=part(0,.20);if(world.hat==='cap')box(a,y+1.02,b,.35,.06,.16,'f3b44d');if(world.hat==='crown'){cone(x,y+1.15,z,.24,.18,'ffd466',7,.24);for(let i=0;i<5;i++)cone(x+Math.cos(i*1.257)*.18,y+1.29,z+Math.sin(i*1.257)*.18,.06,.12,'fff1b2',5);}for(let side of [-1,1]){[a,b]=part(.085*side,.22);ball(a,y+.95,b,.026,.034,.026,'23364a',6,4);}for(let side of [-1,1]){[a,b]=part(.29*side,.01);ball(a,y+.58,b,.07,.07,.07,'f4fbff',6,4);}scaleHeroMesh(begin,x,y,z,world.heroScale);}
if(mode==='play')for(const q of remotePlayers){if(!Number.isFinite(q.x)||!Number.isFinite(q.y)||!Number.isFinite(q.z))continue;if(engine&&STREAMING&&cam&&!VIS.sphereInView(cam,[q.x,q.y+.7*world.heroScale,q.z],world.heroScale+.3,1.07))continue;const begin=mesh.length;disk(q.x,q.y+.01,q.z,.24,'5b8c6a');ball(q.x,q.y+.57,q.z,.25,.36,.21,'e49ff4',8,5);ball(q.x,q.y+.96,q.z,.23,.24,.22,'f1be93',8,5);box(q.x,q.y+1.26,q.z,.22,.08,.08,'ffd66a');scaleHeroMesh(begin,q.x,q.y,q.z,world.heroScale);}dynamicDetail=false;if(engine){engine.setDynamic(mesh,meshNormals);drawPreview(now);return;}const buf=new Float32Array(mesh);gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuf);gl.bufferData(gl.ARRAY_BUFFER,buf,gl.DYNAMIC_DRAW);drawBuffer(dynamicBuf,buf.length/6);}
function terrainFloor(x,z,ceiling=(player?.y??Infinity)+.26){
 if(!T.inBounds(x,z))return -4;
 const y=T.heightAt(world,x,z);let floor=y<WATER-.035?-3:y;
 for(const o of nearObjects(x,z)){if(!['bridge','block','platform','log'].includes(o.obj)||!O.contains(o,x,z))continue;
 const base=objectY(o),top=base+o.scale*(o.obj==='bridge'?.22:o.obj==='block'?.89:o.obj==='log'?.72:platformLift(o)+.04);
 if(o.obj==='platform'&&O.altitude(o)>0&&top>ceiling)continue;floor=Math.max(floor,top);
 }return floor;
}
// Touch joystick uses continuous screen-relative axes and one captured pointer.
const joystick=$('joystick'),stickKnob=$('stickKnob');
let stick={x:0,z:0,pointer:null},stickRect=null,buildUntil=0;const pressedMovement=new Map();
function stickVector(dx,dz,radius,dead=.13){
  const n=Math.hypot(dx,dz);if(!n||radius<=0)return {x:0,z:0};
  const v=Math.min(1,n/radius);
  if(v<=dead)return {x:0,z:0};
  const strength=(v-dead)/(1-dead);
  return {x:dx/n*strength,z:dz/n*strength};
}
function moveVector(keys,analog){
  let x=(keys.right?1:0)-(keys.left?1:0)+analog.x,z=(keys.down?1:0)-(keys.up?1:0)+analog.z;
  const n=Math.max(1,Math.hypot(x,z));return {x:x/n,z:z/n};
}
function resetStick(){
  const id=stick.pointer;stick={x:0,z:0,pointer:null};stickRect=null;
  stickKnob.style.transform='translate(-50%,-50%)';joystick.classList.remove('engaged');
  if(id!==null)try{if(joystick.hasPointerCapture(id))joystick.releasePointerCapture(id);}catch{}
}
function clearInput(){resetMovementAudio();pressedMovement.clear();held={};resetStick();if(player){player.walk=false;player.speed=0;}}
function updateStick(e){
  const r=stickRect||(stickRect=joystick.getBoundingClientRect());const {dx,dz,radius}=MX.touchPoint(r,e.clientX,e.clientY);
  const v=stickVector(dx,dz,radius,menuPreferences.deadZone/100);stick.x=v.x;stick.z=v.z;
  const n=Math.hypot(dx,dz),scale=n>radius?radius/n:1;
  stickKnob.style.transform='translate(calc(-50% + '+dx*scale+'px),calc(-50% + '+dz*scale+'px))';
}
joystick.addEventListener('pointerdown',e=>{
  if(mode!=='play'||won||noticePause||dialogSession||questOpen||inventoryOpen||!$('hubPanel').hidden||stick.pointer!==null)return;
  e.preventDefault();e.stopPropagation();stick.pointer=e.pointerId;stickRect=joystick.getBoundingClientRect();joystick.classList.add('engaged');
  try{joystick.setPointerCapture(e.pointerId);}catch{}updateStick(e);
});
joystick.addEventListener('pointermove',e=>{if(stick.pointer===e.pointerId){e.preventDefault();const events=e.getCoalescedEvents?.();updateStick(events?.length?events[events.length-1]:e);}});
for(const type of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(type,e=>{if(stick.pointer===e.pointerId)resetStick();});
window.addEventListener('pointerup',e=>{if(stick.pointer===e.pointerId)resetStick();});
window.addEventListener('pointercancel',e=>{if(stick.pointer===e.pointerId)resetStick();});
function enemyBlocked(x,z,pad,y){
 return nearObjects(x,z,pad).some(o=>(['house','rock','block','tree','pine','ruin','stall','barrel','fence','portal','log'].includes(o.obj)||o.obj==='bush'&&window.WF3BushActive===true||o.obj==='gate'&&!gateOpen(o))&&O.contains(o,x,z,pad)&&objectY(o)+O.dims[o.obj][2]*o.scale>y+.12);
}
function enemyWalkable(o,ox,oz,x,z){
 if(!T.inBounds(x,z))return false;
 const y=T.heightAt(world,x,z),old=T.heightAt(world,ox,oz),pad=.18*o.scale;
 if(y<=WATER+.025||Math.abs(y-old)>.20||enemyBlocked(x,z,pad,y))return false;
 for(const [id,e] of combat.enemies)if(id!==o.id&&e.hp>0&&!logic.inactive.has(id)&&Math.hypot(e.x-x,e.z-z)<pad+.13&&Math.hypot(e.x-x,e.z-z)<Math.hypot(e.x-ox,e.z-oz))return false;return true;
}
function enemyVisible(o,e,p){
 const y=T.heightAt(world,e.x,e.z),dy=p.y-y,d=Math.hypot(p.x-e.x,p.z-e.z);
 if(y<=WATER+.025||Math.abs(dy)>.6*o.scale+.22)return false;
 for(let t=.10;t<d-.08;t+=.12){const x=e.x+(p.x-e.x)*t/d,z=e.z+(p.z-e.z)*t/d;
 if(T.heightAt(world,x,z)>y+.42*o.scale||enemyBlocked(x,z,0,y+.10))return false;}
 return true;
}
function launchSlime(o,e,damage){
 const pose=window.WFSlimeMotion.motionPose(e.slimeMotion,elapsed*1000,0,'windup',1,0,0,false);
 const q=SP.launch(combat.projectiles,{x:e.x,z:e.z,y:objectY(o,e.x,e.z),dir:e.dir,mouthY:.205*.82*pose.y+pose.lift,mouthZ:.345*.82*pose.z+.035},player,o.scale,world.heroScale,damage);
 if(q){slimeFX.launched++;playSlimeSound('shoot',e.x,e.z,o.scale,o.id);}
}
function tickSlimeShots(dt){const before=slimeFX.serial;const damage=SP.tick(combat.projectiles,slimeFX,dt,elapsed,player,world.heroScale,{inBounds:T.inBounds,height:(x,z)=>T.heightAt(world,x,z),blocked:enemyBlocked});const count=slimeFX.serial-before;if(count>0)for(const p of slimeFX.impacts.slice(-count))playSlimeSound('impact',p.x,p.z,Math.max(.5,p.r/.12),'impact-'+p.x.toFixed(2)+'-'+p.z.toFixed(2));return damage;}
function tickSpawners(){
 if(!spawnerStates.size)return;
 let removed=false;for(const o of spawnedList){const e=combat.enemies.get(o.id);if(e?.hp>0)continue;if(!spawnedDeadAt.has(o.id))spawnedDeadAt.set(o.id,elapsed);if(elapsed-spawnedDeadAt.get(o.id)>2){spawned.delete(o.id);spawnedDeadAt.delete(o.id);combat.enemies.delete(o.id);ST.forget(slimeTrail,o.id);removed=true;}}
 if(removed)spawnedList=[...spawned.values()];
 const result=SW.tick(spawnerStates,elapsed,player,{
  active:()=>spawnedList.reduce((n,o)=>n+Number(combat.enemies.get(o.id)?.hp>0),0),
  alive:id=>combat.enemies.get(id)?.hp>0,inactive:id=>logic.inactive.has(id),
  id:()=>{let id;do{id='@wf-spawn-'+(++spawnSerial);}while(combat.enemies.has(id)||world.placed.some(o=>o.id===id));return id;},
  safe:(x,z,o)=>T.inBounds(x,z)&&T.heightAt(world,x,z)>WATER+.06&&Math.hypot(player.x-x,player.z-z)>.75*o.scale&&Math.hypot(world.spawn.x-x,world.spawn.z-z)>.45&&!enemyBlocked(x,z,.25*o.scale,T.heightAt(world,x,z))&&[...combat.enemies.values()].every(e=>e.hp<=0||Math.hypot(e.x-x,e.z-z)>.55*o.scale),
  spawn:o=>{spawned.set(o.id,o);combat.enemies.set(o.id,E.createEnemy(o));}
 });
 if(result.born.length){spawnedList=[...spawned.values()];syncEnemyCount();}
 if(result.cleared.length){status('Fjendebølger besejret!');syncEnemyCount();}
}
function syncBossHUD(){
 const el=$('wfBossHUD');let selected=null,dist=Infinity;
 if(mode==='play'&&player&&!won&&!levelLoading&&$('hubPanel').hidden)for(const [id,s] of bossStates){const e=combat.enemies.get(id);if(!e||e.hp<=0||logic.inactive.has(id))continue;const d=Math.hypot(player.x-e.x,player.z-e.z);if(d<=Math.max(7,e.config.detect+1)&&d<dist){dist=d;selected={id,s,e};}}
 el.hidden=!selected;if(!selected){bossHUDKey='';return;}
 const {id,s,e}=selected,hp=Math.max(0,e.hp),pct=Math.round(hp/e.max*100),special=s.cast?'⚠ CHOKBØLGE – undvig!':s.flash?'Chokbølge!':'',key=[id,hp,s.phase,special].join('|');if(key===bossHUDKey)return;bossHUDKey=key;
 $('wfBossTitle').textContent=s.c.name;$('wfBossPhase').textContent='Fase '+s.phase+'/'+s.c.phases;$('wfBossHealth').setAttribute('aria-valuenow',String(pct));$('wfBossFill').style.width=pct+'%';$('wfBossHP').textContent=Number(hp.toFixed(2))+' / '+e.max+' HP';$('wfBossAttack').textContent=special;
}
function bossRings(){const rings=[];if(mode!=='play')return rings;for(const [id,s] of bossStates){const e=combat.enemies.get(id);if(!e||e.hp<=0||logic.inactive.has(id))continue;const r=s.cast||s.flash;if(r)rings.push({...r,warning:!!s.cast});}return rings;}
function drawBossRings(){
 for(const r of bossRings()){const color=r.warning?'ffc16c':'ff7356',width=r.warning?.055:.15;
  for(let i=0;i<32;i++){const a=i*Math.PI/16,b=a+Math.PI/16,pt=(angle,radius)=>{const x=r.x+Math.cos(angle)*radius,z=r.z+Math.sin(angle)*radius;return [x,Math.max(WATER+.03,T.heightAt(world,x,z)+.035),z];};quad(pt(a,r.radius),pt(a,r.radius-width),pt(b,r.radius-width),pt(b,r.radius),color,true);}
 }
}
window.WFBossStatus=()=>({version:'3.4.11',bosses:[...bossStates].map(([id,s])=>({id,name:s.c.name,phase:s.phase,hp:combat.enemies.get(id)?.hp,casting:!!s.cast,rewarded:s.rewarded}))});
function syncEnemyCount(){
 const total=world.placed.filter(o=>o.obj==='enemy').length+world.placed.filter(o=>o.obj==='spawner').reduce((n,o)=>n+SW.capacity(o),0);
 $('combatCount').textContent=combat.defeated+' / '+total+' fjender';
}
window.WFSpawnerStatus=()=>({version:'3.4.10',active:spawnedList.filter(o=>combat.enemies.get(o.id)?.hp>0).length,spawners:[...spawnerStates.values()].map(s=>({id:s.object.id,wave:s.wave,waves:s.c.waves,spawned:s.serial,cleared:s.cleared}))});
function tickEnemies(dt){
 tickSpawners();
 ST.prune(slimeTrail,elapsed);SD.prune(slimeDeaths,elapsed);let damage=tickSlimeShots(dt);
 for(const o of kindObjects('enemy')){
  const e=combat.enemies.get(o.id);if(!e)continue;
  const slime=e.config?.type==='slime',M=window.WFSlimeMotion;
  if(!enemyActive(o)||e.hp<=0){if(slime){e.slimeMotion=undefined;ST.forget(slimeTrail,o.id);}continue;}
  if(slime&&!e.slimeMotion)e.slimeMotion=M.createMotion();
  const boss=bossStates.get(o.id);if(boss){const result=BOSS.advance(boss,e,player,elapsed,{height:(x,z)=>T.heightAt(world,x,z),visible:(c,p)=>enemyVisible(o,c,p)});if(result.changed)status(boss.c.name+' · Fase '+boss.phase);damage=Math.max(damage,result.damage);if(result.hold){e.slimeMotion&&M.advanceMotion(e.slimeMotion,0,dt,o.scale,e.state);continue;}}
  if(CPU_OPT&&CPU.idleGuard(o,e,player,E.attackRange(o,e))){idleEnemySkips++;if(slime)M.advanceMotion(e.slimeMotion,0,dt,o.scale,e.state);continue;}
  const ox=e.x,oz=e.z,knocked=!!e.knockback,priorState=e.state,priorPhase=e.slimeMotion?.phase||0;enemyChecks++;
  E.updateEnemy(o,e,player,dt,elapsed,enemyWalkable,enemyVisible,n=>{if(slime)launchSlime(o,e,n);else damage=Math.max(damage,n);});
  if(slime){const moved=Math.hypot(e.x-ox,e.z-oz);M.advanceMotion(e.slimeMotion,moved,dt,o.scale,e.state);if(priorState!=='windup'&&e.state==='windup')playSlimeSound('charge',e.x,e.z,o.scale,o.id);if(!knocked&&window.WFSlimeAudio.hopCrossed(priorPhase,e.slimeMotion.phase,moved>.00015&&e.slimeMotion.stopped===0))playSlimeSound('hop',e.x,e.z,o.scale,o.id);if(!knocked)ST.deposit(slimeTrail,o.id,ox,oz,e.x,e.z,o.scale,elapsed,(x,z)=>T.heightAt(world,x,z),(x,z)=>T.inBounds(x,z)&&T.heightAt(world,x,z)>WATER+.025);else ST.forget(slimeTrail,o.id);}
 }
 if(damage&&player.immune<=0){playSfx('damage');const guard=I.absorb(bag,damage);damage=guard.damage;health-=damage;player.immune=1.1;if(health<=0){health=10;if(!studioRun){resetCombat();checkpoint={...world.spawn};taken.clear();channels.clear();opened.clear();unlocked=false;elapsed=0;}resetPlayer();clearInput();rebuild(true);}sync();status(guard.blocked?'Skjold absorberede 1 skade'+(damage?' · −'+damage+' liv':''):'Fjenden ramte dig! −'+damage+' liv');return true;}
 return false;
}
// Local conversation state is separate from editable world data and combat.
function tickLootDrops(){
 if(!lootDrops.length)return;const found=[];lootDrops=lootDrops.filter(o=>{if(Math.hypot(o.x-player.x,o.z-player.z)>.50*world.heroScale+.30||Math.abs(player.y-objectY(o))>.75)return true;found.push(LT.LABELS[o.rarity]+': '+grantLoot(o.loot));return false;});if(found.length){status(found.join(' · '));sync();}
}
window.WFLootStatus=()=>({version:'3.4.12',drops:lootDrops.map(o=>({id:o.id,rarity:o.rarity,x:o.x,z:o.z})),weaponRules:JSON.parse(JSON.stringify(activeWeaponRules))});
function grantLoot(reward){const raw=I.loot(reward),q=WR.allowed(activeWeaponRules,raw.weapon)?raw:{...raw,weapon:'none'},added=I.grant(bag,q),before=health;health=Math.min(10,health+q.heal);if(q.weapon!=='none'&&added[q.weapon]&&weapon==='fists'&&C.progress(combat,elapsed)<0)weapon=q.weapon;return I.summary({...added,heal:health-before})+(q.weapon!=='none'&&!permanentRunWeapons.includes(q.weapon)?' · Kun i denne bane':'');}
function syncInventoryHUD(){
 $('inventoryButton').hidden=mode!=='play';$('inventoryButton').textContent='🎒 '+bag.gold+' guld';
 $('potionButton').hidden=mode!=='play';$('potionButton').textContent='🧪 '+bag.potion;$('potionButton').disabled=!bag.potion||health>=10||won||noticePause||!!dialogSession||questOpen||inventoryOpen;
 if(inventoryOpen)renderInventory();
}
function renderInventory(){
 $('inventoryHealth').textContent='Liv: '+health+'/10 · '+bag.gold+' guld';
 const list=$('inventoryList');list.replaceChildren();
 for(const [key,item] of Object.entries(I.ITEMS)){
  if(!WR.allowed(activeWeaponRules,key))continue;const row=document.createElement('article');row.className='inventory-entry';const title=document.createElement('strong');title.textContent=item.icon+' '+item.name;
  const desc=document.createElement('p');desc.textContent=key==='shield'?'Absorberer 1 skade pr. ladning · '+bag[key]:(['fists','sword','hammer'].includes(key)?(!bag[key]?'Ikke fundet':(weapon===key?'Udstyret':'Tilgængeligt')+' · '+(permanentRunWeapons.includes(key)?'Permanent':'Kun i denne bane')):'Antal: '+bag[key]);row.append(title,desc);
  if(['potion','fists','sword','hammer'].includes(key)){
   const btn=document.createElement('button');btn.textContent=key==='potion'?'Drik (+1 liv)':weapon===key?'Udstyret':'Udstyr';btn.disabled=key==='potion'?(!bag.potion||health>=10):(!I.equip(bag,key)||weapon===key||C.progress(combat,elapsed)>=0);
   btn.onclick=()=>{if(!inventoryOpen)return;if(key==='potion')drinkPotion(true);else if(I.equip(bag,key)&&C.progress(combat,elapsed)<0){weapon=key;sync();status(I.ITEMS[key].name+' udstyret');}};row.append(btn);
  }list.append(row);
 }
}
function drinkPotion(fromBag=false){
 if(mode!=='play'||won||noticePause||dialogSession||questOpen||(!fromBag&&inventoryOpen)||!$('hubPanel').hidden)return;
 const result=I.usePotion(bag,health,10);if(!result.used){status(health>=10?'Du har allerede fuldt liv.':'Du har ingen helbredelsesdrikke.');return;}
 health=result.health;sync();status('Helbredelsesdrik brugt · +1 liv');
}
function toggleInventory(){if(inventoryOpen){closeInventory();syncQuestHUD();syncInventoryHUD();return;}if(mode!=='play'||won||noticePause||dialogSession||questOpen||inventoryOpen||!$('hubPanel').hidden)return;inventoryOpen=true;resetCanvasInput();clearInput();$('talkButton').hidden=true;$('inventoryOverlay').hidden=false;syncQuestHUD();syncInventoryHUD();$('inventoryClose').focus();}
function closeInventory(){const wasOpen=inventoryOpen;inventoryOpen=false;$('inventoryOverlay').hidden=true;clearInput();if(wasOpen){syncQuestHUD();syncInventoryHUD();}if(mode==='play'&&$('hubPanel').hidden)canvas.focus({preventScroll:true});}
$('inventoryButton').onclick=toggleInventory;$('inventoryClose').onclick=()=>{closeInventory();syncQuestHUD();syncInventoryHUD();};$('potionButton').onclick=()=>drinkPotion();
function updateQuests(){
 const changed=Q.update(quests,{taken:taken.size,defeated:combat.defeated,visited:visitedAreas,switches:switchVisits,talked:dialogVisits,chests:world.placed.reduce((n,o)=>n+Number(o.obj==='chest'&&opened.has(o.id)),0)});
 if(changed)syncQuestHUD();
}
function questTarget(q){const kind=Q.TARGET_KINDS[q.type];if(!kind)return Q.TYPES[q.type];const o=world.placed.find(o=>o.id===q.target&&o.obj===kind);return o?Q.TYPES[q.type]+(kind==='npc'?' · '+D.config(o.npc).name:' ('+o.x.toFixed(1)+', '+o.z.toFixed(1)+')'):Q.TYPES[q.type]+' · Mål mangler';}
function questSteps(s){const block=document.createElement('div');block.className='wf-quest-steps';Q.objectives(s.quest).forEach((o,i)=>{const p=document.createElement('p'),n=s.steps?.[i]||0,max=Q.objectiveRequired(o);p.textContent=(n>=max?'✓ ':'• ')+questTarget(o)+' · '+n+'/'+max;block.append(p);});return block;}
function questNext(s){const goals=Q.objectives(s.quest),i=goals.findIndex((o,j)=>(s.steps?.[j]||0)<Q.objectiveRequired(o));return i<0?'Tal med '+s.giver:questTarget(goals[i])+' '+(s.steps?.[i]||0)+'/'+Q.objectiveRequired(goals[i]);}
function stateLabel(s){return {locked:'Låst',available:'Tilgængelig',active:'I gang',ready:'Klar til aflevering',complete:'Afsluttet'}[s.state];}
function questPrerequisites(s){
 const block=document.createElement('div');block.className='wf-chain-requirements';
 for(const id of s.quest.requires||[]){const dep=quests.get(id),p=document.createElement('p');p.textContent=(dep?.state==='complete'?'✓ ':'🔒 ')+(dep?dep.quest.title+' · '+dep.giver:'Forudsætningsmission mangler');block.append(p);}if(studioRun){const current=AS.current(studioRun).id;for(const l of AP.external(studioRun,current,s.id)){const entry=studioRun.levels.find(x=>x.id===l.from),npc=entry?.world.placed.find(o=>o.id===l.quest),p=document.createElement('p');p.textContent=(AP.completed(studioRun,l.from,l.quest,current,quests)?'✓ ':'🔒 ')+(entry?.world.name||'Verden')+' · '+(npc?.npc?.quest?.title||'Mission');block.append(p);}}return block;
}
function syncQuestHUD(){
 $('questButton').hidden=mode!=='play';
 const active=[...quests.values()].filter(s=>s.state==='active'||s.state==='ready'),selected=active.find(s=>s.quest.kind==='main')||active[0];
 $('questButton').textContent='📜 Missioner'+(active.length?' ('+active.length+')':'');
 $('questTracker').hidden=mode!=='play'||!selected||questOpen||inventoryOpen||!!dialogSession||won||noticePause;
 if(selected)$('questTracker').textContent=selected.quest.title+' · '+questNext(selected);
 if(questOpen)renderQuestLog();
}
function renderQuestLog(){
 const list=$('questList');list.replaceChildren();const summary=$('wfAdventureProgressSummary');summary.hidden=!studioRun;if(studioRun){const id=AS.current(studioRun).id,n=Object.entries(studioRun.progress||{}).filter(([k])=>k!==id).reduce((sum,[,s])=>sum+(s.completedQuests?.length||0),0);summary.textContent=studioRun.adventure.title+' · '+studioRun.visited.size+'/'+studioRun.levels.length+' verdener besøgt · '+n+' missioner afsluttet i andre verdener';}const all=[...quests.values()];$('wfQuestChainSummary').textContent=all.filter(s=>s.state==='complete').length+' / '+all.length+' afsluttet · '+all.filter(s=>s.state==='locked').length+' låst';
 const filter=$('wfQuestFilter').value,ordered=[...quests.values()].filter(s=>filter==='all'||(filter==='active'?['active','ready'].includes(s.state):s.state===filter)).sort((a,b)=>(a.quest.kind==='main'?0:1)-(b.quest.kind==='main'?0:1));
 if(!ordered.length){const p=document.createElement('p');p.textContent=quests.size?'Ingen missioner i denne kategori.':'Ingen NPC-missioner i denne verden. Du kan stadig gennemføre banens almindelige mål.';list.append(p);}
 for(const s of ordered){
  const q=s.quest,row=document.createElement('article');row.className='quest-entry';
  const title=document.createElement('strong');title.textContent=(q.kind==='main'?'★ Hovedmission: ':'Sidemission: ')+q.title;
  const meta=document.createElement('p');meta.textContent=stateLabel(s)+' · '+s.giver+' · '+q.xp+' XP';
  const detail=document.createElement('p');detail.textContent=(s.state==='locked'?'Aflever forudsætningsmissionerne først.':s.state==='available'?'Tal med '+s.giver+' for at modtage missionen.':q.description)+' Belønning: '+I.summary(q.loot);
  const progress=document.createElement('p');progress.textContent='Samlet fremdrift · '+s.progress+'/'+Q.required(q);
  const bar=document.createElement('progress');bar.max=Q.required(q);bar.value=s.progress;bar.setAttribute('aria-label','Missionsfremskridt');
  row.append(title,meta,detail);if(s.quest.requires.length||studioRun&&AP.external(studioRun,AS.current(studioRun).id,s.id).length)row.append(questPrerequisites(s));row.append(questSteps(s),progress,bar);const issue=Q.issue(q,world.placed);if(issue){const warn=document.createElement('p');warn.textContent=issue;row.append(warn);}list.append(row);
 }
}
function toggleQuestLog(){
 if(questOpen){closeQuestLog();return;}
 if(mode!=='play'||!$('hubPanel').hidden||dialogSession||inventoryOpen||noticePause||won)return;
 questOpen=true;resetCanvasInput();clearInput();$('talkButton').hidden=true;$('questOverlay').hidden=false;syncQuestHUD();syncInventoryHUD();$('questClose').focus();
}
function closeQuestLog(){const wasOpen=questOpen;questOpen=false;$('questOverlay').hidden=true;clearInput();if(wasOpen){syncQuestHUD();syncInventoryHUD();}if(mode==='play'&&$('hubPanel').hidden)canvas.focus({preventScroll:true});}
$('wfQuestFilter').onchange=renderQuestLog;$('questButton').onclick=toggleQuestLog;$('questClose').onclick=()=>{closeQuestLog();syncQuestHUD();};
function renderQuestDialogue(options){
 const state=quests.get(dialogSession.id);if(!state)return;
 const q=state.quest,box=document.createElement('div');box.className='quest-dialog';box.dataset.questState=state.state;
 const title=document.createElement('strong');title.textContent=(q.kind==='main'?'★ Hovedmission: ':'Sidemission: ')+q.title;
 const desc=document.createElement('p');desc.textContent=q.description;
 const progress=document.createElement('p');progress.textContent='Samlet '+state.progress+'/'+Q.required(q)+' · '+q.xp+' XP · '+I.summary(q.loot);
 const badge=document.createElement('span');badge.className='wf-quest-state';badge.textContent=({locked:'Låst mission',available:'Ny mission',active:'I gang',ready:'Klar til aflevering',complete:'Gennemført'})[state.state]||stateLabel(state);box.append(badge,title,desc);if(q.requires.length||studioRun&&AP.external(studioRun,AS.current(studioRun).id,state.id).length)box.append(questPrerequisites(state));box.append(questSteps(state),progress);
 const issue=Q.issue(q,world.placed);
 if(issue){const p=document.createElement('p');p.textContent=issue;box.append(p);}
 if(state.state==='available'||state.state==='ready'){
  const btn=document.createElement('button');btn.type='button';btn.dataset.dialogAction='quest';btn.textContent=state.state==='available'?'Modtag mission':'Aflever mission';
  btn.disabled=!!issue;
  btn.onclick=()=>{
   if(!dialogSession||dialogSession.id!==state.id)return;
   if(state.state==='available'){if(Q.accept(state,world.placed)){updateQuests();status('Mission modtaget: '+q.title);}}
   else if(Q.turnIn(state)){
    const newlyAvailable=studioRun?AP.unlock(studioRun,AS.current(studioRun).id,quests):Q.unlock(quests);
    const key=Q.rewardKey(R.runIdentity(playWorldId,currentId,world.name),state.id);
    const result=testSession?{profile,xp:0,claimed:false,levelUp:false}:M.completeQuest(profile,key,q.xp);profile=result.profile;const reward=result.xp;const unlocked=testSession?{changed:false,newly:[]}:refreshAchievements();if(!testSession&&(result.claimed||unlocked.changed))void saveProfile();
    const found=grantLoot(q.loot);status('Mission afsluttet: '+q.title+(testSession?' · Test (ingen permanent XP)':result.claimed?' · +'+reward+' XP':' · XP tidligere modtaget')+' · '+found+(result.levelUp?' · Niveau '+result.level+'!':'')+achievementMessage(unlocked.newly)+(newlyAvailable.length?' · Nye missioner: '+newlyAvailable.map(s=>s.quest.title).join(', '):''));
   }
   sync();renderDialogue();
  };box.append(btn);
 }else{const p=document.createElement('p');p.textContent=stateLabel(state);box.append(p);}
 options.append(box);
}
function npcTalkBlocked(x,z,y){return nearObjects(x,z).some(o=>(['house','rock','block','tree','pine','ruin','stall','barrel','fence','portal','log'].includes(o.obj)||o.obj==='gate'&&!gateOpen(o))&&O.contains(o,x,z)&&objectY(o)+O.dims[o.obj][2]*o.scale>y);}
function refreshTalk(){
 const next=mode==='play'&&!levelLoading&&!won&&!dialogSession&&!questOpen&&!inventoryOpen&&!noticePause&&$('hubPanel').hidden?window.WFNpcTalk.nearest(kindObjects('npc'),npcStates,player,(x,z)=>T.heightAt(world,x,z),npcTalkBlocked,{heroScale:world.heroScale,previousId:nearNPC?.id,npcHeight:(o,e)=>objectY(o,e.x,e.z)}):null;
 if(next?.id!==nearNPC?.id||$('talkButton').hidden===!!next){nearNPC=next;$('talkButton').hidden=!next;$('talkButton').textContent=next?'Tal med '+D.config(next.npc).name+(coarseDevice?'':' (E)'):'Tal';if(next){const q=quests.get(next.id);$('talkButton').dataset.quest=q?.state==='ready'?'ready':q?.state==='available'?'available':'';}else delete $('talkButton').dataset.quest;}
}
function tickNPCs(dt){
 for(const o of kindObjects('npc')){const e=npcStates.get(o.id);if(!e)continue;if(CPU_OPT&&o.npc?.behavior!=='patrol'){e.walking=false;continue;}npcChecks++;D.updateNPC(o,e,dt,enemyWalkable);}
 if(!CPU_OPT||elapsed-talkAt>=.10){talkAt=elapsed;refreshTalk();refreshPortal();}
}
function talk(){
 if(levelLoading||mode!=='play'||won||noticePause||dialogSession||questOpen||inventoryOpen||!$('hubPanel').hidden)return;
 refreshTalk();if(!nearNPC){status('Gå tættere på en NPC for at tale.');return;}
 const target=nearNPC;dialogSession=D.begin(target);dialogVisits.add(target.id);updateQuests();const npcState=npcStates.get(target.id);if(npcState){const dx=player.x-npcState.x,dz=player.z-npcState.z;if(Math.hypot(dx,dz)>.01)npcState.dir=Math.atan2(dx,dz);npcState.walking=false;}resetCanvasInput();clearInput();$('talkButton').hidden=true;$('dialogOverlay').hidden=false;syncQuestHUD();syncInventoryHUD();renderDialogue();$('dialogClose').focus({preventScroll:true}); 
}
function renderDialogue(){
 if(!dialogSession)return;const cfg=dialogSession.data,look=D.LOOKS[cfg.look],v=D.view(dialogSession);
 $('dialogName').textContent=cfg.name;$('dialogRole').textContent=look.name;$('dialogText').textContent=v.text;
 for(const [id,col] of [['portraitCoat',look.coat],['portraitHair',look.hair],['portraitSkin',look.skin],['portraitTrim',look.trim]])$(id).setAttribute('fill','#'+col);
 const options=$('dialogChoices');options.replaceChildren();if(dialogSession.node==='greeting')renderQuestDialogue(options);$('dialogOverlay').querySelector('.dialog-card').scrollTop=0;
 for(const item of v.options){const btn=document.createElement('button');btn.type='button';btn.dataset.dialogAction=item.id;btn.textContent=item.text;if((item.id==='a'||item.id==='b')&&dialogAnswers.get(dialogSession.id)?.has(item.id)){btn.dataset.answered='true';btn.setAttribute('aria-label',item.text+' · Tidligere valgt');}btn.onclick=()=>{if(!dialogSession)return;const id=dialogSession.id,next=D.choose(dialogSession,item.id);if(item.id==='a'||item.id==='b'){const answers=dialogAnswers.get(id)||new Set();answers.add(item.id);dialogAnswers.set(id,answers);}if(!next){closeDialogue();return;}dialogSession=next;renderDialogue();options.querySelector('button:not(:disabled)')?.focus({preventScroll:true});};options.append(btn);}
}
function closeDialogue(){const wasOpen=!!dialogSession;dialogSession=null;nearNPC=null;$('dialogOverlay').hidden=true;$('talkButton').hidden=true;clearInput();if(wasOpen){syncQuestHUD();syncInventoryHUD();}if(mode==='play'&&$('hubPanel').hidden)canvas.focus({preventScroll:true});}
$('dialogClose').onclick=closeDialogue;$('talkButton').onclick=e=>{e.preventDefault();e.stopPropagation();talk();};$('talkButton').addEventListener('pointerdown',e=>e.stopPropagation());
function captureAdventureWorld(){
 if(!studioRun||mode!=='play')return;AP.capture(studioRun,AS.current(studioRun).id,{taken,channels,opened,visitedAreas,switchVisits,dialogVisits,dialogAnswers,quests,combat:{...combat,swing:null,projectiles:[]},npcStates,logic,spawnerStates,bossStates,spawned,spawnedDeadAt,spawnSerial,lootDrops,lootDropSerial,elapsed,checkpoint,dayMinute,unlocked},{bag,weapon,health});
}
function restoreAdventureWorld(){
 if(!studioRun||mode!=='play')return;const id=AS.current(studioRun).id,s=AP.state(studioRun,id);
 if(studioRun.carry){const load=AP.inventory(studioRun.carry,{bag,weapon,permanent:permanentRunWeapons},k=>WR.allowed(activeWeaponRules,k));bag=load.bag;weapon=load.weapon;permanentRunWeapons=load.permanent;health=Math.max(1,Math.min(10,Number(studioRun.carry.health)||10));}
 if(s){taken=s.taken;channels=s.channels;opened=s.opened;visitedAreas=s.visitedAreas;switchVisits=s.switchVisits;dialogVisits=s.dialogVisits;dialogAnswers=s.dialogAnswers;quests=s.quests;combat=s.combat;combat.swing=null;combat.projectiles=[];combat.nextAttack=0;combat.nextAirAttack=0;npcStates=s.npcStates;logic=s.logic;spawnerStates=s.spawnerStates;bossStates=s.bossStates;spawned=s.spawned;spawnedList=[...spawned.values()];spawnedDeadAt=s.spawnedDeadAt;spawnSerial=s.spawnSerial;lootDrops=s.lootDrops;lootDropSerial=s.lootDropSerial;elapsed=s.elapsed;unlocked=!!s.unlocked;if(Number.isFinite(s.dayMinute))dayMinute=s.dayMinute;for(const e of combat.enemies.values()){e.knockback=null;e.slimeMotion=undefined;if(e.hp>0){e.state='patrol';e.until=0;}}for(const st of bossStates.values()){st.cast=null;st.flash=null;}if(!portalArrival&&s.checkpoint&&T.inBounds(s.checkpoint.x,s.checkpoint.z))checkpoint={...s.checkpoint};}
 AP.unlock(studioRun,id,quests);updateQuests();
}
function resetCombat(){lootDrops=[];lootDropSerial=0;spawned=new Map();spawnedList=[];spawnedDeadAt=new Map();spawnSerial=0;spawnerStates=SW.create(world.placed);trailRenderCache=SR.createTrailCache();slimeTrail=ST.create();slimeFX=SP.create();slimeDeaths=SD.create();simIndex=null;talkAt=-Infinity;combat=C.createCombat(world.placed);bossStates=new Map(world.placed.filter(o=>o.obj==='enemy'&&o.boss?.enabled).map(o=>[o.id,BOSS.create(o,combat.enemies.get(o.id))]));bossHUDKey='';$('wfBossHUD').hidden=true;applyWeaponRules();const loadout=WR.start(activeWeaponRules,P.startInventory(profile,campaigns,world.levelWeaponsOnly));weapon=loadout.weapon;bag=loadout.bag;permanentRunWeapons=loadout.permanent;npcStates=new Map(world.placed.filter(o=>o.obj==='npc').map(o=>[o.id,D.createNPC(o)]));dialogVisits=new Set();dialogAnswers=new Map();nearNPC=null;quests=Q.createQuests(world.placed);visitedAreas=new Set();switchVisits=new Set();logic=L.createRuntime(world.logic,world.placed);for(const s of spawnerStates.values())if(s.c.trigger==='logic')logic.inactive.add(s.object.id);for(const o of world.placed)if(o.obj==='platform'){const p=logic.platforms.get(o.id);if(p)p.speed=DP.normalize(o.obj,o.properties).speed;}logicUntil=0;$('logicToast').hidden=true;}
function attackTargets(){return world.placed.filter(o=>o.obj!=='enemy'||enemyActive(o)).concat(spawnedList);}
function attackBlocked(a,b,o){
 const dist=Math.hypot(b.x-a.x,b.z-a.z),air=!!combat.swing?.air;
 const endY=objectY({...o,x:b.x,z:b.z})+.45*o.scale;
 for(let t=.12;t<dist-.10;t+=.10){
  const q=t/dist,x=a.x+(b.x-a.x)*q,z=a.z+(b.z-a.z)*q;
  const rayY=air?a.y+.45*world.heroScale+(endY-a.y-.45*world.heroScale)*q:a.y+.15;
  if(T.heightAt(world,x,z)>(air?rayY:a.y+.5*world.heroScale)||nearObjects(x,z).some(o=>(['house','rock','block','tree','pine','ruin','stall','barrel','fence','portal','log'].includes(o.obj)||o.obj==='gate'&&!gateOpen(o))&&O.contains(o,x,z)&&objectY(o)+O.dims[o.obj][2]*o.scale>rayY))return true;
 }
 return false;
}
function attackResult(result){
 const lootMessages=[];for(const id of result.hitIds||[]){const e=combat.enemies.get(id),o=spawned.get(id)||world.placed.find(p=>p.id===id);if(!o||!e||e.hp>0||e.lootRolled)continue;e.lootRolled=true;const rolled=LT.roll(o.lootTable,Math.random,k=>WR.allowed(activeWeaponRules,k));if(!rolled)continue;const idDrop='@wf-drop-'+(++lootDropSerial);if(lootDrops.length<64&&T.inBounds(e.x,e.z)&&T.heightAt(world,e.x,e.z)>WATER+.03){lootDrops.push(LT.drop(idDrop,e,rolled));lootMessages.push(LT.LABELS[rolled.rarity]+' loot tabt');}else lootMessages.push(grantLoot(rolled.reward));}
 const bossRewards=[];for(const id of result.hitIds||[]){const e=combat.enemies.get(id),s=bossStates.get(id);if(!s||!e)continue;const reward=BOSS.claim(s,e);if(reward){s.cast=null;bossRewards.push(s.c.name+' besejret · '+grantLoot(reward));}}
 if(result.hits)for(const id of result.hitIds||[]){const e=combat.enemies.get(id),o=spawned.get(id)||world.placed.find(p=>p.id===id);if(!o||e?.config?.type!=='slime')continue;if(e.hp<=0&&!e.deathFX){SD.spawn(slimeDeaths,o,e,elapsed,objectY(o,e.x,e.z));ST.forget(slimeTrail,o.id);playSlimeSound('death',e.x,e.z,o.scale,id);}else if(e.hp>0)playSlimeSound('hurt',e.x,e.z,o.scale,id);}
 updateQuests();sync();
 status(bossRewards.length||lootMessages.length?[...bossRewards,...lootMessages].join(' · '):result.kills?'Fjende besejret!':result.hits?(result.air?'Luftangreb – træffer!':'Træffer!'):(result.air?'Luftangreb – forbi':'Angreb'));
}
function attack(){
 if(progressionBusy||levelLoading||mode!=='play'||won||noticePause||dialogSession||questOpen||inventoryOpen||!$('hubPanel').hidden)return;
 if(!I.equip(bag,weapon)){weapon='fists';sync();}
 const result=C.swing(combat,player,attackTargets(),elapsed,weapon,world.heroScale,o=>objectY(o),attackBlocked);
 if(!result.started)return;
 playSfx('attack');
 if(result.pending){status('Luftangreb');return;}
 attackResult(result);
}
let shakeAnimation=null;
function hammerImpact(){playSurface('hammer',surfaceAt(player));window.WFSurfaceAudio.hammerHaptic(navigator,menuPreferences.haptics,!document.hidden);if(app.classList.contains('wf-reduced-motion'))return;shakeAnimation?.cancel();shakeAnimation=canvas.animate?.([{transform:'translate(0,0)'},{transform:'translate(-6px,4px)'},{transform:'translate(5px,-3px)'},{transform:'translate(-3px,2px)'},{transform:'translate(2px,-1px)'},{transform:'translate(0,0)'}],{duration:280,easing:'linear'});}
function tickAirAttack(){if(!combat.swing?.air||combat.swing.resolved||!player.grounded)return;const result=C.tickAttack(combat,player,attackTargets(),elapsed,world.heroScale,o=>objectY(o),attackBlocked);if(result){if(result.weapon==='hammer')hammerImpact();attackResult(result);}}

function swapWeapon(){if(levelLoading||mode!=='play'||won||noticePause||dialogSession||questOpen||inventoryOpen||!$('hubPanel').hidden||C.progress(combat,elapsed)>=0)return;const next=P.nextWeapon(bag,weapon);if(next===weapon){status('Find et tilladt våben i eventyret.');return;}weapon=next;sync();status(C.WEAPONS[weapon].name+' valgt');}
function drawSwing(){const p=C.progress(combat,elapsed);if(p<0)return;const a=combat.swing,r=a.reach;if(a.weapon==='fists')return;if(a.air&&a.weapon==='hammer'){if(!a.resolved)return;const t=Math.max(0,Math.min(1,(elapsed-a.landedAt)/.34)),radius=r*(.16+.84*t),width=.10*(1-t)+.014;for(let i=0;i<32;i++){const u=i*Math.PI/16,v=(i+1)*Math.PI/16,pt=(q,k)=>[a.impactX+Math.cos(q)*k,a.impactY+.025,a.impactZ+Math.sin(q)*k];quad(pt(u,Math.max(0,radius-width)),pt(v,Math.max(0,radius-width)),pt(v,radius),pt(u,radius),'ffd18a');}return;}if(a.air){const fade=Math.max(0,1-Math.abs(p-.42)*3.2);if(fade<=0)return;const color='ffdc87',scale=world.heroScale;for(let i=0;i<14;i++){const angle=-.95+i*1.90/14,next=angle+1.90/14;const point=(v,k)=>[player.x+Math.sin(a.dir)*r*Math.cos(v)*k+Math.cos(a.dir)*Math.sin(v)*.24*scale,player.y+(.6-.85*Math.sin(v+p*2))*scale*k,player.z+Math.cos(a.dir)*r*Math.cos(v)*k-Math.sin(a.dir)*Math.sin(v)*.24*scale];quad(point(angle,.80),point(angle,1),point(next,1),point(next,.80),color);}return;}const center=a.dir+(p-.5)*a.arc*1.4,y=player.y+.45*world.heroScale;for(let i=0;i<9;i++){const t=center-.42+i*.105,u=t+.105,point=(v,k)=>[player.x+Math.sin(v)*r*k,y,player.z+Math.cos(v)*r*k];quad(point(t,.82),point(t,1),point(u,1),point(u,.82),a.weapon==='hammer'?'ffc376':'e5f8ff');}}
function resetPlayer(){resetMovementAudio();resetFollow();shakeAnimation?.cancel();combat.swing=null;let {x,z}=checkpoint;if(terrainFloor(x,z,T.heightAt(world,x,z)+.26)<WATER-.035){checkpoint={...world.spawn};({x,z}=checkpoint);}player={x,z,y:terrainFloor(x,z,T.heightAt(world,x,z)+.26),vy:0,dir:Math.PI,walk:false,speed:0,gaitDistance:0,airAttackUsed:false,grounded:true,landUntil:0,immune:1.1};}
function canMove(x,z){if(!T.inBounds(x,z))return false;
 for(const o of nearObjects(x,z,S.tuning(world.heroScale).radius)){if(!(['tree','pine','rock','house','fence','portal','barrel','stall','ruin','log'].includes(o.obj)||o.obj==='bush'&&window.WF3BushActive===true||o.obj==='gate'&&!gateOpen(o)))continue;
 if(O.contains(o,x,z,S.tuning(world.heroScale).radius)&&player.y+.005<objectY(o)+O.dims[o.obj][2]*o.scale)return false;}
 return terrainFloor(x,z)<=player.y+.26;
}
function hurt(s,forceRespawn=false){const decision=R.damageDecision(health,player.immune,forceRespawn);if(!decision.respawn)return;playSfx('damage');health=decision.health;if(decision.resetRun&&!studioRun){resetCombat();checkpoint={...world.spawn};taken.clear();channels.clear();opened.clear();unlocked=false;elapsed=0;rebuild(true);}resetPlayer();clearInput();sync();status(s);}
function jump(){if(!levelLoading&&mode==='play'&&!won&&!noticePause&&!dialogSession&&!questOpen&&!inventoryOpen&&$('hubPanel').hidden&&player.grounded&&Math.abs(player.y-terrainFloor(player.x,player.z))<.10){player.vy=S.tuning(world.heroScale).jump;player.grounded=false;player.airAttackUsed=false;player.landUntil=0;playSurface('jump',surfaceAt(player));playHaptic('jump');}}
function logicFacts(){
 const all=[...quests.values()],accepted=all.filter(q=>['active','ready','complete'].includes(q.state)),ready=all.filter(q=>q.state==='ready'||q.state==='complete'),a=new Set(),b=new Set();
 for(const [id,answers] of dialogAnswers){if(answers.has('a'))a.add(id);if(answers.has('b'))b.add(id);}
 return {crystals:taken.size,gold:bag.gold,defeated:combat.defeated,health,channels,activeQuests:new Set(all.filter(q=>q.state==='active'||q.state==='ready').map(q=>q.id)),events:{talk:dialogVisits,choiceA:a,choiceB:b,questAccept:new Set(accepted.map(q=>q.id)),questReady:new Set(ready.map(q=>q.id)),switch:switchVisits,checkpoint:visitedAreas,loot:opened,quest:new Set(all.filter(q=>q.state==='complete').map(q=>q.id)),enemy:new Set([...combat.enemies].filter(([,e])=>e.hp<=0).map(([id])=>id).concat([...spawnerStates.values()].filter(s=>s.cleared).map(s=>s.object.id)))}};
}
function tickLogic(dt){
 // Carry a grounded player standing on a moving platform by its vertical delta.
 const riding=player.grounded?nearObjects(player.x,player.z).find(o=>o.obj==='platform'&&O.contains(o,player.x,player.z)&&Math.abs(player.y-(objectY(o)+o.scale*(platformLift(o)+.04)))<.055):null;
 const before=riding?platformLift(riding):0;
 let refresh=false,update=false;
 if(logic.rows.length)L.tick(logic,elapsed,logicFacts(),r=>{
  const ok=L.apply(logic,r,channels,(id,ch)=>{const safe=o=>!o||!O.contains(o,player.x,player.z,S.tuning(world.heroScale).radius)||player.y>objectY(o)+O.dims[o.obj][2]*o.scale;if(id===null)return world.placed.filter(o=>o.obj==='gate'&&(o.channel||1)===ch&&!logic.gates.has(o.id)&&gateOpen(o)).every(safe);return safe(CPU_OPT?simData().byId.get(id):world.placed.find(p=>p.id===id));});
  if(!ok)return false;
  if(['openGate','closeGate','channel','channelOff'].includes(r.action))refresh=true;
  if(r.action==='message'){$('logicToast').textContent=r.message;$('logicToast').hidden=false;logicUntil=elapsed+4.5;}
  update=true;return true;
 });
 DP.advance(logic.platforms,dt);
 if(riding)player.y+=(platformLift(riding)-before)*riding.scale;
 if(logicUntil&&elapsed>=logicUntil){$('logicToast').hidden=true;logicUntil=0;}
 if(refresh)rebuild(true);if(update)sync();
}
function physics(dt){if(progressionBusy||!$('wfWorldSetup').hidden||levelLoading||mode!=='play'||won||noticePause||dialogSession||questOpen||inventoryOpen||!$('hubPanel').hidden)return;elapsed+=dt;tickLogic(dt);if(world.mission==='time'&&elapsed>=60&&!(studioRun&&studioRun.completed.some(c=>c.index===studioRun.index))){won=true;clearInput();$('talkButton').hidden=true;syncStats();syncQuestHUD();syncInventoryHUD();showCompletion(false);return;}player.immune=Math.max(0,player.immune-dt);const tune=S.tuning(world.heroScale),input=moveVector(held,stick),dx=input.x,dz=input.z;const move=V.movementWorld(dx,dz,yaw),slow=ST.speedFactor(slimeTrail,player,elapsed,world.heroScale),vx=move.x*tune.speed*dt*slow,vz=move.z*tune.speed*dt*slow;const ox=player.x,oz=player.z;if(canMove(player.x+vx,player.z))player.x+=vx;if(canMove(player.x,player.z+vz))player.z+=vz;const travelled=Math.hypot(player.x-ox,player.z-oz);if(player.grounded)player.gaitDistance+=travelled;player.speed=Math.min(1,travelled/Math.max(.00001,tune.speed*dt));player.walk=player.speed>.025;if(Math.hypot(dx,dz)>.025){const target=Math.atan2(vx,vz);const diff=Math.atan2(Math.sin(target-player.dir),Math.cos(target-player.dir));player.dir+=diff*Math.min(1,dt*15);}const prevY=player.y;player.vy-=13*dt;player.y+=player.vy*dt;let f=terrainFloor(player.x,player.z,Math.max(prevY,player.y)+.08);const wasGrounded=player.grounded,impactSpeed=player.vy;player.grounded=false;if(player.y<=f||(wasGrounded&&player.vy<=0&&player.y-f<.15)){player.y=f;if(!wasGrounded&&player.vy<-2)player.landUntil=performance.now()+280;player.vy=0;player.grounded=true;player.airAttackUsed=false;}if(player.y<WATER-.26){hurt('Du faldt i vandet – tilbage til checkpoint.',true);return;}if(!wasGrounded&&player.grounded){if(impactSpeed<-1.2)playSurface('land',surfaceAt(player),Math.min(1.25,Math.max(.55,-impactSpeed/5)));resetGaitAudio();}else if(wasGrounded&&player.grounded){const step=window.WFSurfaceAudio.stepGait(gaitAudio,{distance:travelled,speed:player.speed,grounded:true,dt,scale:world.heroScale});if(step)playSurface(step,surfaceAt(player));}else resetGaitAudio();tickAirAttack();tickNPCs(dt);if(tickEnemies(dt))return;tickLootDrops();for(const t of nearObjects(player.x,player.z,tune.interactionPad)){
 if(t.obj==='enemy')continue;
 const {x,z,id:k}=t,base=objectY(t),s=t.scale;
 const near=O.contains(t,player.x,player.z,tune.interactionPad);
 if(!near||player.y>base+Math.max(.7,O.dims[t.obj][2]*s))continue;
 if(O.altitude(t)>0&&['crystal','loot'].includes(t.obj)&&player.y+.85*world.heroScale<base+.12*s)continue;
 if(t.obj==='crystal'&&!taken.has(k)){taken.add(k);playSfx('crystal');updateQuests();sync();status('Krystal fundet!');}
 if(t.obj==='checkpoint'&&!visitedAreas.has(k)){visitedAreas.add(k);updateQuests();}
 if(t.obj==='checkpoint'&&(checkpoint.x!==x||checkpoint.z!==z)&&terrainFloor(x,z)>WATER){checkpoint={x,z};status('Checkpoint aktiveret.');}
 if(t.obj==='switch'&&!switchVisits.has(k)){switchVisits.add(k);updateQuests();}
 if(t.obj==='switch'&&!channels.has(t.channel||1)){channels.add(t.channel||1);rebuild(true);sync();status('Kanal '+(t.channel||1)+' aktiveret.');}
 if(t.obj==='spring'&&Math.abs(player.y-base)<.25*s&&player.vy<=0){player.vy=tune.spring*DP.normalize(t.obj,t.properties).power;player.grounded=false;playSurface('spring',surfaceAt(player));resetGaitAudio();status('Superhop!');}
 if(['chest','loot'].includes(t.obj)&&!opened.has(k)){opened.add(k);if(t.obj==='chest')updateQuests();const found=grantLoot(t.loot),bonus=LT.roll(t.lootTable,Math.random,k=>WR.allowed(activeWeaponRules,k));status((t.obj==='chest'?'Skat fundet: ':'Genstand fundet: ')+found+(bonus?' · '+LT.LABELS[bonus.rarity]+': '+grantLoot(bonus.reward):''));sync();}
 if(t.obj==='spikes'&&(logic.traps.get(t.id)??DP.normalize(t.obj,t.properties).enabled)&&player.y<base+.30*s&&player.immune<=0){hurt('Du ramte en fælde!');return;}
 if(t.obj==='goal'){
 if(Q.mainComplete(quests)&&(world.mission==='finish'||world.mission==='time'||(world.mission==='collect'&&taken.size===world.placed.filter(v=>v.obj==='crystal').length)||(world.mission==='switches'&&world.placed.filter(v=>v.obj==='switch').every(v=>channels.has(v.channel||1))))){won=true;clearInput();$('talkButton').hidden=true;syncStats();syncQuestHUD();syncInventoryHUD();const result=award();playSfx('win');showCompletion(true,result);status('Bane gennemført!');return;}else status(!Q.mainComplete(quests)?'Aflever dine hovedmissioner hos NPC’erne først.':'Fuldfør missionen først.');
 }
}}
function flatView(){return {cx:canvas.width/2,cy:canvas.height/2,s:Math.min(canvas.width,canvas.height)/(mode==='build'?32:12)/zoom,x:mode==='build'?panX:player.x,z:mode==='build'?panZ:player.z};}
function drawFlat(now){let g=flat,v=flatView(),w=canvas.width,h=canvas.height;g.setTransform(1,0,0,1,0,0);let bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#83cbd5');bg.addColorStop(1,'#3b809b');g.fillStyle=bg;g.fillRect(0,0,w,h);g.translate(v.cx,v.cy);g.scale(v.s,v.s);g.rotate(yaw);g.translate(-v.x,-v.z);if(!flatGround){flatGround=document.createElement('canvas');flatGround.width=flatGround.height=T.RES;const ctx=flatGround.getContext('2d'),img=ctx.createImageData(T.RES,T.RES);for(let j=0;j<T.RES;j++)for(let i=0;i<T.RES;i++){const x=T.MIN+i*T.STEP,z=T.MIN+j*T.STEP,y=T.heightAt(world,x,z),c=y<WATER?[.23,.66,.82]:T.colorAt(world,x,z);const k=(j*T.RES+i)*4;for(let a=0;a<3;a++)img.data[k+a]=Math.round(c[a]*255);img.data[k+3]=255;}ctx.putImageData(img,0,0);}g.imageSmoothingEnabled=true;g.drawImage(flatGround,T.MIN,T.MIN,T.SIZE,T.SIZE);if(mode==='play')for(const q of slimeTrail.patches){const r=ST.radius(q,elapsed);if(r<.025)continue;g.fillStyle='rgba(48,235,91,.94)';g.beginPath();g.ellipse(q.x,q.z,r,r*.86,q.seed,0,Math.PI*2);g.fill();}for(const t of world.placed){g.save();g.translate(t.x,t.z);g.rotate(-t.rotation*Math.PI/180);g.scale(t.scale,t.scale);if(t.obj==='bridge'){g.fillStyle='#aa7548';g.fillRect(-.43,-.49,.86,.98);g.fillStyle='#e3b078';for(let i=0;i<5;i++)g.fillRect(-.37,-.45+i*.19,.74,.15);}if(t.obj==='block'){g.fillStyle='#687c86';g.fillRect(-.46,-.41,.92,.92);}if(t.obj==='gate'&&!gateOpen(t)){g.fillStyle='#'+channelColor(t.channel);g.fillRect(-.47,-.10,.94,.20);}g.restore();}
const icons={spawner:'🌀',log:'🪵',loot:'🪙',npc:'💬',bush:'🌿',mushroom:'🍄',barrel:'🛢',lantern:'🏮',stall:'⛺',ruin:'🏛',portal:'🌀',fence:'🪚',tree:'🌳',pine:'🌲',rock:'🪨',house:'🏠',crystal:'💎',goal:'🚩',checkpoint:'🏳️',spikes:'⚠️',enemy:'👾',switch:'🔘',platform:'🟨',flower:'🌸',torch:'🔥',arch:'⛩️',chest:'🎁',spring:'⬆️'};
function icon(text,x,z,scale=.65){g.save();g.translate(x,z);g.rotate(-yaw);g.font=scale+'px system-ui, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,0,0);g.restore();}
for(const t of (mode==='play'?world.placed.concat(spawnedList,lootDrops):world.placed)){if(!icons[t.obj]||t.obj==='loot'&&mode==='play'&&opened.has(t.id)||t.obj==='crystal'&&taken.has(t.id)||t.obj==='enemy'&&mode==='play'&&(!enemyActive(t)||combat.enemies.get(t.id)?.hp<=0))continue;let pos=mode==='play'?(t.obj==='enemy'?combat.enemies.get(t.id)||t:t.obj==='npc'?npcStates.get(t.id)||t:t):t,xx=pos.x;if(t.obj==='switch'){g.fillStyle=channels.has(t.channel||1)?'#77efaf':'#'+channelColor(t.channel);g.beginPath();g.arc(t.x,t.z,.3*t.scale,0,Math.PI*2);g.fill();}else icon(t.obj==='enemy'?({slime:'🟢',hunter:'🐺',guardian:'🗿'})[E.config(t.enemy).type]:t.obj==='chest'&&mode==='play'&&opened.has(t.id)?'📦':t.obj==='loot'?(t.loot.weapon!=='none'?I.ITEMS[t.loot.weapon].icon:t.loot.potion?'🧪':t.loot.shield?'🛡':'🪙'):icons[t.obj],xx,pos.z,(t.obj==='tree'||t.obj==='pine'?.85:.65)*t.scale);if(t.obj==='enemy'&&mode==='play'){const hp=combat.enemies.get(t.id);if(hp){if(hp.state==='windup'){g.strokeStyle='#ffb04e';g.lineWidth=.055;g.beginPath();g.arc(xx,pos.z,E.attackRange(t,hp),0,Math.PI*2);g.stroke();}g.fillStyle='#42324d';g.fillRect(xx-.30*t.scale,pos.z-.48*t.scale,.60*t.scale,.08*t.scale);g.fillStyle='#8cef8c';g.fillRect(xx-.30*t.scale,pos.z-.48*t.scale,.60*t.scale*hp.hp/hp.max,.08*t.scale);}}}

if(mode==='build'){const p=previewObject();if(p){g.save();g.globalAlpha=.5;icon(icons[p.obj]||'◇',p.x,p.z,.9*p.scale);g.restore();g.strokeStyle=objectError(p)?'#ef6464':'#c5ffb4';g.lineWidth=.07;g.beginPath();g.arc(p.x,p.z,.55*p.scale,0,Math.PI*2);g.stroke();}icon('👤',world.spawn.x,world.spawn.z,.65*world.heroScale);if(hover&&editorInput==='edit'){g.strokeStyle='#fff';g.lineWidth=.07;g.beginPath();g.arc(hover.x,hover.z,isTerrainTool()?brushRadius():.45,0,Math.PI*2);g.stroke()}}else{for(const q of combat.projectiles){g.fillStyle='#35cf71';g.beginPath();g.arc(q.x,q.z,q.r*1.15,0,Math.PI*2);g.fill();g.fillStyle='#b9ffca';g.beginPath();g.arc(q.x,q.z,q.r*.35,0,Math.PI*2);g.fill();}for(const p of slimeFX.impacts){const r=SP.splatRadius(p,elapsed);if(r>.018){g.fillStyle='#39df75';g.beginPath();g.arc(p.x,p.z,r,0,Math.PI*2);g.fill();}for(const d of p.particles){const q=SP.particlePose(p,d,elapsed,(x,z)=>T.heightAt(world,x,z));if(q){g.fillStyle='#7df7a0';g.beginPath();g.arc(q.x,q.z,q.r,0,Math.PI*2);g.fill();}}}for(const b of slimeDeaths.bursts){const r=SD.poolRadius(b,elapsed);if(r>.018){g.fillStyle='#29bb63';g.beginPath();g.arc(b.x,b.z,r,0,Math.PI*2);g.fill();}if(elapsed-b.born<SD.SQUASH){g.fillStyle='#35cf71';g.beginPath();g.arc(b.x,b.z,b.scale*.31*SD.squash(elapsed,b.born).x,0,Math.PI*2);g.fill();}for(const p of b.parts){const q=SD.fragment(b,p,elapsed,(x,z)=>T.heightAt(world,x,z),T.inBounds);if(q){g.fillStyle='#35cf71';g.beginPath();g.arc(q.x,q.z,q.rx,0,Math.PI*2);g.fill();}}}for(let q of remotePlayers)if(Number.isFinite(q.x)&&Number.isFinite(q.z))icon('🟣',q.x,q.z,.55*world.heroScale);g.fillStyle='#1b3d4c55';g.beginPath();g.ellipse(player.x,player.z,.27*world.heroScale,.19*world.heroScale,0,0,Math.PI*2);g.fill();icon('🧑‍🚀',player.x,player.z-Math.max(0,player.y-terrainFloor(player.x,player.z))*.28,.83*world.heroScale);const a=combat.swing,p=C.progress(combat,elapsed);if(p>=0){g.strokeStyle=a.air?'#ffdc87':a.weapon==='hammer'?'#ffc376':'#e5f8ff';g.lineWidth=a.air?.19:.11;g.beginPath();const center=Math.PI/2-a.dir-(p-.5)*a.arc*1.4;g.arc(player.x,player.z,a.reach,center-.42,center+.42);g.stroke();}}
for(const r of bossRings()){g.strokeStyle=r.warning?'#ffc16c':'#ff7356';g.lineWidth=r.warning?.055:.15;g.beginPath();g.arc(r.x,r.z,r.radius,0,Math.PI*2);g.stroke();}g.setTransform(1,0,0,1,0,0);g.fillStyle='#17324edd';g.font='700 '+Math.max(11,w*.012)+'px system-ui';g.textAlign='right';g.fillText('2D-reservetilstand · stiliseret',w-10,h-10);}

// Ray/plane intersections are exact; a tall neighbour cannot steal a brush click.
function isTerrainTool(){return ['raise','lower','flatten','smooth','land','paintblend',...groundTypes].includes(tool);}
function brushRadius(){return brush;}
function terrainState(){return {kind:tool,active:isTerrainTool(),radius:brush,strength:brushStrength,soft:brushSoft,profile:terrainProfile,mode:terrainStrokeMode,heightMode:terrainHeightMode,height:terrainHeight,spacing:terrainSpacing};}
function syncTerrainSettings(){ $('brush').value=String(brush);$('brushval').textContent=brush.toFixed(2);$('strength').value=String(Math.round(brushStrength*100));$('strengthval').textContent=Math.round(brushStrength*100)+' %';$('softness').value=String(Math.round(brushSoft*100));$('softnessval').textContent=Math.round(brushSoft*100)+' %';window.dispatchEvent(new Event('wf-terrain-change'));}
function terrainAction(action,value){if(!builderAllowed())return false;finishStroke();
 if(action==='tool'){return window.WFBuilderUI.selectTool(value);}
 const s=terrainState();let next;
 if(action==='preset'){const preset=TT.PRESETS[value];if(!preset)return false;next=TT.normalize({...s,...preset});}
 else if(['radius','strength','soft','profile','mode','heightMode','height','spacing'].includes(action))next=TT.normalize({...s,[action]:value});else return false;
 brush=next.radius;brushStrength=next.strength;brushSoft=next.soft;terrainProfile=next.profile;terrainStrokeMode=next.mode;terrainHeightMode=next.heightMode;terrainHeight=next.height;terrainSpacing=next.spacing;syncTerrainSettings();return true;
}
window.WFTerrainEditor={state:terrainState,action:terrainAction};
function worldShapeEvent(){window.dispatchEvent(new Event('wf-world-shape'));}
function cancelWorldShape(){if(!worldShapeActive&&!worldShapePoints.length)return;worldShapeActive=false;worldShapePoints=[];worldShapeEvent();}
function shapeState(){return {active:worldShapeActive,points:worldShapePoints.map(p=>({...p})),settings:{...worldShapeSettings},ready:WC.ready(worldShapePoints,worldShapeSettings),draft:!!draft};}
function shapeAction(action,value){
 const fail=error=>({ok:false,error}),ok=message=>({ok:true,message});
 if(action==='cancel'){cancelWorldShape();return ok('Markering annulleret');}
 if(!builderAllowed())return fail('Builder er ikke klar.');
 if(draft)return fail('Bekræft eller annullér objektkladden først.');
 if(action==='start'){resetCanvasInput();clearObjectSelection();setEditorInput('edit');worldShapeActive=true;worldShapePoints=[];worldShapeEvent();return ok('Tryk på punkter i verdenen');}
 if(action==='preset'){const p=WC.PRESETS[value];if(!p)return fail('Ukendt preset');worldShapeSettings=WC.settings({...worldShapeSettings,...p});worldShapePoints=[];}
 else if(action==='setting'){const key=value?.key;if(!Object.hasOwn(worldShapeSettings,key))return fail('Ukendt indstilling');const before=worldShapeSettings.shape;worldShapeSettings=WC.settings({...worldShapeSettings,[key]:value.value});if(before!==worldShapeSettings.shape)worldShapePoints=[];}
 else if(action==='back'){worldShapePoints=worldShapePoints.slice(0,-1);}
 else if(action==='apply'){
  if(!worldShapeActive||!WC.ready(worldShapePoints,worldShapeSettings))return fail('Markér mindst to gyldige punkter.');
  const next={...world,terrain:{...world.terrain,heights:world.terrain.heights.slice(),paint:world.terrain.paint.slice()}},result=WC.apply(T,next,worldShapePoints,worldShapeSettings);
  if(!result.changed)return fail('Ingen terrænændring nødvendig.');
  remember();world.terrain=next.terrain;worldShapePoints=[];flatGround=null;changed('Landskab opdateret');worldShapeEvent();return ok('Landskab opdateret · kan fortrydes');
 }else return fail('Ukendt handling');
 worldShapeEvent();return ok('');
}
function shapeProjection(){
 if(!worldShapeActive||mode!=='build'||!$('hubPanel').hidden||!worldShapePoints.length)return null;
 const r=canvas.getBoundingClientRect(),v=flat?flatView():camera(performance.now(),r.width/Math.max(1,r.height));
 function project(p){if(flat){const dx=p.x-v.x,dz=p.z-v.z;return {x:r.left+r.width/2+(dx*Math.cos(yaw)-dz*Math.sin(yaw))*v.s*r.width/canvas.width,y:r.top+r.height/2+(dx*Math.sin(yaw)+dz*Math.cos(yaw))*v.s*r.height/canvas.height};}
 const delta=sub([p.x,Math.max(WATER,T.heightAt(world,p.x,p.z))+.06,p.z],v.eye),depth=dot(delta,v.F);if(depth<=.05)return null;return {x:r.left+r.width/2+dot(delta,v.R)*v.focal/depth/v.aspect*r.width/2,y:r.top+r.height/2-dot(delta,v.U)*v.focal/depth*r.height/2};}
 const lines=WC.preview(worldShapePoints,worldShapeSettings).map(l=>({...l,points:l.points.map(project)}));
 if(worldShapeSettings.shape==='path'&&worldShapePoints.length>1){const half=worldShapeSettings.width/2;for(let i=1;i<worldShapePoints.length;i++){const a=worldShapePoints[i-1],b=worldShapePoints[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,nx=-dz/len*half,nz=dx/len*half;lines.push({closed:true,edge:true,points:[{x:a.x+nx,z:a.z+nz},{x:b.x+nx,z:b.z+nz},{x:b.x-nx,z:b.z-nz},{x:a.x-nx,z:a.z-nz}].map(project)});}}
 return {lines,points:worldShapePoints.map(project)};
}
window.WFWorldCreation={state:shapeState,action:shapeAction,projection:shapeProjection};
function applyBrush(hit,settings){return TT.apply(T,world,hit,settings);}
function brushSettings(hit){return {...terrainState(),flatten:terrainHeightMode==='fixed'?terrainHeight:T.heightAt(world,hit.x,hit.z)};}
function pick(e){
  const r=canvas.getBoundingClientRect(),p=CP.normalizedPoint(e.clientX,e.clientY,r);if(!p)return null;
  if(flat){const px=p.x*canvas.width,py=p.y*canvas.height,v=flatView(),dx=(px-v.cx)/v.s,dz=(py-v.cy)/v.s,x=v.x+dx*Math.cos(yaw)+dz*Math.sin(yaw),z=v.z-dx*Math.sin(yaw)+dz*Math.cos(yaw);return T.inBounds(x,z)?{x,z}:null;}
  cam=camera(performance.now(),r.width/r.height);const nx=2*p.x-1,ny=1-2*p.y,ray=norm(add(cam.F,add(mul(cam.R,nx*cam.aspect/cam.focal),mul(cam.U,ny/cam.focal))));
  const hit=T.rayHit(world,cam.eye,ray);if(hit){hit.eye=cam.eye;hit.ray=ray;}return hit;
}
function clearObjectSelection(){selectedId=null;draft=null;multiIds.clear();managerMulti=false;previewSignature='';}
function selection(){return world?.placed?.find(o=>o.id===selectedId)||null;}
function hitObject(hit){return hit.ray?O.raySelect(world.placed,hit.eye,hit.ray,o=>objectY(o))||O.nearest(world.placed,hit.x,hit.z):O.nearest(world.placed,hit.x,hit.z);}
function objectError(o){return O.placement(world,o,(x,z)=>T.heightAt(world,x,z),WATER,o.id&&world.placed.some(q=>q.id===o.id)?o.id:null);}
function candidate(hit,kind=tool){return {id:'',obj:kind,x:snapPosition(hit.x),z:snapPosition(hit.z),rotation:placementRot,scale:placementScale,heightOffset:O.canFloat(kind)?placementHeight:0,channel,properties:DP.normalize(kind,propertyTemplates.get(kind)),...(LT.refs({obj:kind})?{lootTable:LT.config(lootTemplates.get(kind))}:{}),...(kind==='enemy'?{enemy:{...enemyTemplate},boss:BOSS.config(bossTemplate)}:{}),...(kind==='spawner'?{spawner:SW.config(spawnerTemplate)}:{}),...(kind==='npc'?{npc:{...npcTemplate}}:{}),...(['chest','loot'].includes(kind)?{loot:{...(kind==='chest'?chestTemplate:lootTemplate)}}:{})};}
function previewObject(){if(worldShapeActive||mode!=='build'||editorInput!=='edit'||isTerrainTool())return null;if(draft)return draft;if(O.KINDS.includes(tool)&&hover)return candidate(hover);return null;}
let previewSignature='';
function drawPreview(now){
 const p=previewObject();const sel=selection();
 engine.setSelection(sel?{x:sel.x,y:objectY(sel),z:sel.z,rotation:sel.rotation,scale:sel.scale,dims:O.dims[sel.obj]}:null);
 if(!p){engine.setPreview(null);previewSignature='';return;}
 if(p.obj==='crystal'||(p.obj==='enemy'&&E.config(p.enemy).type==='slime'&&engine.hasSlime())){engine.setPreview(null);previewSignature='';engine.setSelection({x:p.x,y:objectY(p),z:p.z,rotation:p.rotation,scale:p.scale,dims:O.dims[p.obj]});return;}
 const error=objectError(p),signature=[p.obj,p.x,p.z,p.rotation,p.scale,p.channel,JSON.stringify(p.enemy),JSON.stringify(p.boss),JSON.stringify(p.npc),JSON.stringify(p.loot),JSON.stringify(p.properties),objectY(p),error].join('|');
 if(signature===previewSignature){engine.showPreview(true);return;}previewSignature=signature;
 mesh=[];meshNormals=[];transformed(p,(x,y,z)=>{renderObj(p,x,z,y);drawMoving(p,x,y,z,now,true);});
 engine.setPreview(new Float32Array(mesh),new Float32Array(meshNormals),!error);
}
function syncSpawnerPanel(p){
 const shown=mode==='build'&&!isTerrainTool()&&(p?.obj||tool)==='spawner';$('wfSpawnerPanel').hidden=!shown;if(!shown)return;
 const c=SW.config(p?.spawner||spawnerTemplate);$('wfSpawnerType').value=c.enemy.type;$('wfSpawnerTrigger').value=c.trigger;
 for(const k of ['count','waves','interval','delay','radius','distance'])$('wfSpawner'+k).value=String(c[k]);
 $('wfSpawnerdistance').disabled=c.trigger!=='near';$('wfSpawnerSummary').textContent=(c.count*c.waves)+' fjender i alt · '+c.waves+' bølger';
}
function changeSpawner(k,value){
 const p=draft||selection();if(mode!=='build'||(p?.obj||tool)!=='spawner')return;
 const c=SW.config(p?.spawner||spawnerTemplate),next=SW.config(k==='type'?{...c,enemy:{type:value}}:{...c,[k]:value});
 if(p){if(!draft)draft={...p};draft.spawner=next;}else spawnerTemplate=next;
 previewSignature='';syncObjectPanel();
}
$('wfSpawnerType').onchange=e=>changeSpawner('type',e.target.value);
$('wfSpawnerTrigger').onchange=e=>changeSpawner('trigger',e.target.value);
for(const k of ['count','waves','interval','delay','radius','distance'])$('wfSpawner'+k).onchange=e=>changeSpawner(k,Number(e.target.value));
function syncBossPanel(p){
 const isEnemy=(p?.obj||tool)==='enemy';if(!isEnemy)return;const c=BOSS.config(p?.boss||bossTemplate);
 $('wfBossEnabled').value=String(c.enabled);$('wfBossSettings').hidden=!c.enabled;
 for(const [id,key] of [['wfBossName','name'],['wfBossPhases','phases'],['wfBossSpecial','special']])if(document.activeElement!==$(id))$(id).value=String(c[key]);
 for(const k of ['radius','damage','cooldown','gold','potion','shield'])if(document.activeElement!==$('wfBoss_'+k))$('wfBoss_'+k).value=String(c[k]);
}
function changeBoss(k,value){
 const p=draft||selection();if(mode!=='build'||(p?.obj||tool)!=='enemy')return;
 const prev=BOSS.config(p?.boss||bossTemplate),next=BOSS.config({...prev,[k]:value});
 if(p){if(!draft)draft={...p};draft.boss=next;if(k==='enabled'&&value&&!prev.enabled){draft.enemy=E.config({...draft.enemy,hp:Math.max(30,E.config(draft.enemy).hp)});draft.scale=Math.max(1.7,draft.scale);}}
 else{bossTemplate=next;if(k==='enabled'&&value&&!prev.enabled){enemyTemplate=E.config({...enemyTemplate,hp:Math.max(30,enemyTemplate.hp)});placementScale=Math.max(1.7,placementScale);}}
 previewSignature='';syncObjectPanel();
}
$('wfBossEnabled').onchange=e=>changeBoss('enabled',e.target.value==='true');
$('wfBossName').onchange=e=>changeBoss('name',e.target.value);
$('wfBossPhases').onchange=e=>changeBoss('phases',Number(e.target.value));
$('wfBossSpecial').onchange=e=>changeBoss('special',e.target.value);
for(const k of ['radius','damage','cooldown','gold','potion','shield'])$('wfBoss_'+k).onchange=e=>changeBoss(k,Number(e.target.value));
function syncLootTablePanel(p){
 const kind=p?.obj||tool,shown=mode==='build'&&!isTerrainTool()&&LT.refs({obj:kind});$('wfLootTablePanel').hidden=!shown;if(!shown)return;
 const c=LT.config(p?.lootTable||lootTemplates.get(kind));$('wfLootEnabled').value=String(c.enabled);$('wfLootFields').hidden=!c.enabled;$('wfLootChance').value=String(c.chance);
 c.rows.forEach((r,i)=>{$('wfLootKind'+i).value=r.kind;$('wfLootAmount'+i).value=String(r.amount);$('wfLootAmount'+i).max=String(r.kind==='gold'?500:r.kind==='heal'?3:['sword','hammer'].includes(r.kind)?1:10);$('wfLootWeight'+i).value=String(r.weight);});
 const total=c.rows.reduce((n,r)=>n+r.weight,0);$('wfLootOdds').textContent=total?c.rows.map(r=>LT.LABELS[r.rarity]+': '+(c.chance*r.weight/total).toFixed(1)+' %').join(' · '):'Ingen aktive rækker. Spillets våbenregler kan filtrere våben fra.';
}
function changeLootTable(){
 const p=draft||selection(),kind=p?.obj||tool;if(mode!=='build'||!LT.refs({obj:kind}))return;
 const c=LT.config({enabled:$('wfLootEnabled').value==='true',chance:Number($('wfLootChance').value),rows:[0,1,2].map(i=>({kind:$('wfLootKind'+i).value,amount:Number($('wfLootAmount'+i).value),weight:Number($('wfLootWeight'+i).value)}))});
 if(p){if(!draft)draft={...p};draft.lootTable=c;}else lootTemplates.set(kind,c);syncObjectPanel();
}
for(const id of ['wfLootEnabled','wfLootChance',...[0,1,2].flatMap(i=>['wfLootKind','wfLootAmount','wfLootWeight'].map(k=>k+i))])$(id).onchange=changeLootTable;
function syncObjectPanel(){
 const selected=selection(),p=draft||selected;
 syncSpawnerPanel(p);syncBossPanel(p);syncLootTablePanel(p);
 $('objectPanel').hidden=mode!=='build'||isTerrainTool();const enemy=(p?.obj==='enemy'||!p&&tool==='enemy')&&!isTerrainTool();$('enemyPanel').hidden=!enemy;if(enemy){const cfg=E.config(p?.enemy||enemyTemplate);for(const k of ['type','behavior','hp','speed','damage','attackSpeed','detect','patrol'])$('enemy'+k[0].toUpperCase()+k.slice(1)).value=String(cfg[k]);}const npc=mode==='build'&&!isTerrainTool()&&(p?.obj==='npc'||!p&&tool==='npc');$('npcPanel').hidden=!npc;if(npc){const cfg=D.config(p?.npc||npcTemplate);for(const k of ['name','look','behavior','patrol','greeting','choiceA','replyA','choiceB','replyB']){const el=$('npc'+k[0].toUpperCase()+k.slice(1));if(document.activeElement!==el)el.value=String(cfg[k]);}syncQuestEditor(cfg);}const rewardKind=p?.obj||tool,showLoot=mode==='build'&&!isTerrainTool()&&['chest','loot'].includes(rewardKind);$('lootPanel').hidden=!showLoot;if(showLoot)syncLootInputs('loot',p?.loot||(rewardKind==='chest'?chestTemplate:lootTemplate));$('brushPanel').hidden=mode!=='build'||!isTerrainTool();$('quickObjectTools').hidden=mode!=='build'||isTerrainTool();$('currentTool').textContent=(Object.values(categories).flat().find(v=>v[0]===tool)?.[2]||tool);
 $('objectSelection').textContent=draft?(draft.id?'Ændring af '+draft.obj:'Placering: '+draft.obj):selected?'Valgt: '+selected.obj:O.KINDS.includes(tool)?'Nyt objekt: '+tool:'Tryk på et objekt';
 $('objectRotation').value=p?p.rotation:placementRot;$('rotationValue').textContent=Math.round(p?p.rotation:placementRot)+'°';
 const floating=O.canFloat(p?.obj||tool);$('objectHeightPanel').hidden=!floating;const lift=p?O.altitude(p):placementHeight;$('objectHeight').value=lift;$('heightValue').textContent=lift.toFixed(1)+' m';$('objectScale').value=p?p.scale:placementScale;$('scaleValue').textContent=Math.round((p?p.scale:placementScale)*100)+' %';
 $('confirmObject').disabled=!draft;$('cancelObject').disabled=!draft&&!selected;$('placementBar').hidden=mode!=='build'||editorInput!=='edit'||!draft||isTerrainTool();$('stageConfirm').disabled=!draft||!!(draft&&objectError(draft));$('stagePlacementStatus').textContent=draft?(objectError(draft)||'Klar · X '+draft.x.toFixed(2)+' / Z '+draft.z.toFixed(2)):'';
 for(const id of ['moveObject','copyObject','deleteObject','quickMove','quickCopy','quickDelete'])$(id).disabled=!selected;
 $('placementStatus').textContent=draft?(objectError(draft)||'Klar til at bekræfte'):'Tryk i verden for at vælge placering.';window.dispatchEvent(new Event('wf-precision-change'));window.dispatchEvent(new Event('wf-terrain-change'));window.dispatchEvent(new Event('wf-properties-change'));
}
function setTransform(prop,value){if(mode!=='build'||isTerrainTool())return false;const selected=selection(),p=draft||selected,kind=p?.obj||tool;
 value=BT.normalize(prop,value);if(value===null||prop==='heightOffset'&&!O.canFloat(kind)||['x','z'].includes(prop)&&!p)return false;
 if(p){if(!draft)draft={...selected};draft[prop]=value;}else if(prop==='rotation')placementRot=value;else if(prop==='heightOffset')placementHeight=value;else if(prop==='scale')placementScale=value;
 previewSignature='';syncObjectPanel();return true;}
function precisionState(){const p=draft||selection(),kind=p?.obj||tool;return {x:p?.x??null,z:p?.z??null,rotation:p?.rotation??placementRot,scale:p?.scale??placementScale,heightOffset:p?O.altitude(p):placementHeight,canFloat:O.canFloat(kind),hasObject:!!p,draft:!!draft,terrain:isTerrainTool(),snap:snapObjects,gridStep,rotationStep,valid:!!draft&&!objectError(draft),error:draft?objectError(draft):'',canCopy:!!selection()&&selection().obj!=='goal'};}
function precisionAction(action,value){if(!builderAllowed())return false;
 if(action==='grid'){gridStep=BT.step(value,BT.STEPS,.5);hover=null;syncObjectPanel();return true;}
 if(action==='angle'){rotationStep=BT.step(value,BT.ANGLES,15);syncObjectPanel();return true;}
 if(action==='snap'){snapObjects=!!value;$('snapObjects').checked=snapObjects;hover=null;syncObjectPanel();return true;}
 if(isTerrainTool())return false;
 if(editorInput!=='edit'&&['set','nudge','align','reset','duplicate'].includes(action))setEditorInput('edit');
 const p=draft||selection();
 if(action==='set')return setTransform(value.prop,Number(value.number));
 if(action==='nudge'){const state=precisionState(),prop=value.prop,delta=Number(value.direction)*(prop==='rotation'?rotationStep:prop==='scale'?.05:prop==='heightOffset'?.1:gridStep);if(state[prop]===null||!Number.isFinite(delta))return false;return setTransform(prop,state[prop]+delta);}
 if(action==='align'&&p){const a=BT.align(p,gridStep);if(!draft)draft={...p};draft.x=a.x;draft.z=a.z;previewSignature='';syncObjectPanel();return true;}
 if(action==='reset'){if(p&&!draft)draft={...p};if(draft){draft.rotation=0;draft.scale=1;draft.heightOffset=0;}else{placementRot=0;placementScale=1;placementHeight=0;}previewSignature='';syncObjectPanel();return true;}
 if(action==='duplicate'&&selection()&&selection().obj!=='goal'){$('copyObject').click();return true;}
 if(action==='apply'&&draft&&!objectError(draft)){commitObject();return true;}
 if(action==='cancel'&&draft){const original=selection();draft=null;if(original){placementRot=original.rotation;placementScale=original.scale;placementHeight=O.altitude(original);}previewSignature='';syncObjectPanel();return true;}
 return false;
}
window.WFPrecisionTools={state:precisionState,action:precisionAction};
function propertyTarget(){const p=draft||selection(),kind=p?.obj||tool;if(!O.KINDS.includes(kind)||isTerrainTool())return null;return p||{obj:kind,properties:propertyTemplates.get(kind),channel,...(LT.refs({obj:kind})?{lootTable:LT.config(lootTemplates.get(kind))}:{}),...(kind==='enemy'?{enemy:enemyTemplate,boss:bossTemplate}:{}),...(kind==='spawner'?{spawner:spawnerTemplate}:{}),...(kind==='npc'?{npc:npcTemplate}:{}),...(kind==='chest'?{loot:chestTemplate}:kind==='loot'?{loot:lootTemplate}:{})};}
function propertyState(){const p=propertyTarget();return {kind:p?.obj||null,hasObject:!!(draft||selection()),draft:!!draft,valid:!!draft&&!objectError(draft),name:p?DP.normalize(p.obj,p.properties).name:'',properties:p?DP.normalize(p.obj,p.properties):{},channel:p?.channel||1,canPaste:!!p&&propertyClipboard?.kind===p.obj,clipboard:propertyClipboard?.kind||null};}
function applyPropertySettings(p,next){if(draft||selection()){if(!draft)draft={...p};Object.assign(draft,next);if(editorInput!=='edit')setEditorInput('edit');}else{propertyTemplates.set(p.obj,next.properties);if(LT.refs(p)&&next.lootTable)lootTemplates.set(p.obj,LT.config(next.lootTable));channel=next.channel;$('channel').value=String(channel);if(p.obj==='enemy'&&next.enemy)enemyTemplate=E.config(next.enemy);if(p.obj==='enemy'&&next.boss)bossTemplate=BOSS.config(next.boss);if(p.obj==='spawner'&&next.spawner)spawnerTemplate=SW.config(next.spawner);if(p.obj==='npc'&&next.npc)npcTemplate=D.config(next.npc);if(p.obj==='chest'&&next.loot)chestTemplate=I.loot(next.loot);if(p.obj==='loot'&&next.loot)lootTemplate=I.loot(next.loot);}previewSignature='';syncObjectPanel();}
function propertyAction(action,value){const fail=error=>({ok:false,error}),ok=message=>({ok:true,message});if(!builderAllowed())return fail('Builder er ikke klar.');const p=propertyTarget();if(!p)return fail('Vælg et asset eller objekt.');
 const current=DP.copySettings(p);delete current.kind;
 if(action==='copy'){propertyClipboard=DP.copySettings(p);window.dispatchEvent(new Event('wf-properties-change'));return ok('Egenskaber kopieret');}
 if(action==='paste'){const next=DP.pasteSettings(p,propertyClipboard);if(!next)return fail('Vælg samme type asset.');const cfg=DP.copySettings(next);delete cfg.kind;applyPropertySettings(p,cfg);return ok('Egenskaber indsat');}
 if(action==='reset'){applyPropertySettings(p,{properties:DP.normalize(p.obj),channel:1,...(LT.refs(p)?{lootTable:LT.config()}:{}),...(p.obj==='enemy'?{enemy:E.config(),boss:BOSS.config()}:{}),...(p.obj==='spawner'?{spawner:SW.config()}:{}),...(p.obj==='npc'?{npc:D.config()}:{}),...(p.obj==='chest'?{loot:I.loot({},true)}:p.obj==='loot'?{loot:I.loot({gold:5})}:{})});return ok('Standardegenskaber gendannet');}
 if(action==='set'){if(value?.key==='channel')current.channel=DP.channel(value.value);else if(Object.hasOwn(current.properties,value?.key))current.properties=DP.normalize(p.obj,{...current.properties,[value.key]:value.value});else return fail('Egenskaben understøttes ikke.');applyPropertySettings(p,current);return ok('');}
 if(action==='apply'&&draft&&!objectError(draft)){commitObject();return ok('Objekt gemt');}
 if(action==='cancel'&&draft){precisionAction('cancel');return ok('Ændringer annulleret');}return fail('Ingen ændring at gemme.');
}
window.WFDynamicProperties={state:propertyState,action:propertyAction};
function managerSelection(){const ids=multiIds.size?multiIds:new Set(selectedId?[selectedId]:[]);return world.placed.filter(o=>ids.has(o.id));}
function managerState(){const selected=managerSelection();return {objects:world.placed.map(o=>({id:o.id,obj:o.obj,name:o.properties?.name||(o.obj==='npc'?D.config(o.npc).name:(Object.values(categories).flat().find(v=>v[0]===o.obj)?.[2]||o.obj)),x:o.x,z:o.z})),groups:OM.groups(world.objectGroups,world.placed),selected:selected.map(o=>o.id),multi:managerMulti,draft:!!draft,gridStep,rotationStep};}
function managerSelect(ids){multiIds.clear();const known=new Set(world.placed.map(o=>o.id));for(const id of ids)if(known.has(id))multiIds.add(id);selectedId=multiIds.size===1?[...multiIds][0]:null;const o=selection();if(o){placementRot=o.rotation;placementScale=o.scale;placementHeight=O.altitude(o);}previewSignature='';syncObjectPanel();}
function managerAction(action,value){
 const fail=error=>({ok:false,error}),ok=message=>({ok:true,message});if(!builderAllowed())return fail('Builder er ikke klar.');
 if(draft)return fail('Bekræft eller annullér den aktive objektkladde først.');
 const selected=managerSelection(),ids=new Set(selected.map(o=>o.id)),groups=OM.groups(world.objectGroups,world.placed);
 if(action==='multi'){managerMulti=!!value;tool='select';setEditorInput('edit');return ok(managerMulti?'Multiselektion aktiv':'Multiselektion slået fra');}
 if(action==='select'||action==='toggle'||action==='selectMany'||action==='groupSelect'||action==='clear'){
  let next=[];
  if(action==='select')next=[value];
  if(action==='toggle'){next=[...ids];next=ids.has(value)?next.filter(id=>id!==value):[...next,value];}
  if(action==='selectMany')next=Array.isArray(value)?value:[];
  if(action==='groupSelect')next=groups.find(g=>g.id===value)?.members||[];
  managerMulti=action==='toggle'||action==='selectMany'||action==='groupSelect'||managerMulti;tool='select';setEditorInput('edit');managerSelect(next);return ok(next.length+' valgt');
 }
 if(action==='focus'){const c=OM.center(selected);if(!c)return fail('Vælg mindst ét objekt.');applyBuilderView({...builderView(),panX:c.x,panZ:c.z,zoom:Math.min(zoom,selected.length===1?.4:.8)});return ok('Kamera centreret');}
 if(action==='renameGroup'){const group=groups.find(g=>g.id===value?.id),name=String(value?.name||'').trim().slice(0,40);if(!group||!name)return fail('Vælg en gruppe og indtast et navn.');remember();world.objectGroups=groups.map(g=>g.id===group.id?{...g,name}:g);changed('Gruppe omdøbt');return ok('Gruppe omdøbt');}
 if(action==='ungroup'){if(!groups.some(g=>g.id===value))return fail('Vælg en gruppe.');remember();world.objectGroups=groups.filter(g=>g.id!==value);changed('Gruppe opløst');return ok('Gruppe opløst');}
 if(!selected.length)return fail('Vælg mindst ét objekt.');
 if(action==='group'){if(selected.length<2)return fail('Vælg mindst to objekter.');const name=String(value||'').trim().slice(0,40)||'Group '+(groups.length+1);remember();world.objectGroups=OM.groups([...groups.map(g=>({...g,members:g.members.filter(id=>!ids.has(id))})),{id:O.newId(),name,members:[...ids]}],world.placed);changed('Gruppe oprettet');return ok('Gruppe oprettet');}
 if(action==='delete'){
  const linked=(world.logic||[]).some(r=>[r.source,r.target,r.conditionTarget].some(id=>ids.has(id)))||world.placed.some(o=>!ids.has(o.id)&&o.obj==='npc'&&[...ids].some(id=>Q.references(o.npc?.quest,id)));
  if(linked)return fail('Valget indeholder objekter med logik- eller missionsforbindelser. Fjern forbindelserne først.');
  remember();world.placed=world.placed.filter(o=>!ids.has(o.id));clearObjectSelection();changed(selected.length+' objekter slettet');return ok(selected.length+' slettet');
 }
 let updated,all;
 if(action==='duplicate'){
  if(selected.some(o=>o.obj==='goal'))return fail('Målobjektet kan ikke kopieres.');
  const delta=Math.max(gridStep,1);updated=OM.transform(selected,'move',{x:delta,z:delta}).map(o=>({...clone(o),id:O.newId()}));all=[...world.placed,...updated];
 }else if(['move','rotate','scale'].includes(action)){updated=OM.transform(selected,action,value);if(!updated)return fail('Ugyldig ændring.');all=OM.replaceObjects(world.placed,updated);}
 else return fail('Ukendt handling.');
 const error=OM.validateBatch(all,updated,(o,list)=>O.placement({...world,placed:list},o,(x,z)=>T.heightAt(world,x,z),WATER,o.id),O.LIMIT||529);
 if(error)return fail(error+' · Ingen objekter ændret.');
 remember();world.placed=all.map(o=>updated.some(u=>u.id===o.id)?O.clean(o):o);managerSelect(updated.map(o=>o.id));changed(updated.length+' objekter opdateret');return ok(updated.length+' objekter opdateret');
}
window.WFObjectManager={state:managerState,action:managerAction};
function selectObject(o){multiIds.clear();selectedId=o?.id||null;draft=null;if(o){placementRot=o.rotation;placementScale=o.scale;placementHeight=O.altitude(o);}syncObjectPanel();}
function commitObject(){
 if(mode!=='build'||!draft)return;
 const error=objectError(draft);if(error){status(error);syncObjectPanel();return;}
 remember();const old=world.placed.find(o=>o.id===draft.id),p=O.clean({...draft,id:old?old.id:O.newId()});
 if(p.obj==='goal')world.placed=world.placed.filter(o=>o.obj!=='goal'||o.id===p.id);
 if(old)world.placed=world.placed.map(o=>o.id===old.id?p:o);else world.placed.push(p);
 draft=null;multiIds.clear();selectedId=p.id;placementRot=p.rotation;placementScale=p.scale;placementHeight=O.altitude(p);previewSignature='';buildUntil=performance.now()+360;changed(old?'Objekt opdateret':'Objekt placeret');
}
function deleteSelected(){const o=selection();if(!o||mode!=='build')return;const linked=world.placed.some(p=>p.id!==o.id&&p.obj==='npc'&&Q.references(p.npc?.quest,o.id));if(linked&&!confirm('Objektet bruges i en mission. Slet alligevel?'))return;remember();world.placed=world.placed.filter(p=>p.id!==o.id);clearObjectSelection();changed('Objekt fjernet');}
function edit(hit){
 if(mode!=='build'||!hit)return;
 if(worldShapeActive){worldShapePoints=WC.addPoint(worldShapePoints,hit,worldShapeSettings,T.MIN,T.MAX);worldShapeEvent();return;}
 if(isTerrainTool()){remember();applyBrush(hit,brushSettings(hit));changed('Terræn opdateret');return;}
 if(tool==='spawn'){const x=snapPosition(hit.x),z=snapPosition(hit.z);if(T.heightAt(world,x,z)<=WATER+.04||world.placed.some(o=>O.contains(o,x,z,.18))){status('Startpositionen skal være fri og tør.');return;}remember();world.spawn={x,z};changed('Startposition flyttet');return;}
 if(tool==='select'||tool==='erase'||tool==='sample'){
 const o=hitObject(hit);if(tool==='select'&&managerMulti&&document.getElementById('refUI')?.dataset.panel==='objects'){if(o)managerAction('toggle',o.id);return;}selectObject(o);
 if(tool==='erase'){deleteSelected();return;}
 if(tool==='sample'){if(o){tool=o.obj;category=Object.keys(categories).find(k=>categories[k].some(v=>v[0]===tool))||'Natur';channel=o.channel;$('channel').value=String(channel);propertyTemplates.set(o.obj,DP.normalize(o.obj,o.properties));if(LT.refs(o))lootTemplates.set(o.obj,LT.config(o.lootTable));if(o.obj==='enemy'){enemyTemplate=E.config(o.enemy);bossTemplate=BOSS.config(o.boss);}if(o.obj==='spawner')spawnerTemplate=SW.config(o.spawner);if(o.obj==='npc')npcTemplate=D.config(o.npc);if(o.obj==='chest')chestTemplate=I.loot(o.loot);if(o.obj==='loot')lootTemplate=I.loot(o.loot);clearObjectSelection();}else{tool=T.dominantMaterial(world,hit.x,hit.z);category='Terræn';}renderTools();syncObjectPanel();}
 return;
 }
 if(tool==='move'){const o=selection();if(!o){selectObject(hitObject(hit));return;}draft={...(draft||o),x:snapPosition(hit.x),z:snapPosition(hit.z)};}
 else if(O.KINDS.includes(tool)){selectedId=null;draft=candidate(hit);if(randomNature&&['tree','pine','rock','flower','bush','mushroom','log'].includes(tool)){draft.rotation=Math.round(Math.random()*360);draft.scale=Math.round(clamp(placementScale*(.8+Math.random()*.4),.25,3)*20)/20;}}
 hover=hit;syncObjectPanel();status(draft?(objectError(draft)||'Bekræft placering'):'Vælg et objekt');
}
function changeEnemy(key,value){if(mode!=='build')return;const p=draft||selection();if(p&&p.obj!=='enemy')return;if(!p&&tool!=='enemy')return;const cfg=E.config(key==='type'?{type:value,behavior:E.config(p?.enemy||enemyTemplate).behavior}:{...E.config(p?.enemy||enemyTemplate),[key]:value});if(p){if(!draft)draft={...p};draft.enemy=cfg;}else enemyTemplate=cfg;previewSignature='';syncObjectPanel();}
for(const key of ['type','behavior','hp','speed','damage','attackSpeed','detect','patrol'])$('enemy'+key[0].toUpperCase()+key.slice(1)).onchange=ev=>changeEnemy(key,['type','behavior'].includes(key)?ev.target.value:Number(ev.target.value));
function weaponFieldIds(prefix){return [prefix+'Mode',prefix+'Start',...WR.SLOTS.flatMap(k=>['Enabled','Name','Damage','Range','Cooldown'].map(f=>prefix+k+f))];}
function syncWeaponFields(prefix,raw,fallback){
 const c=WR.config(raw,fallback);$(prefix+'Mode').value=c.mode;$(prefix+'Fields').hidden=c.mode!=='local';$(prefix+'Start').value=c.start;
 for(const k of WR.SLOTS){$(prefix+k+'Enabled').checked=c[k].enabled;for(const f of ['Name','Damage','Range','Cooldown']){const el=$(prefix+k+f);if(document.activeElement!==el)el.value=String(c[k][f.toLowerCase()]);}}
}
function readWeaponFields(prefix,fallback){const c={mode:$(prefix+'Mode').value,start:$(prefix+'Start').value};for(const k of WR.SLOTS)c[k]={enabled:$(prefix+k+'Enabled').checked,name:$(prefix+k+'Name').value,damage:Number($(prefix+k+'Damage').value),range:Number($(prefix+k+'Range').value),cooldown:Number($(prefix+k+'Cooldown').value)};return WR.config(c,fallback);}
function applyWeaponRules(){
 activeWeaponRules=WR.effective(world.weaponRules,mode==='play'?studioRun?.adventure?.weaponRules:null);
 for(const k of WR.SLOTS){Object.assign(C.WEAPONS[k],WR.stats(activeWeaponRules,k,originalWeaponStats[k]));I.ITEMS[k].name=activeWeaponRules.mode==='local'?activeWeaponRules[k].name:originalItemNames[k];}
 for(const [id,k] of [['wfSword','sword'],['wfHammer','hammer']]){$(id).hidden=!WR.allowed(activeWeaponRules,k);$(id).setAttribute('aria-label',C.WEAPONS[k].name);}
}
for(const id of weaponFieldIds('wfWorldWeapons'))$(id).onchange=()=>{if(mode!=='build')return;remember();world.weaponRules=readWeaponFields('wfWorldWeapons','legacy');world.levelWeaponsOnly=world.weaponRules.mode==='local';syncWeaponFields('wfWorldWeapons',world.weaponRules,'legacy');applyWeaponRules();scheduleRecovery();};
for(const id of weaponFieldIds('wfStudioWeapons'))$(id).onchange=()=>{if(!studioDraft||studioBusy)return;studioDraft=studioReadFields();studioDirty=true;syncWeaponFields('wfStudioWeapons',studioDraft.weaponRules,'inherit');updateStudioButtons();};
function syncLootInputs(prefix,reward){const q=I.loot(reward);for(const k of ['gold','potion','shield','weapon','heal']){const el=$(prefix+k[0].toUpperCase()+k.slice(1));if(document.activeElement!==el)el.value=String(q[k]);}}
function changeLoot(prefix,key,value){if(mode!=='build')return;const p=draft||selection(),kind=p?.obj||tool;if(prefix==='reward'){if(kind!=='npc')return;const cfg=D.config(p?.npc||npcTemplate);changeNPC('quest',Q.config({...cfg.quest,loot:I.loot({...cfg.quest.loot,[key]:value})}));return;}if(!['chest','loot'].includes(kind))return;const reward=I.loot({...(p?.loot||(kind==='chest'?chestTemplate:lootTemplate)),[key]:value});if(p){if(!draft)draft={...p};draft.loot=reward;}else if(kind==='chest')chestTemplate=reward;else lootTemplate=reward;previewSignature='';syncObjectPanel();}
for(const prefix of ['loot','reward'])for(const k of ['gold','potion','shield','weapon','heal'])$(prefix+k[0].toUpperCase()+k.slice(1)).onchange=ev=>changeLoot(prefix,k,k==='weapon'?ev.target.value:Number(ev.target.value));
function syncQuestEditor(cfg){
 const q=Q.config(cfg.quest);syncLootInputs('reward',q.loot);$('questEnabled').value=String(q.enabled);$('questSettings').hidden=!q.enabled;
 for(const k of ['kind','type','title','description','count','xp']){const el=$('quest'+k[0].toUpperCase()+k.slice(1));if(document.activeElement!==el)el.value=String(q[k]);}
 syncObjectiveFields('quest',q);$('questExtraCount').value=String(q.extra.length);
 for(let i=1;i<=2;i++){const prefix='questExtra'+i;$(prefix+'Row').hidden=i>q.extra.length;if(i<=q.extra.length){const goal=q.extra[i-1];$(prefix+'Type').value=goal.type;$(prefix+'Count').value=String(goal.count);syncObjectiveFields(prefix,goal);}}
 syncQuestDependencies(q);
 const current=draft||selection(),items=current?.id?world.placed.map(o=>o.id===current.id?{...o,npc:{...cfg,quest:q}}:o):world.placed;
 $('questValidation').textContent=Q.issue(q,items)||'Alle delmål og missionsforudsætninger er gyldige.';
}
function syncQuestDependencies(q){
 const current=(draft||selection())?.id,items=world.placed.filter(o=>o.id!==current&&o.obj==='npc'&&o.npc?.quest?.enabled);
 for(let i=0;i<2;i++){
  const el=$('wfQuestRequire'+(i+1)),value=q.requires[i]||'',other=q.requires[1-i]||'';
  const signature=JSON.stringify(items.map(o=>[o.id,o.npc.name,o.npc.quest.title]))+'|'+value+'|'+other;
  if(el.dataset.signature!==signature){el.dataset.signature=signature;el.replaceChildren();const blank=document.createElement('option');blank.value='';blank.textContent='Ingen forudsætning';el.append(blank);
   for(const o of items){const option=document.createElement('option');option.value=o.id;option.textContent=o.npc.quest.title+' · '+o.npc.name;option.disabled=o.id===other;el.append(option);}
   if(value&&!items.some(o=>o.id===value)){const missing=document.createElement('option');missing.value=value;missing.textContent='Mangler: tidligere forudsætning';el.append(missing);}
  }
  el.value=value;
 }
}
for(const id of ['wfQuestRequire1','wfQuestRequire2'])$(id).onchange=()=>changeQuest('requires',[$('wfQuestRequire1').value,$('wfQuestRequire2').value].filter(Boolean));
function syncObjectiveFields(prefix,q){
 const target=$(prefix+'Target'),kind=Q.TARGET_KINDS[q.type],items=kind?world.placed.filter(o=>o.obj===kind):[],signature=JSON.stringify(items.map(o=>[o.id,o.x,o.z,o.npc?.name]))+'|'+q.target+'|'+kind;
 if(target.dataset.signature!==signature){target.dataset.signature=signature;target.replaceChildren();const blank=document.createElement('option');blank.value='';blank.textContent='Vælg målobjekt';target.append(blank);for(const o of items){const option=document.createElement('option');option.value=o.id;option.textContent=(kind==='npc'?D.config(o.npc).name:Q.TYPES[q.type])+' ('+o.x.toFixed(1)+', '+o.z.toFixed(1)+')';target.append(option);}if(q.target&&!items.some(o=>o.id===q.target)){const missing=document.createElement('option');missing.value=q.target;missing.textContent='Mangler: tidligere mål';target.append(missing);}}
 target.value=q.target;$(prefix+'TargetRow').hidden=!kind;$(prefix+'CountRow').hidden=!!kind;$(prefix+'TargetLabel').textContent=Q.TYPES[q.type]||'Målobjekt';
}
function changeExtra(index,key,value){const p=draft||selection();if(mode!=='build'||(p?p.obj!=='npc':tool!=='npc'))return;const q=Q.config(D.config(p?.npc||npcTemplate).quest),extra=q.extra.slice();
 if(key==='length'){while(extra.length<value)extra.push(Q.objective({type:extra.length?'visit':'defeat',count:1}));extra.length=value;}else if(extra[index])extra[index]=Q.objective({...extra[index],[key]:value,...(key==='type'?{target:''}:{})});changeQuest('extra',extra);}
$('questExtraCount').onchange=e=>changeExtra(0,'length',Number(e.target.value));
for(let i=1;i<=2;i++)for(const key of ['type','count','target'])$('questExtra'+i+key[0].toUpperCase()+key.slice(1)).onchange=e=>changeExtra(i-1,key,key==='count'?Number(e.target.value):e.target.value);

function changeQuest(k,value){
 if(mode!=='build')return;const p=draft||selection();if(p&&p.obj!=='npc'||!p&&tool!=='npc')return;
 const cfg=D.config(p?.npc||npcTemplate);changeNPC('quest',Q.config({...cfg.quest,[k]:value,...(k==='type'?{target:''}:{})}));
}
for(const k of ['enabled','kind','type','title','description','count','target','xp'])$('quest'+k[0].toUpperCase()+k.slice(1)).onchange=ev=>changeQuest(k,k==='enabled'?ev.target.value==='true':['count','xp'].includes(k)?Number(ev.target.value):ev.target.value);
function changeNPC(k,value){if(mode!=='build')return;const p=draft||selection();if(p&&p.obj!=='npc'||!p&&tool!=='npc')return;const cfg=D.config({...D.config(p?.npc||npcTemplate),[k]:value});if(p){if(!draft)draft={...p};draft.npc=cfg;}else npcTemplate=cfg;previewSignature='';syncObjectPanel();}
for(const k of ['name','look','behavior','patrol','greeting','choiceA','replyA','choiceB','replyB'])$('npc'+k[0].toUpperCase()+k.slice(1)).onchange=ev=>changeNPC(k,k==='patrol'?Number(ev.target.value):ev.target.value);
$('objectHeight').oninput=ev=>setTransform('heightOffset',+ev.target.value);$('objectRotation').oninput=ev=>setTransform('rotation',+ev.target.value);
$('objectScale').oninput=ev=>setTransform('scale',+ev.target.value);
$('snapObjects').onchange=ev=>{snapObjects=ev.target.checked;hover=null;syncObjectPanel();};
$('randomNature').onchange=ev=>{randomNature=ev.target.checked;};
$('confirmObject').onclick=commitObject;$('stageConfirm').onclick=commitObject;$('stageCancel').onclick=()=>{if(draft)precisionAction('cancel');else{clearObjectSelection();syncObjectPanel();}};
$('cancelObject').onclick=()=>{clearObjectSelection();syncObjectPanel();};
$('selectObject').onclick=()=>{finishStroke();tool='select';setEditorInput('edit');syncObjectPanel();};
$('moveObject').onclick=()=>{if(!selection())return;tool='move';setEditorInput('edit');status('Tryk på den nye placering');};
$('copyObject').onclick=()=>{const o=selection();if(!o||o.obj==='goal'){status('Mål kan ikke kopieres.');return;}draft={...o,id:'',x:snapPosition(clamp(o.x+Math.max(.9*o.scale, snapObjects?gridStep:0),-10.9,10.9))};tool=o.obj;selectedId=null;syncObjectPanel();};
$('deleteObject').onclick=deleteSelected;
window.addEventListener('keydown',ev=>{if(logicDraft){if(ev.key==='Escape'){ev.preventDefault();closeLogic();}return;}if(!$('wfWorldSetup').hidden||mode!=='build'||!$('hubPanel').hidden||CP.editingTarget(ev.target?.tagName,ev.target?.isContentEditable)||!builderAllowed())return;if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='z'){ev.preventDefault();$(ev.shiftKey?'redo':'undo').onclick();return;}if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='y'){ev.preventDefault();$('redo').onclick();return;}if(ev.ctrlKey||ev.metaKey||ev.altKey)return;if(ev.key==='Escape'){if(worldShapeActive){cancelWorldShape();return;}clearObjectSelection();syncObjectPanel();}if(ev.key.toLowerCase()==='r'){ev.preventDefault();setTransform('rotation',O.angle(((draft||selection())?.rotation??placementRot)+rotationStep));}if(ev.key==='Enter'&&draft){ev.preventDefault();commitObject();}if(ev.key==='Delete')deleteSelected();});

function logicNode(row,number,title,cls){
 const node=document.createElement('section');node.className='logic-node '+cls;
 const head=document.createElement('strong');head.textContent=number+' · '+title;node.append(head);row.append(node);return node;
}
function logicField(node,label,value,options,change,attrs={}){
 const wrap=document.createElement('label');wrap.textContent=label;
 const el=document.createElement(options?'select':attrs.multiline?'textarea':'input');
 if(options){for(const [v,t] of options){const opt=document.createElement('option');opt.value=String(v);opt.textContent=t;el.append(opt);}}
 else{el.type=attrs.type||'text';if(attrs.min!==undefined)el.min=attrs.min;if(attrs.max!==undefined)el.max=attrs.max;if(attrs.step!==undefined)el.step=attrs.step;if(attrs.maxLength)el.maxLength=attrs.maxLength;}
 el.value=String(value??'');el.onchange=()=>change(attrs.type==='number'?Number(el.value):el.value);wrap.append(el);node.append(wrap);return el;
}
function logicTargets(kinds,id,mission=false){
 const options=[['','Vælg objekt']];
 for(const o of world.placed)if(kinds.includes(o.obj)&&(!mission||o.npc?.quest?.enabled)){const title=Object.values(categories).flat().find(v=>v[0]===o.obj)?.[2]||o.obj;options.push([o.id,(o.properties?.name||(o.obj==='npc'?o.npc.name:title))+' ('+o.x.toFixed(1)+', '+o.z.toFixed(1)+')']);}
 if(id&&!options.some(v=>v[0]===id))options.push([id,'Mangler: tidligere objekt']);
 return options;
}
function logicConnector(row){const c=document.createElement('span');c.className='logic-connector';c.textContent='→';c.setAttribute('aria-hidden','true');row.append(c);}
function logicRuleIssue(r,rules=logicDraft||world.logic||[]){return L.dependencyIssue(r,rules,world.placed);}
function renderLogic(){
 if(!logicDraft)return;const list=$('logicList');list.replaceChildren();
 $('logicTitleCount').textContent=logicDraft.length+' / '+L.LIMIT+' forbindelser';
 $('logicAdd').disabled=logicDraft.length>=L.LIMIT;$('wfLogicPresetAdd').disabled=logicDraft.length>=L.LIMIT;const invalid=logicDraft.filter(r=>r.enabled&&logicRuleIssue(r)).length;$('wfLogicSummary').textContent=logicDraft.filter(r=>r.enabled).length+' aktive · '+invalid+' med fejl';
 if(!logicDraft.length){const p=document.createElement('p');p.textContent='Ingen forbindelser endnu. Tilføj en forbindelse for at få objekterne til at reagere på hinanden.';list.append(p);}
 for(let i=0;i<logicDraft.length;i++){
  const r=logicDraft[i],wrap=document.createElement('article');wrap.className='logic-rule';
  const header=document.createElement('div');header.className='logic-rule-head';wrap.append(header);
  const title=document.createElement('input');title.value=r.title;title.maxLength=60;title.setAttribute('aria-label','Forbindelsens navn');title.onchange=()=>{r.title=title.value||'Ny forbindelse';renderLogic();};header.append(title);
  const en=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=r.enabled;check.onchange=()=>{r.enabled=check.checked;renderLogic();};en.append(check,document.createTextNode(' Aktiv'));header.append(en);
  const copy=button('Kopiér',()=>{if(logicDraft.length<L.LIMIT){logicDraft.splice(i+1,0,L.rule({...r,id:O.newId(),title:r.title+' (kopi)'}));renderLogic();}});copy.disabled=logicDraft.length>=L.LIMIT;header.append(copy,button('Slet',()=>{logicDraft.splice(i,1);renderLogic();}));
  const row=document.createElement('div');row.className='logic-flow';wrap.append(row);
  const set=(k,v,redraw=false)=>{r[k]=v;if(redraw)renderLogic();else refreshLogicWarnings();};
  const event=logicNode(row,1,'Hændelse','event');logicField(event,'Når',r.event,Object.entries(L.EVENTS),v=>{r.source='';set('event',v,true);});
  if(L.EVENT_KINDS[r.event])logicField(event,'Kilde',r.source,logicTargets(L.EVENT_KINDS[r.event],r.source,['quest','questAccept','questReady'].includes(r.event)),v=>set('source',v));
  if(r.event==='afterRule'){const opts=[['','Vælg forbindelse'],...logicDraft.filter(q=>q.id!==r.id).map(q=>[q.id,q.title+(q.enabled?'':' (inaktiv)')])];if(r.source&&!opts.some(q=>q[0]===r.source))opts.push([r.source,'Mangler forbindelse']);logicField(event,'Efter',r.source,opts,v=>set('source',v));}
  if(r.event==='timer')logicField(event,'Sekunder',r.seconds,null,v=>set('seconds',v),{type:'number',min:0,max:600,step:.5});
  if(r.event==='crystals')logicField(event,'Antal',r.amount,null,v=>set('amount',v),{type:'number',min:1,max:999,step:1});
  logicConnector(row);
  const cond=logicNode(row,2,'Betingelse','condition');logicField(cond,'Hvis',r.condition,Object.entries(L.CONDITIONS),v=>{r.conditionTarget='';set('condition',v,true);});
  if(['crystals','gold','defeated','healthLow'].includes(r.condition))logicField(cond,r.condition==='healthLow'?'Højst HP':'Mindst antal',r.threshold,null,v=>set('threshold',v),{type:'number',min:1,max:r.condition==='healthLow'?10:999,step:1});
  if(['channel','channelOff'].includes(r.condition))logicField(cond,'Kanal',r.conditionChannel,[1,2,3,4].map(n=>[n,'Kanal '+n]),v=>set('conditionChannel',Number(v)));
  if(['quest','questActive'].includes(r.condition))logicField(cond,'Mission hos',r.conditionTarget,logicTargets(['npc'],r.conditionTarget,true),v=>set('conditionTarget',v));
  logicConnector(row);
  const delay=logicNode(row,3,'Vent','delay');logicField(delay,'Sekunder',r.delay,null,v=>set('delay',v),{type:'number',min:0,max:60,step:.1});
  logicConnector(row);
  const act=logicNode(row,4,'Handling','action');logicField(act,'Gør',r.action,Object.entries(L.ACTIONS),v=>{r.target='';set('action',v,true);});
  if(L.ACTION_KINDS[r.action])logicField(act,'Objekt',r.target,logicTargets(L.ACTION_KINDS[r.action],r.target),v=>set('target',v));
  if(['channel','channelOff'].includes(r.action))logicField(act,'Kanal',r.actionChannel,[1,2,3,4].map(n=>[n,'Kanal '+n]),v=>set('actionChannel',Number(v)));
  if(r.action==='message')logicField(act,'Besked',r.message,null,v=>set('message',v),{maxLength:180});
  const warning=document.createElement('p');warning.className='logic-validation';warning.dataset.ruleId=r.id;warning.textContent=logicRuleIssue(r)||'Klar · udløses én gang pr. gennemspilning';warning.dataset.error=String(!!logicRuleIssue(r));wrap.append(warning);list.append(wrap);
 }
}
function refreshLogicWarnings(){if(!logicDraft)return;const byId=new Map(logicDraft.map(r=>[r.id,r]));for(const p of $('logicList').querySelectorAll('[data-rule-id]')){const r=byId.get(p.dataset.ruleId);if(r){const issue=logicRuleIssue(r);p.textContent=issue||'Klar · udløses én gang pr. gennemspilning';p.dataset.error=String(!!issue);}}$('wfLogicSummary').textContent=logicDraft.filter(r=>r.enabled).length+' aktive · '+logicDraft.filter(r=>r.enabled&&logicRuleIssue(r)).length+' med fejl';}
function openLogic(){
 if(mode!=='build'||!$('hubPanel').hidden)return;if(draft){status('Bekræft eller annullér objektkladden før logik.');return;}cancelWorldShape();
 resetCanvasInput();clearInput();setDrawer(null);logicDraft=clone(world.logic||[]);$('logicError').textContent='';$('logicOverlay').hidden=false;renderLogic();$('logicCancel').focus();
}
function closeLogic(){logicDraft=null;$('logicOverlay').hidden=true;}
$('openLogic').onclick=openLogic;$('quickLogic').onclick=openLogic;$('logicCancel').onclick=closeLogic;
$('logicAdd').onclick=()=>{if(logicDraft&&logicDraft.length<L.LIMIT){logicDraft.push(L.rule({id:O.newId()}));renderLogic();}};
$('wfLogicPresetAdd').onclick=()=>{const preset=L.PRESETS[$('wfLogicPreset').value];if(logicDraft&&preset&&logicDraft.length<L.LIMIT){logicDraft.push(L.rule({...preset,id:O.newId()}));renderLogic();$('logicList').lastElementChild?.scrollIntoView({block:'nearest'});}};
$('logicSave').onclick=()=>{
 if(!logicDraft||mode!=='build')return;
 try{const next=L.normalize(logicDraft),bad=next.filter(r=>r.enabled&&logicRuleIssue(r,next));
  if(bad.length){$('logicError').textContent='Ret '+bad.length+' ugyldige aktive forbindelser, eller slå dem fra.';return;}
  if(JSON.stringify(next)!==JSON.stringify(world.logic)){remember();world.logic=next;changed('Logik gemt · '+next.length+' forbindelser');}
  closeLogic();
 }catch(e){$('logicError').textContent=e.message;}
};
let levelLoading=null;
function stopLevelLoading(){levelLoading=null;$('wfLevelLoading').hidden=true;engine?.endLevel?.();}
function startLevelLoading(kind=mode){stopAmbient();$('wfWeatherCanvas').hidden=true;levelLoading={started:performance.now(),finalFrame:false,kind};const builder=kind==='build';$('wfLevelName').textContent=(builder?'Indlæser Builder · ':portalTransition?'Rejser til · ':'Indlæser eventyr · ')+world.name;$('wfLevelLoading').setAttribute('aria-label',builder?'Indlæser Builder':'Indlæser eventyr');$('wfLevelCancel').textContent=builder?'Tilbage til spilcenter':studioRun?'Tilbage til Studio':'Tilbage til Builder';$('wfLevelProgress').value=0;$('wfLevelDetail').textContent=builder?'Klargør terræn, objekter og værktøjer…':'Forbereder bane og grafik…';$('wfLevelLoading').hidden=false;engine?.beginLevel?.(SW.preload(world.placed),()=>{previewSignature='';rebuild(true);});}
function tickLevelLoading(now){if(!levelLoading)return;const s=engine?.levelStatus?.()||{total:0,done:0,failed:[],ready:true};const h=engine?.heroLoadStatus?.();const builder=levelLoading.kind==='build';const waitHero=!builder&&!!engine&&world.hero!=='builder'&&h?.status==='loading';const waitWeapon=!builder&&!!engine&&world.hero!=='builder'&&h?.status==='ready'&&Object.values(h.weapons||{}).includes('loading');const heroDone=!waitHero&&!waitWeapon;const total=s.total+(!builder&&engine?1:0)+1,done=s.done+(!builder&&engine&&heroDone?1:0);$('wfLevelProgress').value=done/total;$('wfLevelDetail').textContent=now-levelLoading.started>25000?(builder?'Indlæsningen tager længere tid. Du kan vende tilbage til spilcenter.':'Indlæsningen tager længere tid. Du kan vende tilbage til Builder.'):`${s.done} / ${s.total} asset-typer · ${!heroDone?'karakter og våben indlæses':s.failed.length?s.failed.length+' med reservegrafik':'klargør grafik'}`;if(!s.ready||!heroDone){levelLoading.finalFrame=false;return;}if(!builder&&!flat&&SW.preload(world.placed).some(o=>o.obj==='enemy'&&E.config(o.enemy).type==='slime')&&!engine?.hasSlime?.()){$('wfLevelDetail').textContent='Slimmonster #201 kunne ikke indlæses. '+(window.WFSlime201Status?.detail||'3D-model ikke tilgængelig i denne grafiktilstand.')+' Vend tilbage til Builder eller genindlæs siden.';levelLoading.finalFrame=false;return;}if(!builder&&!flat&&world.placed.some(o=>o.obj==='crystal')&&!engine?.hasAsset('crystal')){$('wfLevelDetail').textContent='Krystallen kunne ikke indlæses. '+(window.WF3CrystalStatus?.detail||'3D-model ikke tilgængelig i denne grafiktilstand.')+' Vend tilbage til Builder og kontrollér GLB.';levelLoading.finalFrame=false;return;}if(!levelLoading.finalFrame){rebuild(true);levelLoading.finalFrame=true;return;}$('wfLevelProgress').value=1;if(builder)stopLevelLoading();else{levelLoading=null;$('wfLevelLoading').hidden=true;}portalTransition=null;clearInput();last=performance.now();canvas.focus({preventScroll:true});}
$('wfLevelCancel').onclick=()=>{if(levelLoading?.kind==='build'){stopLevelLoading();openHub('home');}else if(studioRun)endStudioTest();else setMode('build');};
function setMode(m){if(progressionBusy)return;nearPortal=null;portalScanAt=-Infinity;$('wfPortalUse').hidden=true;if(m==='build'){portalArrival=null;portalTransition=null;}cancelWorldShape();hideCompletion();stopLevelLoading();closeLogic();closeInventory();closeQuestLog();closeDialogue();finishStroke();flushRecovery(true);const returning=m==='build'&&testSession?testSession:null;if(returning){world=returning.world;currentId=returning.id;dirty=returning.dirty;tool=returning.tool;category=returning.category;editorView=returning.view;testSession=null;studioRun=null;flatGround=null;}if(m==='build'&&mode==='play'){playWorldId='';campaignRunId='';}clearObjectSelection();resetCanvasInput();closeMobileMenu();$('mobileMission').setAttribute('aria-expanded','false');document.querySelector('.hud').classList.remove('mission-open');const prevMode=mode;if(prevMode==='build'&&m==='play')editorView={yaw,pitch,zoom,panX,panZ};if(m==='play'&&studioRun){world=clone(AS.current(studioRun).world);flatGround=null;}T.setActive(world);resetDayClock();perfBoundary();mode=m;resetAdaptive();renderScale=graphicsMode==='performance'?.65:safeGraphics?(adaptiveProfile.renderStart||.80):1;applyAdaptiveTier();resetCombat();clearInput();taken.clear();channels.clear();opened.clear();rewarded=false;unlocked=false;closeHub();$('restart').hidden=m!=='play';won=false;noticePause=false;elapsed=0;health=10;checkpoint=m==='play'&&portalArrival?{...portalArrival}:{...world.spawn};if(m==='play'&&studioRun)restoreAdventureWorld();portalArrival=null;resetPlayer();if(m==='play'){yaw=V.behindHeading(player.dir);pitch=flat?.65:V.PLAY_PITCH;zoom=1;panX=panZ=0;}else if(prevMode==='play'&&editorView){applyBuilderView(editorView);}else{zoom=T.SIZE/23;panX=panZ=0;}hover=null;$('notice').hidden=true;app.classList.toggle('playing',m==='play');app.classList.toggle('creating',m==='build');setDrawer(null);$('build').classList.toggle('active',m==='build');$('play').classList.toggle('active',m==='play');$('touchControls').hidden=m!=='play';$('editorModes').hidden=m!=='build';setEditorInput('edit');$('modeTag').textContent=(m==='build'?'CREATOR MODE':testSession?'TEST MODE':'ADVENTURE MODE')+(flat?' · 2D':engine?' · 3D':' · Legacy');$('help').textContent=m==='build'?'Hold og træk for at forme · To fingre: flyt / zoom · Kamera: rotér':'Joystick/'+(menuPreferences.keyboard==='azerty'?'ZQSD':'WASD')+' · E: tal · I: rygsæk · H: drik · J: missioner · F: angreb (også i luften) · '+(menuPreferences.keyboard==='azerty'?'R':'Q')+': våben';if(m==='play'||(m==='build'&&window.WFReady))startLevelLoading(m);rebuild();sync();status((m==='play'?'Eventyret begynder!':'Klar til at bygge')+(flat?' · 2D-reservetilstand':''));syncStudioReturn();$('wfTestBar').hidden=!testSession||m!=='play';$('wfTestLabel').textContent=studioRun?'EVENTYRTEST · '+(studioRun.index+1)+' / '+studioRun.levels.length:'TEST MODE · Ingen permanent XP';$('wfTestReturn').textContent=studioRun?'Gem & tilbage til Studio':'Tilbage til builder';$('wfProgressSave').hidden=!(studioRun&&m==='play');if(returning){renderTools();const o=world.placed.find(o=>o.id===returning.selection);if(o)selectObject(o);saveLabel(dirty?'Ikke gemt · test afsluttet':'Test afsluttet · verden bevaret');if(dirty)scheduleRecovery();}if(m==='play')canvas.focus({preventScroll:true});}
let last=performance.now(),hudTime=0,renderScale=1,avgFrame=16.7,fpsCount=0,fpsStart=0,lastAdapt=0,graphicsMode='auto',renderStopped=false,lastDraw=0;
let nextDrawAt=0,lastSampleAt=null,betaSamples=[],betaError='';
const perfMonitor=PM.createMonitor();let perfPaused=false,perfLastTarget=null;
function configuredFPS(){return MX.powerFPS(safeGraphics?Math.min(30,menuPreferences.fps||30):menuPreferences.fps||60,menuPreferences.battery);}
function renderTarget(){return PO.targetFPS(configuredFPS(),idleRendering);}
window.WFPerformance314=()=>({version:'3.3.14',idle:idleRendering,target:renderTarget(),renderedFrames,skippedFrames,idleFrames,streamPasses,width:canvas.width,height:canvas.height,pixels:canvas.width*canvas.height,dynamicDrawn,dynamicSkipped});
function perfMeta(){const info=engine?.getDiagnostics?.()||{};return {mode,renderer:engine?'Three.js':flat?'2D':'WebGL',target:renderTarget(),tier:currentTier()?.name||'Manuel / editor',scale:Math.round(renderScale*100),width:canvas.width,height:canvas.height,far:cam?.far??null,calls:info.calls??null,triangles:info.triangles??null,objects:world?.placed?.length??0,visible:streamVisible,assetMiB:info.assets?.estimatedMiB??null,budgetMiB:info.assets?.budgetMiB??null,textureMiB:info.assets?.textureMiB??null,gpuTextures:info.gpuTextures??null,gpuGeometries:info.gpuGeometries??null,ktxModels:info.assets?.ktxModels?.length??null,lodCounts:info.assets?.lodCounts??null,occlusionMs:info.occlusion?.ms??null,culled:info.occlusion?.hidden??null};}
function perfBoundary(){perfMonitor.boundary(perfMeta);perfLastTarget=null;}
function updatePerfHUD(row=perfMonitor.latest()){
 const panel=$('perfHUD');panel.hidden=!menuPreferences.performanceHUD;if(panel.hidden||!row)return;
 $('perfLiveFPS').textContent=row.fps+' FPS';$('perfLiveFrame').textContent='P95 '+row.p95+' ms · CPU '+row.cpuMs+' ms';$('perfLiveRender').textContent=(row.calls??'—')+' calls · '+(row.triangles===null?'—':Math.round(row.triangles/1000)+'k')+' tri';$('perfLiveMemory').textContent=(row.assetMiB??'—')+' MiB assets · '+row.scale+' %';
 const c=perfMonitor.report().capture;$('perfLiveTest').textContent=c?.status==='running'?'Test '+Math.min(60,Math.floor(c.elapsedMs/1000))+'/60 sek.':c?.status==='complete'?'Test færdig · se Indstillinger':'';
 panel.dataset.state=row.fps>=row.target*.95?'ok':row.fps>=row.target*.80?'warn':'low';
}
const adaptiveEnabled=!!AG&&new URLSearchParams(location.search).get('adaptive')!=='off';
const adaptiveProfile=window.WFAssetProfile||{};
let adaptiveState=AG?.initialAdaptive(!!adaptiveProfile.safe,performance.now()),adaptiveSamples=[],adaptiveLastSample=null;
function adaptiveActive(){return !!engine&&AG?.activeTier(adaptiveEnabled,mode,graphicsMode,adaptiveProfile);}
function currentTier(){return adaptiveActive()?AG.qualityTier(MX.powerTier(adaptiveState.tier,menuPreferences.battery),adaptiveProfile):null;}
function resetAdaptive(now=performance.now()){
 adaptiveState=AG?.initialAdaptive(!!adaptiveProfile.safe,now);adaptiveSamples=[];adaptiveLastSample=null;
}
function applyAdaptiveTier(){
 const tier=currentTier();
 if(tier)renderScale=tier.scale;
 engine?.setAdaptiveQuality(tier,menuPreferences.environment==='auto');
 if(engine)engine.setShadows(M.effectiveShadows(menuPreferences,adaptiveProfile.low)&&(!tier||menuPreferences.shadows!=='auto'||tier.autoShadows));
}
function updateAdaptive(now){
 if(!adaptiveActive()||now-adaptiveState.lastCheck<2700)return;
 const summary=R.frameSummary(adaptiveSamples);if(summary.count<24)return;
 const old=adaptiveState.tier;adaptiveState=AG.stepAdaptive(adaptiveState,summary,MX.powerFPS(AG.capFPS(adaptiveProfile,menuPreferences.fps),menuPreferences.battery),now);
 adaptiveSamples=[];adaptiveLastSample=null;
 if(old!==adaptiveState.tier){applyAdaptiveTier();streamLast=-Infinity;nextDrawAt=0;lastSampleAt=null;betaSamples=[];}
}
function updatePerformance(now,ms){
 if(ms>0&&ms<250)avgFrame=avgFrame*.94+ms*.06;
 if(!fpsStart)fpsStart=now;
 if(now-fpsStart>=1000){const fps=Math.round(fpsCount*1000/(now-fpsStart)),label=fps+' FPS · '+Math.round(renderScale*100)+' %';$('fpsReadout').textContent=label;$('gameFPS').textContent=label;fpsStart=now;fpsCount=0;}
 if(idleRendering)return;
 if(adaptiveActive()){updateAdaptive(now);return;}
 if(graphicsMode==='auto'&&now-lastAdapt>2400){const prev=renderScale;renderScale=R.adaptiveRenderScale(renderScale,R.frameSummary(betaSamples.slice(-60)),coarseDevice,menuPreferences.fps);if(safeGraphics)renderScale=Math.min(window.WFAssetProfile?.renderMax||.90,renderScale);lastAdapt=now;if(renderScale!==prev){nextDrawAt=0;lastSampleAt=null;betaSamples=[];}}
}
let frameHandle=0,frameLoopReady=false,contextLost=false,restoreAttempts=0;
function scheduleFrame(){if(!frameHandle&&MX.shouldFrame({ready:frameLoopReady,hidden:document.hidden,menu:!$('hubPanel').hidden,stopped:renderStopped}))frameHandle=requestAnimationFrame(frame);}
function stopFrame(){stopAmbient();if(frameHandle)cancelAnimationFrame(frameHandle);frameHandle=0;perfBoundary();}
function resetFrameClock(){lastBuilderInput=performance.now();idleRendering=false;last=performance.now();fpsStart=0;fpsCount=0;nextDrawAt=0;lastSampleAt=null;adaptiveSamples=[];adaptiveLastSample=null;}
function frame(now){
 frameHandle=0;const started=performance.now(),ms=Math.max(0,now-last);last=now;
 if(renderStopped)return;
 if(document.hidden||!$('hubPanel').hidden){stopAmbient();fpsStart=0;fpsCount=0;nextDrawAt=0;lastSampleAt=null;adaptiveSamples=[];adaptiveLastSample=null;scheduleFrame();return;}
 try{
 const paused=!!levelLoading||!$('wfWorldSetup').hidden||(mode==='play'&&(won||noticePause||dialogSession||questOpen||inventoryOpen));const nextIdle=!paused&&PO.idleBuilder({mode,coarse:coarseDevice,graphics:graphicsMode,active:!!stroke||!!drag||canvasPointers.size>0||builderKeys.size>0||!!levelLoading,now,lastInput:lastBuilderInput,measuring:now<benchmarkUntil||menuPreferences.performanceHUD});if(nextIdle!==idleRendering){idleRendering=nextIdle;nextDrawAt=0;lastSampleAt=null;betaSamples=[];adaptiveSamples=[];adaptiveLastSample=null;fpsStart=0;fpsCount=0;}if(paused&&!perfPaused){perfBoundary();resetMovementAudio();}perfPaused=!!paused;const simStart=performance.now();if(!paused)updatePerformance(now,ms);else{fpsStart=0;fpsCount=0;lastSampleAt=null;adaptiveSamples=[];adaptiveLastSample=null;}tickDayNight(ms,paused);tickAmbient(now,paused);tickStroke(now);if(!paused&&mode==='build')tickBuilderNavigation(Math.min(.05,ms/1000));if(!paused&&mode==='play')for(const dt of R.frameSteps(ms))physics(dt);if(mode==='play'){const attackDisabled=!!levelLoading||!C.canAttack(combat,player,elapsed)||won||noticePause||!!dialogSession||questOpen||inventoryOpen,swapDisabled=P.available(bag).length<2||!!levelLoading||C.progress(combat,elapsed)>=0||won||!!dialogSession||questOpen||inventoryOpen;if($('attack').disabled!==!!attackDisabled)$('attack').disabled=!!attackDisabled;if($('weaponSwap').disabled!==!!swapDisabled)$('weaponSwap').disabled=!!swapDisabled;syncCombatHUD();}
 if(mode==='play'&&!paused&&now-hudTime>500){syncStats();hudTime=now;}
 const simCPU=performance.now()-simStart;if(!paused){const target=renderTarget();if(perfLastTarget!==null&&perfLastTarget!==target)perfBoundary();perfLastTarget=target;perfMonitor.addCPU(performance.now()-started,simCPU);}
 const preRender=performance.now();let streamCPU=0,renderCPU=0;
 const size=PO.resolution(canvas.clientWidth,canvas.clientHeight,window.devicePixelRatio||1,renderScale,graphicsMode,coarseDevice,R.resolutionFor),w=size.width,h=size.height;
 const resized=w!==canvas.width||h!==canvas.height;
 if(!R.frameAllowed(now,lastDraw,!!paused,w,h,canvas.width,canvas.height)){scheduleFrame();return;}
 const schedule=R.frameSchedule(now,nextDrawAt,PO.targetFPS(MX.powerFPS(safeGraphics?Math.min(30,menuPreferences.fps||30):menuPreferences.fps,menuPreferences.battery),idleRendering),resized);nextDrawAt=schedule.next;if(!schedule.draw){skippedFrames++;scheduleFrame();return;}renderedFrames++;if(idleRendering)idleFrames++;
 lastDraw=now;if(!paused)fpsCount++;if(resized&&!engine){canvas.width=w;canvas.height=h;}
 if(flat)drawFlat(now);else{cam=camera(now,w/h);if(engine){const streamStart=performance.now();streamFrame(cam,now);updateOcclusion(cam);streamCPU=performance.now()-streamStart;}else updateOcclusion(cam);if(engine){const renderStart=performance.now();dynamic(now);engine.draw(cam,w,h,now);renderCPU=performance.now()-renderStart;}else{gl.viewport(0,0,w,h);gl.clearColor(.61,.84,.98,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);for(let k of ['eye','R','U','F'])gl.uniform3fv(u[k],cam[k]);gl.uniform1f(u.aspect,cam.aspect);gl.uniform1f(u.focal,cam.focal);gl.uniform1f(u.opacity,1);for(const g of staticGroups)if(g.material===0)drawBuffer(staticBuf,g.count,g.start);dynamic(now);if(occlusionIds.size){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.uniform1f(u.opacity,.30);for(const g of staticGroups)if(g.material===1)drawBuffer(staticBuf,g.count,g.start);gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1f(u.opacity,1);}}}
 drawWeather(now,paused);if(levelLoading)tickLevelLoading(now);
 if(!paused){const remainder=Math.max(0,performance.now()-preRender);const row=perfMonitor.draw(now,{cpu:remainder,stream:streamCPU,render:engine?renderCPU:Math.max(0,remainder-streamCPU)},perfMeta);if(row)updatePerfHUD(row);
 const cpu=Math.max(0,performance.now()-started);if(!idleRendering&&lastSampleAt!==null&&now-lastSampleAt<=250&&now>lastSampleAt){betaSamples.push({gap:now-lastSampleAt,cpu});if(betaSamples.length>120)betaSamples.shift();}lastSampleAt=now;
 if(adaptiveActive()){if(adaptiveLastSample!==null&&now>adaptiveLastSample){adaptiveSamples.push({gap:Math.min(250,now-adaptiveLastSample),cpu});if(adaptiveSamples.length>120)adaptiveSamples.shift();}adaptiveLastSample=now;}}
 scheduleFrame();
 }catch(err){stopAmbient();stopLevelLoading();renderStopped=true;betaError='render-error';perfMonitor.event('render-error');perfBoundary();console.error('WorldForge render error',err);clearInput();try{finishStroke();}catch{}flushRecovery();$('bootWarning').hidden=false;$('bootError').textContent='Grafikfejl: '+String(err.message||err)+'. Prøv reservetilstand nedenfor.';}
}

// Continuous, time-based brush with one undo snapshot per gesture.
let drag=null,stroke=null,pinch=null,gestureLock=false;
let builderDragMode='pan';const builderKeys=new Map();
const canvasPointers=new Map();
function setEditorInput(value){
  if(value!==editorInput)resetCanvasInput();
  editorInput=value;hover=null;previewSignature='';
  $('editInput').classList.toggle('active',value==='edit');$('cameraInput').classList.toggle('active',value==='camera');
  $('editInput').setAttribute('aria-pressed',String(value==='edit'));$('cameraInput').setAttribute('aria-pressed',String(value==='camera'));if(world)syncObjectPanel();
}
$('editInput').onclick=()=>setEditorInput('edit');$('cameraInput').onclick=()=>setEditorInput('camera');
function stamp(hit){
  if(!stroke||!hit)return false;
  const changed=applyBrush(hit,stroke.settings);
  if(changed){stroke.changed=true;stroke.pending=true;flatGround=null;buildUntil=performance.now()+360;}
  return changed;
}
function refreshStroke(now,force=false){
  if(!stroke||!stroke.pending||(!force&&now-stroke.lastRefresh<90))return;
  stroke.lastRefresh=now;stroke.pending=false;
  if(engine){
    engine.setDressingVisible(false);
    if(TT.paintKind(T,stroke.settings.kind)){engine.setPaint(T.paintBuffers(world));if(CHUNK_RENDER){chunkPaint=world.terrain.paint.slice();chunkEnvDirty=true;}}
    else if(CHUNK_RENDER)refreshChunkTerrain();else engine.setTerrain(T.makeMesh(world,false));
  }else if(!flat)rebuild();
}
function beginStroke(hit,id,delayed=false){
  if(!hit)return;
  // Save the before-state once; a cancelled/no-op gesture leaves history unchanged.
  stroke={id,settings:brushSettings(hit),hit,lastHit:hit,before:snapshot(),changed:false,pending:false,lastTick:performance.now(),lastRefresh:-Infinity,initial:hit,started:!delayed};
  hover=hit;if(!delayed){stamp(hit);refreshStroke(performance.now());}
}
function startDelayedStroke(){if(!stroke||stroke.started)return;stroke.started=true;stamp(stroke.initial);if(stroke.hit&&stroke.settings.mode!=='stamp'){for(const p of TT.points(stroke.initial,stroke.hit,stroke.settings.radius,stroke.settings.spacing))stamp(p);stroke.lastHit=stroke.hit;}stroke.lastTick=performance.now();}
function moveStroke(hit){
  if(!stroke)return;
  stroke.hit=hit;hover=hit;if(!stroke.started||stroke.settings.mode==='stamp')return;
  if(!hit){stroke.lastHit=null;return;}
  const points=TT.points(stroke.lastHit,hit,stroke.settings.radius,stroke.settings.spacing);
  for(const p of points)stamp(p);
  if(points.length){stroke.lastHit=hit;stroke.lastTick=performance.now();}
  refreshStroke(performance.now());
}
function tickStroke(now){
  if(!stroke)return;
  if(!stroke.started){if(now-stroke.lastTick<180)return;startDelayedStroke();}
  if(stroke.settings.mode!=='stamp'&&stroke.hit&&now-stroke.lastTick>=65){stamp(stroke.hit);stroke.lastTick=now;stroke.lastHit=stroke.hit;}
  refreshStroke(now);
}
function finishStroke(){
  if(!stroke)return;
  const done=stroke;stroke=null;
  if(done.changed){history.push(done.before);while(history.length>window.WFExpansionMath.historyLimit(world))history.shift();future=[];markDirty();changed('Penselstrøg gemt · kan fortrydes');}
}
function resetCanvasInput(){finishStroke();builderKeys.clear();drag=null;pinch=null;gestureLock=false;const ids=[...canvasPointers.keys()];canvasPointers.clear();for(const id of ids)try{if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}catch{}hover=null;}
function builderView(){return {yaw,pitch,zoom,panX,panZ};}
function applyBuilderView(v){({yaw,pitch,zoom,panX,panZ}=BN.normalize(v));hover=null;}
function builderBox(){return canvas.getBoundingClientRect();}
function builderCenter(){const r=builderBox();return {x:r.left+r.width/2,y:r.top+r.height/2};}
function panCamera(from,to){if(mode!=='build')return;const v=builderView();applyBuilderView(BN.anchor(v,v,from,to,builderBox(),!!flat));}
function builderZoom(factor,point=builderCenter()){const v=builderView();applyBuilderView(BN.anchor(v,{...v,zoom:v.zoom*factor},point,point,builderBox(),!!flat));}
function builderAllowed(){return $('wfWorldSetup').hidden&&mode==='build'&&$('hubPanel').hidden&&!logicDraft&&!levelLoading&&!renderStopped&&!backupBusy&&$('notice').hidden;}
function builderAction(action){if(!builderAllowed())return false;resetCanvasInput();const v=builderView();
 switch(action){
 case 'pan':builderDragMode='pan';setEditorInput('camera');break;
 case 'orbit':builderDragMode='orbit';setEditorInput('camera');break;
 case 'zoomIn':builderZoom(.82);break;
 case 'zoomOut':builderZoom(1/.82);break;
 case 'left':applyBuilderView({...v,yaw:v.yaw-Math.PI/6});break;
 case 'right':applyBuilderView({...v,yaw:v.yaw+Math.PI/6});break;
 case 'top':applyBuilderView({...v,pitch:1.52});break;
 case 'focus':{const o=draft||selection();if(o){applyBuilderView({...v,panX:o.x,panZ:o.z,zoom:clamp(.19*(Number(o.scale)||1),.18,.75)});}else applyBuilderView({...v,panX:0,panZ:0,zoom:.85*T.SIZE/23});break;}
 case 'reset':applyBuilderView({yaw:.65,pitch:.65,zoom:T.SIZE/23,panX:0,panZ:0});break;
 default:return false;
 }return true;}
function tickBuilderNavigation(dt){if(!builderAllowed()||!builderKeys.size||canvasPointers.size)return;const keys=new Set(builderKeys.values()),x=Number(keys.has('right'))-Number(keys.has('left')),z=Number(keys.has('down'))-Number(keys.has('up'));if(x||z)applyBuilderView(BN.panKeys(builderView(),x,z,dt));}
window.WFBuilderNavigation={action:builderAction,state:()=>({dragMode:builderDragMode,zoom,pitch,yaw,selected:!!(draft||selection()),active:editorInput==='camera'})};

function pair(){return BN.pair([...canvasPointers].map(([id,p])=>({...p,id})));}
for(const name of ['pointerdown','pointermove','wheel','keydown'])window.addEventListener(name,()=>{if(mode==='build')lastBuilderInput=performance.now();},{capture:true,passive:true});
canvas.addEventListener('contextmenu',ev=>ev.preventDefault());
canvas.addEventListener('pointerdown',ev=>{if(!$('wfWorldSetup').hidden)return;
  if(!CP.validPointer(ev.button,ev.pointerType)||renderStopped||backupBusy)return;
  if(!$('hubPanel').hidden||logicDraft||levelLoading||mode==='play'&&(won||noticePause||dialogSession||questOpen||inventoryOpen))return;
  ev.preventDefault();try{canvas.setPointerCapture(ev.pointerId)}catch{}
  canvasPointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
  if(canvasPointers.size>=2){finishStroke();drag=null;pinch=pair();gestureLock=true;hover=null;return;}
  if(gestureLock)return;
  const orbit=mode==='play'||editorInput==='camera'||ev.button===2||ev.button===1||ev.shiftKey;
  if(mode==='build'&&!orbit&&!worldShapeActive&&isTerrainTool()){beginStroke(pick(ev),ev.pointerId,ev.pointerType==='touch');return;}
  drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,lastX:ev.clientX,lastY:ev.clientY,moved:false,orbit,pan:mode==='build'&&(ev.button===1||ev.shiftKey||editorInput==='camera'&&builderDragMode==='pan'&&ev.button!==2)};
});
canvas.addEventListener('pointermove',ev=>{
  if(canvasPointers.has(ev.pointerId))canvasPointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
  if(gestureLock){const next=pair();if(next&&pinch){if(mode==='build')applyBuilderView(BN.gesture(builderView(),pinch,next,builderBox(),!!flat));else{zoom=cameraZoom(zoom*pinch.d/next.d);const delta=flat?M.cameraDelta(next.x-pinch.x,next.y-pinch.y,menuPreferences,true):V.orbitInput(next.x-pinch.x,next.y-pinch.y,menuPreferences,true);yaw+=delta.yaw;pitch=cameraPitch(pitch+delta.pitch);}}pinch=next;return;}
  if(stroke&&stroke.id===ev.pointerId){ev.preventDefault();moveStroke(pick(ev));return;}
  if(drag&&drag.id===ev.pointerId){
    if(Math.hypot(ev.clientX-drag.x,ev.clientY-drag.y)>5)drag.moved=true;
    if(drag.moved&&drag.orbit){if(drag.pan)panCamera({x:drag.lastX,y:drag.lastY},{x:ev.clientX,y:ev.clientY});else{const delta=mode==='play'&&!flat?V.orbitInput(ev.clientX-drag.lastX,ev.clientY-drag.lastY,menuPreferences):M.cameraDelta(ev.clientX-drag.lastX,ev.clientY-drag.lastY,menuPreferences);yaw+=delta.yaw;pitch=cameraPitch(pitch+delta.pitch);}hover=null;}
    drag.lastX=ev.clientX;drag.lastY=ev.clientY;
  }else if(mode==='build'&&editorInput==='edit')hover=pick(ev);
});
function endPointer(ev,cancel){
  if(!canvasPointers.has(ev.pointerId))return;
  canvasPointers.delete(ev.pointerId);
  if(stroke&&stroke.id===ev.pointerId){if(!cancel){startDelayedStroke();moveStroke(pick(ev));}finishStroke();}
  if(drag&&drag.id===ev.pointerId){if(!cancel&&!drag.orbit&&!drag.moved&&!gestureLock){const hit=pick(ev);hover=hit;edit(hit);}drag=null;}
  if(gestureLock){pinch=pair();if(canvasPointers.size===0)gestureLock=false;}
}
canvas.addEventListener('pointerup',e=>endPointer(e,false));
for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>endPointer(e,true));
// Some browsers fail pointer capture when leaving the canvas; release without placing an object.
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{if(canvasPointers.has(e.pointerId))endPointer(e,true);});
canvas.addEventListener('pointerleave',()=>{if(!stroke)hover=null;});
canvas.addEventListener('wheel',e=>{e.preventDefault();if(mode==='build'){if(builderAllowed()){const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);builderZoom(Math.exp(clamp(delta,-400,400)*.0015),{x:e.clientX,y:e.clientY});}return;}zoom=cameraZoom(zoom+Math.sign(e.deltaY)*.10);if(mode==='play'&&!flat)manualZoomUntil=performance.now()+450;},{passive:false});
window.addEventListener('blur',resetCanvasInput);
window.addEventListener('keydown',e=>{if(!builderAllowed()||e.ctrlKey||e.altKey||e.metaKey||CP.editingTarget(e.target?.tagName,e.target?.isContentEditable))return;const key=e.key.toLowerCase(),direction=({arrowup:'up',arrowdown:'down',arrowleft:'left',arrowright:'right'})[key]||M.movementKey(e.key,menuPreferences.keyboard);if(direction){e.preventDefault();builderKeys.set(e.code||e.key,direction);return;}const action=({q:'left',e:'right','+':'zoomIn','=':'zoomIn','-':'zoomOut',f:'focus',home:'reset',t:'top'})[key];if(action){e.preventDefault();if(!e.repeat)builderAction(action);}else if(key==='c'){e.preventDefault();if(!e.repeat)setEditorInput(editorInput==='camera'?'edit':'camera');}});
window.addEventListener('keyup',e=>builderKeys.delete(e.code||e.key));
document.addEventListener('focusin',e=>{if(/^(INPUT|SELECT|TEXTAREA|BUTTON|A)$/.test(e.target?.tagName||''))builderKeys.clear();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){resetCanvasInput();resetMovementAudio();}});

const moveKey=e=>M.movementKey(e.key,menuPreferences.keyboard);
window.addEventListener('keydown',e=>{
 const action=M.actionKey(e.key,menuPreferences.keyboard);
 if(inventoryOpen){if(action==='settings'||action==='inventory'){e.preventDefault();closeInventory();syncQuestHUD();syncInventoryHUD();}return;}
 if(questOpen){if(action==='settings'||action==='quests'){e.preventDefault();closeQuestLog();syncQuestHUD();}return;}
 if(dialogSession){if(action==='settings'){e.preventDefault();closeDialogue();}return;}
 if(/^(INPUT|SELECT|TEXTAREA|BUTTON|A)$/.test(e.target?.tagName||'')||e.target?.isContentEditable||mode!=='play'||won||noticePause||!$('hubPanel').hidden||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.key.toLowerCase()==='p'&&!e.repeat&&!levelLoading){e.preventDefault();usePortal();return;}
 const direction=moveKey(e);
 if(direction){e.preventDefault();pressedMovement.set(e.code||e.key,direction);held=M.heldDirections(pressedMovement);return;}
 if(!action)return;e.preventDefault();if(e.repeat)return;
 const handler={inventory:toggleInventory,potion:drinkPotion,quests:toggleQuestLog,talk,jump,attack,weapon:swapWeapon,settings:()=>openHub('settings')}[action];handler?.();
});
window.addEventListener('keyup',e=>{pressedMovement.delete(e.code||e.key);held=M.heldDirections(pressedMovement);});
window.addEventListener('blur',clearInput);$('jump').onpointerdown=e=>{e.preventDefault();jump();};$('jump').onclick=e=>{if(e.detail===0)jump();};$('attack').onpointerdown=e=>{e.preventDefault();attack();};$('attack').onclick=e=>{if(e.detail===0)attack();};$('weaponSwap').onclick=swapWeapon;for(const [id,k] of [['wfFists','fists'],['wfSword','sword'],['wfHammer','hammer']])$(id).onclick=()=>chooseWeapon(k);$('build').onclick=()=>setMode('build');$('play').onclick=()=>startBuilderTest();$('rotL').onclick=()=>yaw-=Math.PI/6;$('rotR').onclick=()=>yaw+=Math.PI/6;$('zoomIn').onclick=()=>{if(mode==='build')builderAction('zoomIn');else zoom=cameraZoom(zoom-.13);};$('zoomOut').onclick=()=>{if(mode==='build')builderAction('zoomOut');else zoom=cameraZoom(zoom+.13);};$('home').onclick=()=>{yaw=mode==='play'?V.behindHeading(player.dir):.65;pitch=mode==='play'&&!flat?V.PLAY_PITCH:.65;zoom=1;panX=panZ=0;resetFollow();};$('brush').oninput=e=>terrainAction('radius',Number(e.target.value));$('strength').oninput=e=>terrainAction('strength',Number(e.target.value)/100);$('softness').oninput=e=>terrainAction('soft',Number(e.target.value)/100);$('undo').onclick=()=>{finishStroke();if(history.length&&mode==='build'){future.push(snapshot());restoreSnapshot(history.pop());markDirty();changed('Ændring fortrudt');}};$('redo').onclick=()=>{finishStroke();if(future.length&&mode==='build'){history.push(snapshot());restoreSnapshot(future.pop());markDirty();changed('Ændring gentaget');}};
for(const [id,prop] of [['worldname','name'],['mission','mission'],['hero','hero'],['outfit','outfit'],['skin','skin'],['hair','hair'],['hat','hat']])$(id).onchange=e=>{remember();world[prop]=e.target.value.trim()||'Min verden';if(prop==='hero'){world.outfit=world.hero==='builder'?'purple':'blue';world.hair=world.hero==='builder'?'pink':'brown';}sync();scheduleRecovery();};
$('heroScale').onchange=ev=>{finishStroke();remember();world.heroScale=S.heroScale(ev.target.value);sync();scheduleRecovery();status('Karakterstørrelse opdateret');};
function replace(w,s){studioEditing=null;syncStudioReturn();if(testSession)setMode('build');closeLogic();const next=validate(w);finishStroke();flushRecovery(true);clearObjectSelection();remember();currentId='';playWorldId='';campaignRunId='';world=next;dirty=false;flatGround=null;setMode('build');saveLabel('Ikke gemt i bibliotek');status(s);}
$('newworld').onclick=()=>openWorldSetup('normal');$('demo').onclick=()=>{if(saving){status('En verden er ved at blive gemt.');return;}if(allowReplace()&&confirm('Gendan demonstrationsverdenen? Du kan fortryde ændringen.')){replace(freshDemo(),'Demo gendannet');markDirty();scheduleRecovery();}};$('save').onclick=saveWorld;$('export').onclick=()=>{finishStroke();const blob=new Blob([JSON.stringify(world,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(world.name.replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')||'worldforge')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);status('Verden eksporteret.');};$('import').onclick=()=>{if(!saving)$('file').click();else status('En verden er ved at blive gemt.');};let importRequest=0;$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;finishStroke();const request=++importRequest,rev=revision;try{if(f.size>3000000)throw Error('Filen er for stor.');const imported=validate(JSON.parse(await f.text()));if(!R.importStillCurrent(request,importRequest,revision,rev))throw Error('Verden er ændret under import. Vælg filen igen.');if(!allowReplace())return;replace(imported,'Verden importeret.');markDirty();scheduleRecovery();}catch(err){if(request===importRequest)status('Importfejl: '+err.message);}};
$('noticeClose').onclick=()=>{$('notice').hidden=true;};$('toggleTools').onclick=()=>toggleDrawer('library');$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.querySelector('.stage').requestFullscreen)await document.querySelector('.stage').requestFullscreen();else status('Fuld skærm understøttes ikke i denne browser.');}catch(e){status('Fuld skærm kunne ikke aktiveres.');}};window.addEventListener('beforeunload',e=>{if(dirty){flushRecovery(true);e.preventDefault();e.returnValue='';}});
// Local game hub, progression and multi-world storage.
// Storage is initialized by bootstrap before game.js runs.
let profile=M.normalizeProfile(storage.get('wf-profile',{xp:0,completed:{}})),library=storage.get('wf-library',[]);if(!Array.isArray(library))library=[];
function saveProfile(){return storage.write({'wf-profile':profile}).then(ok=>{if(!ok)status('Profilen kunne ikke gemmes lokalt.');return ok;});}
function refreshAchievements(){const result=M.evaluateAchievements(profile,campaigns,library.length);profile=result.profile;return result;}
function achievementMessage(list){return list?.length?' · Præstation: '+list.map(a=>a.name).join(', '):'';}
function award(){if(rewarded)return {xp:0,record:false,levelUp:false,level:1+Math.floor(profile.xp/250)};rewarded=true;if(testSession)return {xp:0,record:false,levelUp:false,level:1+Math.floor(profile.xp/250),newly:[],bankGold:0,weaponUnlocks:[]};
 const result=M.completeRun(profile,{id:R.runIdentity(playWorldId,currentId,world.name),title:world.name,seconds:elapsed,crystals:taken.size,at:Date.now()});
 const earned=activeWeaponRules.mode==='local'?{profile:result.profile,gold:0,unlocked:[]}:P.complete(result.profile,campaigns,campaignRunId,bag.gold);profile=earned.profile;const unlocked=refreshAchievements();void saveProfile();return {...result,newly:unlocked.newly,bankGold:earned.gold,weaponUnlocks:earned.unlocked};
}
async function saveWorld(){
 if(saving||backupBusy||mode!=='build')return;if(draft){status('Bekræft eller annullér objektkladden før gem.');return;}
 finishStroke();clearTimeout(autoTimer);autoTimer=null;autoFirst=null;autoPending=false;
 const id=currentId||globalThis.crypto?.randomUUID?.()||'w'+Date.now(),rev=revision;
 if(!library.some(v=>v.id===id)&&library.length>=30){status('Biblioteket har 30 verdener. Eksportér eller slet en verden før du gemmer en ny.');scheduleRecovery();return;}
 currentId=id;saving=true;$('save').disabled=$('quickSave').disabled=true;saveLabel('Gemmer…');
 const previous=library.find(v=>v.id===id),next=M.upsertWorld(library,id,clone(world),Date.now()),item=next[0];
 const backups=previous&&dirty?SV.add(restorePoints(),SV.record(previous.world,id,'Før gem',O.newId())):restorePoints();
 const ok=await storage.write({'wf-library':next,'worldforge-v1-current':item.world,'wf-current-id':id,'wf-recovery':null,'wf-restore-points':backups});
 saving=false;$('save').disabled=$('quickSave').disabled=false;
 if(ok){library=next;renderRestorePoints();if(SV.savedRevision(rev,revision)){dirty=false;saveLabel('Gemt · '+storage.backend);}const unlocked=refreshAchievements();if(unlocked.changed)void saveProfile();status('Verden gemt i Mine verdener.'+achievementMessage(unlocked.newly));}
 else{if(!dirty)markDirty();saveLabel('Kunne ikke gemme');status('Lagring mislykkedes – eksportér som JSON.');}
 if(dirty)scheduleRecovery();syncStudioReturn();return ok&&!dirty;
}
function campaignWorld(id){if(A.ADVENTURES.some(a=>a[0]===id))return validate(A.buildAdventure(id));let w=baseWorld(id==='emerald');if(id==='emerald')return freshDemo();const t=(x,z)=>w.cells[idx(x,z)],o=(x,z,obj,ch=1)=>{Object.assign(t(x,z),{obj,channel:ch})};w.spawn={x:-8,z:0};if(id==='temple'){w.name='The Lost Temple';w.mission='switches';for(let z=-H;z<=H;z++)for(let x=-H;x<=H;x++){let q=t(x,z);q.ground=Math.abs(z)>6?'water':'sand';if(z===-3||z===3)q.ground='stone';if(x%4===0&&Math.abs(z)===2)o(x,z,'arch');}for(let x=-5;x<=5;x+=2){o(x,2,'torch');o(x,-2,'rock');}o(-5,0,'switch',1);o(-2,0,'gate',1);o(0,0,'checkpoint');o(2,1,'switch',2);o(4,0,'gate',2);o(6,-1,'spikes');o(8,0,'goal');const level=validate(w),sw=level.placed.find(o=>o.obj==='switch'&&o.channel===2),gate=level.placed.find(o=>o.obj==='gate'&&o.channel===2);if(sw&&gate)level.logic=L.normalize([{id:'temple-gate',title:'Den forsinkede port',event:'switch',source:sw.id,delay:1.5,action:'openGate',target:gate.id},{id:'temple-message',title:'Portens varsel',event:'switch',source:sw.id,action:'message',message:'Den gamle port åbner om et øjeblik…'}]);return level;}else if(id==='sky'){w.name='Skyline Sprint';w.mission='time';for(let z=-H;z<=H;z++)for(let x=-H;x<=H;x++){let q=t(x,z);q.ground=Math.abs(z)>2?'water':'grass';q.h=0;}for(let x=-6;x<=6;x+=3){o(x,0,'block');o(x,1,'flower');o(x,-1,'spring');}o(-3,1,'checkpoint');o(8,0,'goal');}else{w.name='Crystal Valley';w.mission='collect';for(let x=-8;x<=8;x++)for(let z=-7;z<=7;z++)if(Math.abs(z)>2&&Math.abs(Math.sin(x*2+z))>.86)o(x,z,'pine');for(let [x,z] of [[-5,0],[-1,-1],[2,1],[5,0],[7,2]])o(x,z,'crystal');o(-2,0,'checkpoint');o(1,2,'enemy');o(3,-1,'chest');o(8,0,'goal');const level=validate(w);level.bothWeapons=false;const chest=level.placed.find(o=>o.obj==='chest');if(chest)chest.loot=I.loot({gold:35,potion:2,shield:2,weapon:'hammer'});const early=O.clean({id:'valley-supply',obj:'loot',x:-6,z:-1.25,rotation:0,scale:1,loot:{gold:8,potion:1}});if(!O.placement(level,early,(x,z)=>T.heightAt(level,x,z),WATER))level.placed.push(early);for(const [id,type,x,z,behavior] of [['valley-hunter','hunter',-3,1.8,'patrol'],['valley-guardian','guardian',6,-1.5,'guard']]){const e=O.clean({id,obj:'enemy',x,z,rotation:0,scale:1,channel:1,enemy:{type,behavior}});if(!O.placement(level,e,(x,z)=>T.heightAt(level,x,z),WATER)&&!level.placed.some(q=>O.contains(q,x,z,.2)))level.placed.push(e);}const guide=O.clean({id:'valley-guide',obj:'npc',x:-7,z:.85,rotation:180,scale:1,channel:1,npc:{name:'Elias',look:'guide',quest:{enabled:true,kind:'main',type:'collect',title:'Dalen vågner',description:'Find to krystaller i dalen, og vend tilbage til mig. Derefter kan du fortsætte mod flaget.',count:2,xp:50,loot:{gold:20,potion:1}},greeting:'Velkommen til Crystal Valley! Er du klar til et eventyr?',choiceA:'Hvor finder jeg krystallerne?',replyA:'Følg dalen mod øst. Find alle fem krystaller, og gå til det røde flag.',choiceB:'Hvad med fjenderne?',replyB:'Skovjægeren er hurtig, men stenvogteren er langsom. Hold afstand, når du ser den orange angrebsmarkering.'}});if(!O.placement(level,guide,(x,z)=>T.heightAt(level,x,z),WATER))level.placed.push(guide);const cp=level.placed.find(o=>o.obj==='checkpoint');const ranger=O.clean({id:'valley-ranger',obj:'npc',x:-5.5,z:1.55,rotation:180,scale:1,channel:1,npc:{name:'Freya',look:'ranger',greeting:'Kan du hjælpe mig med at undersøge den gamle lejr?',quest:{enabled:true,kind:'side',type:'visit',title:'Den gamle lejr',description:'Besøg dalens checkpoint og vend tilbage til mig.',target:cp?.id||'',xp:25,loot:{gold:15,shield:1}}}});if(cp&&!O.placement(level,ranger,(x,z)=>T.heightAt(level,x,z),WATER))level.placed.push(ranger);if(level.placed.some(o=>o.id==='valley-guide')&&level.placed.some(o=>o.id==='valley-guardian'))level.logic=L.normalize([{id:'valley-guardian-awake',title:'Vogteren vågner',event:'quest',source:'valley-guide',action:'activateEnemy',target:'valley-guardian'},{id:'valley-guardian-message',title:'Vogterens varsel',event:'quest',source:'valley-guide',action:'message',message:'Stenvogteren er vågnet i den østlige del af dalen!'}]);return level;}return w;}
const campaigns=[['emerald','The Emerald Isles','Udforsk · 5 krystaller','🌴'],['temple','The Lost Temple','Gåder · 2 kontaktkanaler','🏛'],['sky','Skyline Sprint','Tidsløb · 60 sekunder','⏱'],['valley','Crystal Valley','Eventyr · 5 krystaller · NPC-missioner','💎'],...A.ADVENTURES];

function hideCompletion(){const panel=$('wfCompletion');if(panel)panel.hidden=true;}
function showCompletion(success,result={}){
 $('wfPortalUse').hidden=true;if(studioRun&&success)AS.markComplete(studioRun,elapsed);
 const panel=$('wfCompletion'),c=window.WFCompletion.completionChoices(campaigns,campaignRunId,success);
 $('notice').hidden=true;closeMobileMenu();clearInput();$('talkButton').hidden=true;
 $('wfCompletionTitle').textContent=success?(testSession?'Spiltest gennemført!':'Bane gennemført!'):'Tiden er gået!';
 $('wfCompletionWorld').textContent=world.name;
 $('wfCompletionTime').textContent=window.WFCompletion.formatTime(elapsed);
 $('wfCompletionCrystals').textContent=taken.size+' / '+world.placed.filter(o=>o.obj==='crystal').length;
 $('wfCompletionGold').textContent=String(bag.gold);
 $('wfCompletionXP').textContent=success?'+'+(result.xp||0):'0';
 $('wfCompletionMedal').textContent=success?'★':'⏱';
 $('wfCompletionExtras').textContent=success?[result.bankGold?'+'+result.bankGold+' guld til våbenbutikken':'',result.weaponUnlocks?.length?'Nyt våben oplåst: '+result.weaponUnlocks.map(k=>P.CATALOG[k].name).join(', '):'',result.record?'Ny personlig rekord!':'',result.levelUp?'Niveau '+result.level+' nået!':'',result.newly?.length?'Nye præstationer: '+result.newly.map(a=>a.name).join(', '):'',c.final?'Du har gennemført den sidste bane i kampagnen!':''].filter(Boolean).join(' · '):'Prøv igen, eller vælg et andet eventyr i hovedmenuen.';
 const next=$('wfCompletionNext');next.hidden=!!testSession||!c.next;
 $('wfCompletionNextName').textContent=c.next?.title||'';
 next.onclick=c.next?()=>launchCampaign(c.next.id):null;
 $('wfCompletionReplay').onclick=restartAdventureWorld;
 $('wfCompletionHome').textContent=testSession?'Tilbage til builder':'Hovedmenu';$('wfCompletionHome').onclick=()=>{if(testSession){setMode('build');return;}hideCompletion();engine?.endLevel?.();openHub('home');if(document.fullscreenElement&&!document.fullscreenElement.contains($('hubPanel')))try{Promise.resolve(document.exitFullscreen()).catch(()=>{});}catch{}};
 if(studioRun){const run=studioRun,linked=!!run.adventure.links?.length,final=success&&(linked?PC.finalGoal(run):AS.finished(run)),n=success&&!final?AS.next(run):null;$('wfCompletionTitle').textContent=final?'Eventyr gennemført!':success?'Verden gennemført!':'Tiden er gået!';$('wfCompletionWorld').textContent=run.adventure.title+' · '+world.name+' ('+(run.index+1)+'/'+run.levels.length+')';$('wfCompletionExtras').textContent=final?(linked?'Slutverden gennemført · '+run.visited.size+' / '+run.levels.length+' verdener besøgt':'Alle '+run.levels.length+' verdener gennemført')+' · ingen permanente belønninger':success?'Fortsæt til næste verden i eventyret.':'Prøv verdenen igen.';next.hidden=!n;$('wfCompletionNextName').textContent=n?.world.name||'';next.onclick=n?()=>advanceStudioTest():null;$('wfCompletionHome').textContent='Tilbage til Studio';$('wfCompletionHome').onclick=endStudioTest;}
 panel.hidden=false;(!next.hidden?next:$('wfCompletionReplay')).focus({preventScroll:true});
}
$('wfCompletion').addEventListener('keydown',e=>{
 if(e.key!=='Tab')return;
 const buttons=[...$('wfCompletion').querySelectorAll('button:not([hidden])')],i=buttons.indexOf(document.activeElement);
 if(!buttons.length)return;
 if((e.shiftKey&&i<=0)||(!e.shiftKey&&i===buttons.length-1)){e.preventDefault();buttons[e.shiftKey?buttons.length-1:0].focus();}
});

function button(label,fn){let b=document.createElement('button');b.textContent=label;b.onclick=fn;return b;}
function card(parent,title,sub,icon,actions,meta=null){let a=document.createElement('article');a.className='worldcard';let art=document.createElement('div');art.className='worldart';art.textContent=icon;if(meta){art.classList.add('adventure-art','art-'+meta.theme);const tag=document.createElement('span');tag.className='adventure-difficulty';tag.textContent=meta.difficulty;art.append(tag);}let h=document.createElement('h4');h.textContent=title;let p=document.createElement('p');p.textContent=sub;let d=document.createElement('div');d.className='cardactions';actions.forEach(([l,f])=>d.append(button(l,f)));a.append(art,h,p,d);if(meta){const desc=document.createElement('p');desc.className='adventure-story';desc.textContent=meta.story;a.append(desc);}parent.append(a);return a;}
function closeHub(){app.classList.remove('menu-open');$('hubPanel').hidden=true;$('workspace').hidden=false;$('hub').classList.remove('active');resetFrameClock();scheduleFrame();}
const AM=window.WFAmbientMath;const savedMenu=storage.get('wf-menu-settings',{sound:true,haptics:true});
 let menuView='home',menuPreferences={...M.accessPreferences(savedMenu),...AM.preferences(savedMenu)};
const motionQuery=window.matchMedia?.('(prefers-reduced-motion: reduce)');
let audioContext=null,surfaceAudio=null,slimeAudio=null,lastSfx=0,settingsWrite=0,gaitAudio=window.WFSurfaceAudio.createGait();
let ambientAudio=null,ambientLast=-Infinity;
 function stopAmbient(){ambientLast=-Infinity;ambientAudio?.stop();}
 function tickAmbient(now,paused){
  const enabled=!paused&&!document.hidden&&$('hubPanel').hidden&&menuPreferences.sound&&menuPreferences.ambient&&menuPreferences.volume>0&&menuPreferences.ambientVolume>0&&audioContext?.state==='running'&&!!world;
  if(!enabled){if(ambientAudio?.stats().active)stopAmbient();return;}
  if(now-ambientLast<350)return;ambientLast=now;
  try{ambientAudio??=AM.createAmbientAudio(audioContext);ambientAudio.update(AM.mixProfile(world.generation?.biome,world.weather,dayMinute),menuPreferences.volume*menuPreferences.ambientVolume/10000);}catch(e){stopAmbient();ambientLast=now;}
 }
 window.WFAmbientStatus=()=>({version:'3.4.7',context:audioContext?.state||'inactive',enabled:menuPreferences.ambient,volume:menuPreferences.ambientVolume,...(ambientAudio?.stats()||{active:false,voices:0,layers:0})});
 function resetGaitAudio(){gaitAudio=window.WFSurfaceAudio.createGait();}
function resetMovementAudio(){resetGaitAudio();surfaceAudio?.stop();slimeAudio?.stop();}
function surfaceAt(p){
 let best=-Infinity,kind=null;for(const o of nearObjects(p.x,p.z)){if(!['bridge','block','platform','log'].includes(o.obj)||!O.contains(o,p.x,p.z))continue;const top=objectY(o)+o.scale*(o.obj==='bridge'?.22:o.obj==='block'?.89:o.obj==='log'?.72:platformLift(o)+.04);if(Math.abs(p.y-top)<.12&&top>best){best=top;kind=o.obj==='block'?'stone':'wood';}}
 return kind||(T.heightAt(world,p.x,p.z)<WATER-.035?'water':T.dominantMaterial(world,p.x,p.z));
}
function playSurface(kind,surface,strength=1){if(!menuPreferences.sound||!menuPreferences.volume||document.hidden||audioContext?.state!=='running')return;try{surfaceAudio??=window.WFSurfaceAudio.createSurfaceAudio(audioContext);surfaceAudio.play(kind,surface,menuPreferences.volume/100,strength);}catch(e){console.warn('Surface audio unavailable',e);}}
function playSlimeSound(kind,x,z,scale=1,key=kind,preview=false){if(!menuPreferences.sound||!menuPreferences.volume||document.hidden||audioContext?.state!=='running'||(!preview&&mode!=='play'))return false;try{slimeAudio??=window.WFSlimeAudio.createSlimeAudio(audioContext);const dx=preview?0:x-player.x,dz=preview?0:z-player.z,distance=Math.hypot(dx,dz),pan=cam?.R?(dx*cam.R[0]+dz*cam.R[2])/Math.max(1.3,distance):0;return slimeAudio.play(kind,menuPreferences.volume/100,{distance,pan,scale,key});}catch(e){return false;}}
window.WFSlimeAudioStatus=()=>({version:'3.2.5.1',context:audioContext?.state||'inactive',...(slimeAudio?.stats()||{voices:0,cached:0,played:0})});
function playHaptic(kind){if(menuPreferences.haptics&&!document.hidden&&typeof navigator.vibrate==='function'){const p=MX.hapticPattern(kind);if(p)try{navigator.vibrate(p);}catch{}}}
function armAudio(){
 if(!menuPreferences.sound||menuPreferences.volume===0)return;
 try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;if(!audioContext)audioContext=new Audio();if(audioContext.state==='suspended')void audioContext.resume().catch(()=>{});}catch{}
}
document.addEventListener('pointerdown',armAudio,{passive:true,capture:true});
document.addEventListener('keydown',armAudio,true);
const sfxNotes={jump:[[340,.09]],attack:[[175,.09]],crystal:[[660,.08],[880,.12]],damage:[[145,.12]],win:[[523,.10],[659,.10],[784,.18]],test:[[440,.12],[660,.12]]};
function playSfx(kind,force=false){
 playHaptic(kind);
 if(!menuPreferences.sound||!menuPreferences.volume||!audioContext||audioContext.state!=='running')return;
 const now=audioContext.currentTime;if(!force&&now-lastSfx<.045)return;lastSfx=now;
 let start=now;try{for(const [hz,duration] of sfxNotes[kind]||[]){const osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type='sine';osc.frequency.value=hz;gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,.12*menuPreferences.volume/100),start+.012);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);osc.connect(gain);gain.connect(audioContext.destination);osc.start(start);osc.stop(start+duration+.01);osc.onended=()=>{osc.disconnect();gain.disconnect();};start+=duration*.85;}}catch{}
}
function applyMotion(){const reduced=menuPreferences.battery||M.effectiveReducedMotion(menuPreferences,!!motionQuery?.matches);app.classList.toggle('wf-reduced-motion',reduced);if(engine)engine.setReducedMotion(reduced);}
motionQuery?.addEventListener?.('change',applyMotion);

const studioViews=[...M.VIEWS,'studio'];
function selectMenu(value){
 menuView=value==='studio'?'studio':M.view(value);
 for(const id of studioViews){$('page-'+id).hidden=id!==menuView;const nav=$('nav-'+id);nav.classList.toggle('active',id===menuView);nav.setAttribute('aria-current',id===menuView?'page':'false');}
 $('menuBreadcrumb').textContent=menuView==='studio'?'Adventure Studio':M.LABELS[menuView];$('menuHeading').textContent=menuView==='studio'?'Adventure Studio':menuView==='home'?'Dit næste eventyr':M.LABELS[menuView];
 $('menuMain').scrollTop=0;
 if(menuView==='library')renderLibrary();
 if(menuView==='adventures')renderCampaignBrowser();
 if(menuView==='profile')renderMenuProfile();
 if(menuView==='achievements')renderAchievements();
 if(menuView==='settings')renderBetaDiagnostics();
 if(menuView==='character')renderMenuCharacter();
 if(menuView==='studio')renderAdventureStudio();
}
// Adventure Studio works with saved library IDs; testing never writes campaign rewards.
function studioList(){return AS.normalizeList(storage.get('wf-custom-adventures',[]));}
function studioStatus(message,error=false){const e=$('wfStudioStatus');e.textContent=message;e.dataset.error=String(error);}
function studioConfirm(){return !studioDirty||confirm('Eventyret har ændringer, som ikke er gemt. Vil du kassere dem?');}
function newStudioDraft(){if(studioBusy||!studioConfirm())return;studioDraft=AS.normalize({id:O.newId(),title:'Mit nye eventyr',weaponRules:WR.config({mode:'local'})});studioDirty=true;renderAdventureStudio();}
function selectStudioDraft(id){if(studioBusy||!studioConfirm()){renderAdventureStudio();return;}const entry=studioList().find(a=>a.id===id);if(!entry)return;studioDraft=clone(entry);studioDirty=false;renderAdventureStudio();}
function editStudioDraft(next){if(studioBusy)return;studioDraft=AS.normalize(next);studioDirty=true;renderAdventureStudio();}
function studioReadFields(){if(!studioDraft)return null;return AS.normalize({...studioDraft,weaponRules:readWeaponFields('wfStudioWeapons','inherit'),title:$('wfStudioTitle').value,description:$('wfStudioDescription').value,difficulty:$('wfStudioDifficulty').value});}
function studioFieldChange(){if(!studioDraft||studioBusy)return;studioDraft=studioReadFields();studioDirty=true;updateStudioButtons();}
function updateStudioButtons(){const a=studioDraft,rows=studioList();const saved=a&&progressRecords().find(r=>r.id===a.id);$('wfStudioResume').disabled=studioBusy||!saved||!!AS.issue(a,library);$('wfStudioProgressStatus').textContent=saved?'Gemt test · '+new Date(saved.updated).toLocaleString('da-DK')+' · Verden '+(saved.index+1):'Ingen gemt test. Op til fem eventyrtests gemmes lokalt.';for(const id of ['wfCrossFrom','wfCrossQuest','wfCrossTo','wfCrossTarget','wfCrossAdd','wfPortalRequiresMain'])$(id).disabled=studioBusy||!a;for(const id of weaponFieldIds('wfStudioWeapons'))$(id).disabled=studioBusy||!a;for(const id of ['wfPortalFrom','wfPortalSource','wfPortalTo','wfPortalArrival','wfPortalAdd'])$(id).disabled=studioBusy||!a;for(const b of $('wfPortalLinks').querySelectorAll('button'))b.disabled=studioBusy;for(const id of ['wfStudioTitle','wfStudioDescription','wfStudioDifficulty','wfStudioWorld','wfStudioNewWorldName'])$(id).disabled=studioBusy;for(const b of $('wfStudioLevels').querySelectorAll('button'))b.disabled=studioBusy||b.dataset.locked==='true';$('wfStudioCreateWorld').disabled=studioBusy||!!MW.canCreate(a,library,rows);const full=a&&!rows.some(r=>r.id===a.id)&&rows.length>=AS.LIMIT;$('wfStudioSave').disabled=studioBusy||!a||!a.title||!!full;$('wfStudioTest').disabled=studioBusy||!a||!!AS.issue(a,library);$('wfStudioDelete').disabled=studioBusy||!a||!rows.some(r=>r.id===a.id);$('wfStudioAddWorld').disabled=studioBusy||!a||a.worlds.length>=AS.LEVEL_LIMIT||!$('wfStudioWorld').value;$('wfStudioNew').disabled=studioBusy;$('wfStudioState').textContent=studioBusy?'Gemmer…':studioDirty?'Ikke gemt':a?'Gemt lokalt':'Vælg eller opret eventyr';}
function renderAdventureStudio(){
 const rows=studioList(),list=$('wfStudioList');list.replaceChildren();$('wfStudioCount').textContent=rows.length+' / '+AS.LIMIT+' gemte eventyr';
 for(const a of rows){const b=button(a.title||'Eventyr',()=>selectStudioDraft(a.id));b.className='wf-studio-entry';b.setAttribute('aria-pressed',String(studioDraft?.id===a.id));const meta=document.createElement('small');meta.textContent=a.worlds.length+' verdener · '+({easy:'Let',normal:'Mellem',hard:'Svær'})[a.difficulty];b.append(meta);list.append(b);}
 if(!rows.length){const p=document.createElement('p');p.textContent='Ingen eventyr gemt endnu.';list.append(p);}
 const a=studioDraft;$('wfStudioEditor').hidden=!a;$('wfStudioEmpty').hidden=!!a;
 if(!a){updateStudioButtons();return;}
 $('wfStudioTitle').value=a.title;$('wfStudioDescription').value=a.description;$('wfStudioDifficulty').value=a.difficulty;syncWeaponFields('wfStudioWeapons',a.weaponRules,'inherit');
 const select=$('wfStudioWorld'),prior=select.value;select.replaceChildren();const blank=document.createElement('option');blank.value='';blank.textContent=library.length?'Vælg gemt verden':'Gem først en verden i builderen';select.append(blank);
 for(const w of library)if(!a.worlds.includes(w.id)){const o=document.createElement('option');o.value=w.id;o.textContent=w.world?.name||'Verden';select.append(o);}if([...select.options].some(o=>o.value===prior))select.value=prior;
 const levels=$('wfStudioLevels');levels.replaceChildren();
 a.worlds.forEach((id,i)=>{const entry=library.find(w=>w.id===id),row=document.createElement('article');row.className='wf-studio-level';const info=document.createElement('div'),name=document.createElement('strong'),meta=document.createElement('small');name.textContent=(i+1)+'. '+(entry?.world?.name||'Verden mangler');meta.textContent=i===0?'STARTVERDEN':entry?'Bane '+(i+1):'Mangler i bibliotek';info.append(name,meta);row.append(info);const actions=document.createElement('div');actions.className='wf-studio-level-actions';
 const up=button('↑',()=>editStudioDraft(AS.move(studioReadFields(),id,-1)));up.disabled=i===0;up.setAttribute('aria-label','Flyt verden op');
 const down=button('↓',()=>editStudioDraft(AS.move(studioReadFields(),id,1)));down.disabled=i===a.worlds.length-1;down.setAttribute('aria-label','Flyt verden ned');
 const start=button('Start her',()=>editStudioDraft(AS.startAt(studioReadFields(),id)));start.disabled=i===0;
 const remove=button('Fjern',()=>editStudioDraft(AS.remove(studioReadFields(),id)));const edit=button('Redigér',()=>editStudioWorld(id));const rename=button('Omdøb',()=>renameStudioWorld(id));const copy=button('Kopiér',()=>createStudioWorld(id));const exportBtn=button('JSON',()=>{if(entry)exportLibraryWorld(entry.world);});for(const b of [edit,rename,copy,exportBtn])b.disabled=!entry;copy.disabled=!entry||!!MW.canCreate(a,library,rows);for(const b of [up,down,start,remove,edit,rename,copy,exportBtn])b.dataset.locked=String(b.disabled);actions.append(up,down,start,edit,rename,copy,exportBtn,remove);if(entry){const detail=document.createElement('small');detail.textContent=T.sizeOf(entry.world).toLocaleString('da-DK')+' × '+T.sizeOf(entry.world).toLocaleString('da-DK')+' · '+(entry.world.placed?.length||0)+' objekter · '+({collect:'Krystaljagt',finish:'Find målet',switches:'Kontakter',time:'Tidsløb'}[entry.world.mission]||'Verden');info.append(detail);const refs=MW.references(id,rows,a);if(refs.length>1){const shared=document.createElement('small');shared.textContent='Delt med andre eventyr';info.append(shared);}}row.append(actions);levels.append(row);});
 $('wfStudioLevelCount').textContent=a.worlds.length+' / '+AS.LEVEL_LIMIT+' verdener · '+(a.links?.length?'portalruter og målflag':'spilles fra top til bund');renderPortalStudio();renderCrossQuestStudio();
 const issue=AS.issue(a,library);studioStatus(issue||'Klar til samlet spiltest.',!!issue);updateStudioButtons();
}
async function saveStudio(){
 if(studioBusy||!studioDraft)return;const a=studioReadFields(),issue=AS.issue(a,library,false)||portalStudioIssue(a);if(issue){studioStatus(issue,true);return;}
 const next=AS.upsert(studioList(),{...a,updated:Date.now()});if(!next){studioStatus('Biblioteket har plads til 20 eventyr.',true);return;}studioBusy=true;updateStudioButtons();
 const ok=await storage.write({'wf-custom-adventures':next});studioBusy=false;if(ok){studioDraft=clone(next[0]);studioDirty=false;}renderAdventureStudio();studioStatus(ok?'Eventyr gemt lokalt.':'Kunne ikke gemme eventyret.',!ok);
}
async function deleteStudio(){
 if(studioBusy||!studioDraft||!confirm('Slet eventyret? Verdenerne i biblioteket bevares.'))return;studioBusy=true;updateStudioButtons();
 const ok=await storage.write({'wf-custom-adventures':studioList().filter(a=>a.id!==studioDraft.id),'wf-adventure-progress-413':progressRecords().filter(r=>r.id!==studioDraft.id)});studioBusy=false;if(ok){studioDraft=null;studioDirty=false;}renderAdventureStudio();studioStatus(ok?'Eventyr slettet.':'Kunne ikke slette eventyret.',!ok);
}
function launchStudioTest(resume=false){
 if(studioBusy||saving||backupBusy||!studioDraft||testSession)return;const a=studioReadFields();studioDraft=a;const issue=AS.issue(a,library);if(issue){studioStatus(issue,true);return;}
 if(draft||worldShapeActive){studioStatus('Afslut objektkladde eller landskabsmarkering i builderen først.',true);return;}
 if(mode==='play'&&!won&&!confirm('Afslut det aktive eventyr og start en ny spiltest?'))return;
 let run;try{run=AS.createRun(a,library,validate);}catch(e){studioStatus('Kunne ikke åbne verden: '+e.message,true);return;}
 AP.init(run);const errors=[],warnings=[],links=run.adventure.links||[],graph=AP.graphIssue(run.adventure.missionLinks||[],run.levels);if(graph)errors.push(graph);for(const l of links){const err=PC.linkIssue(l,run.levels,portalArrivalSafe);if(err)errors.push('Portal: '+err);}if(links.length){const path=PC.reachable(run.levels,links);if(!path.end)errors.push('Slutverdenen kan ikke nås fra startverdenen.');if(path.dead.length)errors.push('En tilgængelig verden har ingen vej til slutverdenen.');}
 for(const entry of run.levels){const w=entry.world,issues=R.inspectWorld(w,{bounds:(x,z)=>T.boundsFor(w,x,z),height:(x,z)=>T.heightAt(w,x,z),water:WATER,contains:O.contains,questIssue:Q.issue,logicIssue:(r,objects)=>r.enabled?L.dependencyIssue(r,w.logic||[],objects):''});for(const i of issues){if(i.code==='goal'&&links.some(l=>l.from===entry.id)&&entry!==run.levels[run.levels.length-1])continue;(i.severity==='error'||i.code==='goal'?errors:warnings).push(w.name+': '+i.message);}}
 if(errors.length){studioStatus(errors.slice(0,3).join(' · '),true);return;}
 if(resume&&!AP.restore(run,progressRecords().find(r=>r.id===a.id))){studioStatus('Gemte fremskridt er ikke kompatible med den nuværende udgave af eventyret. Start en ny spiltest.',true);return;}
 if(warnings.length&&!confirm('Eventyret har '+warnings.length+' bemærkninger. Vil du teste alligevel?'))return;
 finishStroke();const view=mode==='build'?builderView():editorView||builderView();testSession=SV.capture(world,currentId,dirty,view,selectedId,tool,category);if(dirty)flushRecovery(true);
 studioRun=run;portalArrival=null;portalTransition=null;playWorldId='';campaignRunId='';setMode('play');
}
function advanceStudioTest(){if(progressionBusy||!studioRun||!won||!AS.next(studioRun))return;captureAdventureWorld();if(!AS.advance(studioRun))return;studioRun.visited.add(studioRun.index);setMode('play');}
function progressRecords(){return AP.list(storage.get('wf-adventure-progress-413',[]));}
async function saveAdventureProgress(exit=false){
 if(!studioRun||mode!=='play'||progressionBusy||levelLoading)return;captureAdventureWorld();progressionBusy=true;$('wfProgressSave').disabled=true;$('wfTestReturn').disabled=true;
 const run=studioRun;let ok=false;try{ok=await storage.write({'wf-adventure-progress-413':AP.upsert(progressRecords(),AP.record(run))});}catch{}progressionBusy=false;$('wfProgressSave').disabled=false;$('wfTestReturn').disabled=false;
 if(!ok){status('Fremskridt kunne ikke gemmes lokalt.');return;}if(studioRun!==run)return;status('Eventyrfremskridt gemt.');if(exit){setMode('build');openHub('studio');}
}
function endStudioTest(){if(!studioRun)return;if(levelLoading){setMode('build');openHub('studio');return;}void saveAdventureProgress(true);}
function restartAdventureWorld(){if(!studioRun){setMode('play');return;}if(levelLoading||progressionBusy)return;health=10;elapsed=0;won=false;for(const s of spawnerStates.values())s.next=0;for(const s of bossStates.values()){s.next=2.5;s.cast=null;s.flash=null;}for(const row of logic.rows)if(row.state==='pending')row.due=0;spawnedDeadAt.clear();captureAdventureWorld();setMode('play');}
$('wfProgressSave').onclick=()=>saveAdventureProgress(false);
$('wfStudioNew').onclick=newStudioDraft;$('wfStudioSave').onclick=saveStudio;$('wfStudioDelete').onclick=deleteStudio;$('wfStudioTest').onclick=()=>launchStudioTest(false);$('wfStudioResume').onclick=()=>launchStudioTest(true);
$('wfStudioAddWorld').onclick=()=>{if(!studioDraft||studioBusy)return;editStudioDraft(AS.add(studioReadFields(),$('wfStudioWorld').value));};
$('wfStudioWorld').onchange=updateStudioButtons;
for(const id of ['wfStudioTitle','wfStudioDescription','wfStudioDifficulty'])$(id).oninput=studioFieldChange;
$('wfStudioLibrary').onclick=()=>selectMenu('library');
window.WFAdventureStudio={state:()=>({adventures:clone(studioList()),draft:studioDraft?clone(studioDraft):null,dirty:studioDirty,run:studioRun?{title:studioRun.adventure.title,index:studioRun.index,total:studioRun.levels.length,completed:studioRun.completed.length}:null})};

function syncStudioReturn(){const b=$('wfStudioReturn');if(!b)return;const active=mode==='build'&&MW.editorMatches(studioEditing,currentId,studioDraft);b.hidden=!active;b.disabled=saving||backupBusy||studioBusy;b.textContent='Gem & Studio';}
async function returnStudioWorld(){if(!MW.editorMatches(studioEditing,currentId,studioDraft)||mode!=='build'||saving||backupBusy)return;if(draft||worldShapeActive){status('Afslut objektkladde eller markering før gem.');return;}const id=currentId,ok=await saveWorld();if(ok&&MW.safeReturn(id,currentId,dirty,saving,!!draft||worldShapeActive)){openHub('studio');studioStatus('Verden gemt. Eventyret er opdateret.');}else status('Kunne ikke afslutte redigering – gem og prøv igen.');}
function editStudioWorld(id){if(studioBusy||saving||backupBusy||!studioDraft||testSession)return;const entry=libraryEntry(id);if(!entry)return;
 if(draft||worldShapeActive){studioStatus('Afslut objektkladde eller markering først.',true);return;}
 if(mode==='build'&&currentId===id){studioEditing={adventureId:studioDraft.id,worldId:id};closeHub();syncStudioReturn();return;}
 if(dirty){studioStatus('Gem den aktive verden i builderen før du skifter bane.',true);return;}
 if(!allowReplace())return;try{replace(validate(entry.world),'Verden åbnet fra Adventure Studio');currentId=id;history=[];future=[];studioEditing={adventureId:studioDraft.id,worldId:id};saveLabel('Gemt i bibliotek');sync();syncStudioReturn();}catch(e){studioStatus(e.message,true);}
}
async function createStudioWorld(sourceId='',generated=null){
 if(studioBusy||saving||backupBusy||!studioDraft)return;const a=studioReadFields(),err=MW.canCreate(a,library,studioList());if(err){studioStatus(err,true);return;}
 const source=sourceId?libraryEntry(sourceId):null;if(sourceId&&!source)return;const raw=source?source.world.name.slice(0,52)+' (kopi)':generated?.name||$('wfStudioNewWorldName').value;
 if(!raw.trim()){studioStatus('Skriv et navn på den nye verden.',true);return;}
 let w;try{w=validate(source?clone(source.world):generated||baseWorld(false));w.name=M.cleanWorldName(raw);if(!source&&!generated)w.mission='finish';}catch(e){studioStatus(e.message,true);return;}
 const id=O.newId(),nextA=AS.normalize({...MW.linkedCopy(a,id,sourceId),updated:Date.now()}),nextLib=M.upsertWorld(library,id,w,Date.now()),adventures=AS.upsert(studioList(),nextA);if(!adventures){studioStatus('Eventyret kunne ikke gemmes.',true);return;}
 const invalid=AS.issue(nextA,nextLib,false);if(invalid){studioStatus(invalid,true);return;}
 studioBusy=true;saving=true;updateStudioButtons();const ok=await storage.write({'wf-library':nextLib,'wf-custom-adventures':adventures});saving=false;studioBusy=false;
 if(ok){library=nextLib;studioDraft=clone(nextA);studioDirty=false;$('wfStudioNewWorldName').value='';}
 renderAdventureStudio();studioStatus(ok?(source?'Kopi oprettet og tilføjet.':'Ny verden oprettet og tilføjet.'): 'Lagring mislykkedes – ingen ændringer gemt.',!ok);return ok?id:null;
}
async function renameStudioWorld(id){
 if(studioBusy||saving||backupBusy)return;const entry=libraryEntry(id);if(!entry)return;if(id===currentId&&(dirty||mode==='play')){studioStatus('Gem eller afslut den aktive verden først.',true);return;}
 const raw=prompt('Nyt navn på verdenen (gælder alle eventyr)',entry.world.name);if(raw===null||!raw.trim())return;const name=M.cleanWorldName(raw);if(name===entry.world.name)return;
 const w={...entry.world,name},next=M.editLibraryEntry(library,id,{world:w,updated:Date.now()}),changes={'wf-library':next};
 if(storage.get('wf-current-id','')===id){const saved=storage.get('worldforge-v1-current',null);if(saved)changes['worldforge-v1-current']={...saved,name};}
 const rec=storage.get('wf-recovery',null);if(rec?.id===id)changes['wf-recovery']={...rec,world:{...rec.world,name}};
 studioBusy=true;saving=true;updateStudioButtons();const ok=await storage.write(changes);saving=false;studioBusy=false;if(ok){library=next;if(id===currentId){world.name=name;sync();}}renderAdventureStudio();studioStatus(ok?'Verden omdøbt.':'Kunne ikke gemme navnet.',!ok);
}
$('wfStudioCreateWorld').onclick=()=>openWorldSetup('studio');$('wfStudioReturn').onclick=returnStudioWorld;
// Studio connection editor and explicit portal interaction in an isolated adventure run.
function portalLevels(a){return a.worlds.map(id=>({id,world:libraryEntry(id)?.world})).filter(e=>e.world);}
function portalArrivalSafe(w,p){return T.boundsFor(w,p.x,p.z)&&T.heightAt(w,p.x,p.z)>WATER+.04&&!w.placed.some(o=>o.obj!=='checkpoint'&&O.contains(o,p.x,p.z,.18));}
function portalStudioIssue(a){const levels=portalLevels(a);const graph=AP.graphIssue(a.missionLinks||[],levels);if(graph)return graph;for(const l of a.links||[]){const e=PC.linkIssue(l,levels,portalArrivalSafe);if(e)return 'Portal: '+e;}return '';}
function portalOptionSelect(id,items,placeholder,preferred){const s=$(id),old=preferred??s.value;s.replaceChildren();const blank=document.createElement('option');blank.value='';blank.textContent=placeholder;s.append(blank);for(const [v,t] of items){const o=document.createElement('option');o.value=v;o.textContent=t;s.append(o);}s.value=items.some(([v])=>v===old)?old:'';}
function crossQuestFields(){
 if(!studioDraft)return;const levels=portalLevels(studioDraft),choices=levels.map(l=>[l.id,l.world.name]);portalOptionSelect('wfCrossFrom',choices,'Kildeverden');portalOptionSelect('wfCrossTo',choices.filter(([id])=>id!==$('wfCrossFrom').value),'Destinationsverden');
 const missions=id=>(levels.find(l=>l.id===id)?.world.placed||[]).filter(o=>o.obj==='npc'&&o.npc?.quest?.enabled).map(o=>[o.id,o.npc.quest.title+' · '+o.npc.name]);
 portalOptionSelect('wfCrossQuest',missions($('wfCrossFrom').value),'Vælg mission');portalOptionSelect('wfCrossTarget',missions($('wfCrossTo').value),'Vælg mission');
}
function renderCrossQuestStudio(){
 crossQuestFields();const list=$('wfCrossList');list.replaceChildren();const levels=portalLevels(studioDraft),label=(id,q)=>{const l=levels.find(x=>x.id===id);return (l?.world.name||'Mangler')+' · '+(l?.world.placed.find(o=>o.id===q)?.npc?.quest?.title||'Mission mangler');};
 for(const l of studioDraft.missionLinks||[]){const row=document.createElement('article');row.className='wf-studio-level';const name=document.createElement('p');name.textContent=label(l.from,l.quest)+' → '+label(l.to,l.target);row.append(name,button('Fjern',()=>editStudioDraft({...studioReadFields(),missionLinks:studioDraft.missionLinks.filter(x=>x!==l)})));list.append(row);}
}
for(const id of ['wfCrossFrom','wfCrossTo'])$(id).onchange=crossQuestFields;
$('wfCrossAdd').onclick=()=>{if(!studioDraft||studioBusy)return;const a=studioReadFields(),l={from:$('wfCrossFrom').value,quest:$('wfCrossQuest').value,to:$('wfCrossTo').value,target:$('wfCrossTarget').value};if(!l.from||!l.quest||!l.to||!l.target||l.from===l.to)return;const links=AP.normalizeLinks([...(a.missionLinks||[]),l],a.worlds),err=AP.graphIssue(links,portalLevels(a));if(err){studioStatus(err,true);return;}editStudioDraft({...a,missionLinks:links});studioStatus('Missionsforbindelse tilføjet. Gem eventyret.');};
function portalName(o){return (o.properties?.name|| (o.obj==='portal'?'Portal':'Checkpoint'))+' ('+o.x.toFixed(1)+', '+o.z.toFixed(1)+')';}
function renderPortalFields(){if(!studioDraft)return;const levels=portalLevels(studioDraft),from=$('wfPortalFrom').value,to=$('wfPortalTo').value;portalOptionSelect('wfPortalFrom',levels.map(e=>[e.id,e.world.name]),'Vælg kildeverden');portalOptionSelect('wfPortalSource',(levels.find(e=>e.id===$('wfPortalFrom').value)?.world.placed||[]).filter(o=>o.obj==='portal').map(o=>[o.id,portalName(o)]),'Vælg portal');portalOptionSelect('wfPortalTo',levels.filter(e=>e.id!==$('wfPortalFrom').value).map(e=>[e.id,e.world.name]),'Vælg destination');portalOptionSelect('wfPortalArrival',(levels.find(e=>e.id===$('wfPortalTo').value)?.world.placed||[]).filter(o=>o.obj==='checkpoint').map(o=>[o.id,portalName(o)]),'Verdens startpunkt');$('wfPortalAdd').disabled=studioBusy||!$('wfPortalFrom').value||!$('wfPortalSource').value||!$('wfPortalTo').value;}
function renderPortalStudio(){if(!studioDraft)return;renderPortalFields();const levels=portalLevels(studioDraft),list=$('wfPortalLinks');list.replaceChildren();for(const l of studioDraft.links||[]){const from=levels.find(e=>e.id===l.from),to=levels.find(e=>e.id===l.to),p=from?.world.placed.find(o=>o.id===l.portal),cp=to?.world.placed.find(o=>o.id===l.checkpoint),err=PC.linkIssue(l,levels,portalArrivalSafe);const row=document.createElement('article');row.className='wf-studio-level';const name=document.createElement('strong');name.textContent=(from?.world.name||'Mangler')+' · '+(p?portalName(p):'Mangler portal')+' → '+(to?.world.name||'Mangler');const meta=document.createElement('small');meta.textContent=err||'Ankomst: '+(cp?portalName(cp):'Startpunkt')+(l.requiresMain?' · Kræver hovedmissioner':'');if(err)meta.style.color='#ffb1a7';const actions=document.createElement('div');actions.className='wf-studio-level-actions';actions.append(button('Redigér',()=>{if(studioBusy)return;$('wfPortalFrom').value=l.from;renderPortalFields();$('wfPortalSource').value=l.portal;$('wfPortalTo').value=l.to;renderPortalFields();$('wfPortalArrival').value=l.checkpoint;$('wfPortalRequiresMain').checked=!!l.requiresMain;renderPortalFields();}),button('Fjern',()=>editStudioDraft({...studioReadFields(),links:studioDraft.links.filter(x=>x.from!==l.from||x.portal!==l.portal)})));row.append(name,meta,actions);list.append(row);}
 $('wfPortalCount').textContent=(studioDraft.links||[]).length+' / '+PC.LINK_LIMIT+' forbindelser';if(!list.children.length){const p=document.createElement('p');p.textContent='Ingen portalforbindelser. Placér og gem en portal i builderen først.';list.append(p);}
}
function addPortalLink(){if(studioBusy||!studioDraft)return;const a=studioReadFields(),l={from:$('wfPortalFrom').value,portal:$('wfPortalSource').value,to:$('wfPortalTo').value,checkpoint:$('wfPortalArrival').value,requiresMain:$('wfPortalRequiresMain').checked};if(!l.from||!l.portal||!l.to||l.from===l.to)return;const err=PC.linkIssue(l,portalLevels(a),portalArrivalSafe);if(err){studioStatus(err,true);return;}if((a.links||[]).length>=PC.LINK_LIMIT&&!a.links.some(x=>x.from===l.from&&x.portal===l.portal)){studioStatus('Maksimalt 80 portalforbindelser.',true);return;}editStudioDraft({...a,links:PC.upsert(a.links||[],l,a.worlds)});studioStatus('Portalforbindelse opdateret. Gem eventyret.');}
for(const id of ['wfPortalFrom','wfPortalSource','wfPortalTo','wfPortalArrival'])$(id).onchange=renderPortalFields;$('wfPortalAdd').onclick=addPortalLink;
function refreshPortal(){const available=studioRun&&mode==='play'&&!levelLoading&&!won&&!noticePause&&!dialogSession&&!questOpen&&!inventoryOpen&&$('hubPanel').hidden;nearPortal=available?PC.nearby(kindObjects('portal'),studioRun.adventure.links||[],AS.current(studioRun).id,player,o=>objectY(o),O.contains):null;const dest=nearPortal&&PC.target(studioRun,nearPortal.link),b=$('wfPortalUse');b.hidden=!dest;if(dest){const label=nearPortal.link.requiresMain&&!Q.mainComplete(quests)?'🔒 Aflever hovedmissioner':'Rejs til '+dest.name+(coarseDevice?'':' (P)');if(b.textContent!==label)b.textContent=label;}}
function usePortal(){if(progressionBusy||!studioRun||levelLoading||won||dialogSession||questOpen||inventoryOpen||noticePause||mode!=='play')return;refreshPortal();if(!nearPortal)return;const dest=PC.target(studioRun,nearPortal.link);if(!dest||!portalArrivalSafe(studioRun.levels[dest.index].world,dest.point)){status('Portalens destination er ikke tilgængelig.');return;}const from=world.name;if(nearPortal.link.requiresMain&&!Q.mainComplete(quests)){status('Portalen er låst. Aflever hovedmissionerne først.');return;}captureAdventureWorld();if(!PC.portalTravel(studioRun,dest,elapsed))return;portalArrival=dest.point;portalTransition={from,to:dest.name};nearPortal=null;$('wfPortalUse').hidden=true;clearInput();setMode('play');}
$('wfPortalUse').onclick=usePortal;
window.WFPortalState=()=>({active:!!studioRun,links:studioDraft?.links?.length||0,near:nearPortal?.portal.id||null,transition:portalTransition,visited:studioRun?[...studioRun.visited]:[]});

function syncExpansion(){if(world)$('wfWorldBiome').textContent=world.generation?window.WFBiomeMath.BIOMES[world.generation.biome]?.label||'Græsland':'Klassisk / brugerdefineret';const s=$('wfWorldSize'),b=$('wfExpandApply');if(!s||!world)return;const size=T.sizeOf(world);$('wfWorldSizeCurrent').textContent=size.toLocaleString('da-DK')+' × '+size.toLocaleString('da-DK')+' · '+Math.round(size*size/529*100)+' % af originalt areal';for(const o of s.options)o.disabled=Number(o.value)<=size;if(!s.value||Number(s.value)<=size)s.value=String(T.SIZES.find(v=>v>size)||'');b.disabled=mode!=='build'||saving||backupBusy||!s.value;}
function expandCurrentWorld(){
 if(!builderAllowed()||saving||backupBusy)return;if(draft||worldShapeActive){status('Afslut objektkladde eller markering først.');return;}finishStroke();const target=Number($('wfWorldSize').value),old=T.sizeOf(world),fill=$('wfExpandFill').value;if(target<=old||!T.SIZES.includes(target))return;
 if(!confirm('Udvid verden fra '+old+' til '+target+' enheder? Eksisterende terræn og objekter bevares.'))return;
 try{const next=window.WFExpansionMath.expand(world,target,fill);remember();world=next;T.setActive(world);applyBuilderView({...builderView(),zoom:Math.max(zoom,target/23)});clearObjectSelection();startLevelLoading('build');changed('Verden udvidet · kan fortrydes');$('wfExpandStatus').textContent='Udvidelse klar. Gem verdenen, når du er tilfreds.';}catch(e){$('wfExpandStatus').textContent='Kunne ikke udvide: '+e.message;status(e.message);}
}
$('wfExpandApply').onclick=expandCurrentWorld;$('wfWorldSize').onchange=syncExpansion;
window.WFWorldExpansion={state:()=>({size:T.sizeOf(world),resolution:T.RES,paintResolution:T.PAINT_RES,sizes:T.SIZES.slice()})};
// Pre-builder creation dialog. Opening or cancelling does not change the active world.
let setupContext=null,setupBusy=false,setupPreviousFocus=null;
function setupFields(){return {...window.WFBiomeMath.settings({name:$('wfSetupName').value,size:Number($('wfSetupSize').value),biome:$('wfSetupBiome').value,shape:$('wfSetupShape').value,vegetation:$('wfSetupVegetation').checked,seed:Number($('wfSetupSeed').value),mission:$('wfSetupMission').value}),weather:readWeatherFields('wfSetupWeather'),dayNight:readDayFields('wfSetupDay')};}
function updateSetup(){const s=setupFields(),b=window.WFBiomeMath.BIOMES[s.biome];$('wfSetupSummary').textContent=b.label+' · '+s.size.toLocaleString('da-DK')+' × '+s.size.toLocaleString('da-DK')+' · '+Math.round(s.size*s.size/529*100)+' % af standardarealet';$('wfSetupPreview').dataset.biome=s.biome;$('wfSetupPreview').dataset.weather=s.weather.type;$('wfSetupSummary').textContent+=' · '+window.WFWeatherMath.TYPES[s.weather.type].label;syncWeatherLabels('wfSetupWeather',s.weather);syncDayLabels('wfSetupDay',s.dayNight,setupBusy);$('wfSetupPreview').dataset.day=DN.phase(s.dayNight.minute);$('wfSetupSummary').textContent+=' · '+DN.format(s.dayNight.minute)+(s.dayNight.mode==='cycle'?' · Døgncyklus':' · Fast tid');$('wfSetupCreate').disabled=setupBusy||!s.name;for(const id of ['wfSetupName','wfSetupSize','wfSetupBiome','wfSetupShape','wfSetupVegetation','wfSetupSeed','wfSetupMission','wfSetupWeatherType','wfSetupWeatherIntensity','wfSetupWeatherWind','wfSetupDayMode','wfSetupDayTime','wfSetupCancel','wfSetupRandom'])$(id).disabled=setupBusy;}
function openWorldSetup(context){
 if(setupBusy||saving||backupBusy||studioBusy||levelLoading||testSession)return;if(context==='studio'&&!studioDraft)return;
 setupContext=context;setupPreviousFocus=document.activeElement;finishStroke();resetCanvasInput();clearInput();$('wfSetupName').value=context==='studio'?$('wfStudioNewWorldName').value.trim()||'Min nye verden':'Min nye verden';$('wfSetupSize').value='23';$('wfSetupBiome').value='grassland';$('wfSetupShape').value='flat';$('wfSetupVegetation').checked=false;$('wfSetupSeed').value=String(Math.floor(Math.random()*4294967296));$('wfSetupMission').value='finish';writeWeatherFields('wfSetupWeather',window.WFWeatherMath.normalize());writeDayFields('wfSetupDay',DN.normalize());$('wfSetupTitle').textContent=context==='studio'?'Opret verden til '+studioDraft.title:'Opret ny verden';$('wfSetupError').textContent='';$('wfWorldSetup').hidden=false;updateSetup();$('wfSetupName').focus({preventScroll:true});
}
function closeWorldSetup(){if(setupBusy)return;setupContext=null;$('wfWorldSetup').hidden=true;setupPreviousFocus?.focus?.({preventScroll:true});setupPreviousFocus=null;resetFrameClock();}
async function confirmWorldSetup(){
 if(setupBusy||!setupContext||saving||backupBusy||studioBusy)return;const s=setupFields(),context=setupContext;
 if(!s.name)return;if(dirty&&!confirm('Den aktive verden har ikke-gemte ændringer. Vil du oprette en ny verden?'))return;
 if(context==='studio'){const err=MW.canCreate(studioReadFields(),library,studioList());if(err){$('wfSetupError').textContent=err;return;}}
 setupBusy=true;updateSetup();$('wfSetupError').textContent='Genererer landskab…';await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 try{
  const w=validate({...window.WFBiomeMath.generate(baseWorld(false),s,T,O),weather:s.weather,dayNight:s.dayNight});
  if(context==='studio'){
   const id=await createStudioWorld('',w);if(!id)throw Error('Kunne ikke gemme verdenen i eventyret.');
   replace(w,'Ny verden oprettet i Adventure Studio');currentId=id;history=[];future=[];studioEditing={adventureId:studioDraft.id,worldId:id};saveLabel('Gemt i bibliotek');sync();
  }else{replace(w,'Ny '+window.WFBiomeMath.BIOMES[s.biome].label.toLowerCase()+'-verden oprettet');markDirty();scheduleRecovery();}
  setupBusy=false;setupContext=null;$('wfWorldSetup').hidden=true;setupPreviousFocus=null;
 }catch(e){setupBusy=false;$('wfSetupError').textContent=e.message||'Kunne ikke oprette verden.';updateSetup();}
}
for(const id of ['wfSetupName','wfSetupSize','wfSetupBiome','wfSetupShape','wfSetupVegetation','wfSetupSeed','wfSetupMission','wfSetupWeatherType','wfSetupWeatherIntensity','wfSetupWeatherWind','wfSetupDayMode','wfSetupDayTime','wfSetupDayDuration'])$(id).addEventListener('input',updateSetup);
$('wfSetupCancel').onclick=closeWorldSetup;$('wfSetupCreate').onclick=confirmWorldSetup;$('wfSetupRandom').onclick=()=>{$('wfSetupSeed').value=String(Math.floor(Math.random()*4294967296));updateSetup();};
$('wfWorldSetup').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeWorldSetup();}if(e.key==='Tab'){const items=[...$('wfWorldSetup').querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled)')],i=items.indexOf(document.activeElement);if(items.length&&((e.shiftKey&&i<=0)||(!e.shiftKey&&i===items.length-1))){e.preventDefault();items[e.shiftKey?items.length-1:0].focus();}}});
window.WFWorldSetup={state:()=>({open:!!setupContext,busy:setupBusy,settings:setupFields()})};

// Weather is part of the world snapshot. A change does not rebuild terrain.
const WX=window.WFWeatherMath;
let weatherCanvasContext=null,weatherOverlayKey='',weatherLast=-Infinity,weatherCacheKey='',weatherCache=null;
function readWeatherFields(prefix){return WX.normalize({type:$(prefix+'Type').value,intensity:Number($(prefix+'Intensity').value),wind:Number($(prefix+'Wind').value)});}
function syncWeatherLabels(prefix,w){$(prefix+'IntensityValue').textContent=w.intensity+' %';$(prefix+'WindValue').textContent=w.wind===0?'Stille':Math.abs(w.wind)+' % '+(w.wind<0?'←':'→');}
function writeWeatherFields(prefix,w){w=WX.normalize(w);$(prefix+'Type').value=w.type;$(prefix+'Intensity').value=String(w.intensity);$(prefix+'Wind').value=String(w.wind);syncWeatherLabels(prefix,w);}
function syncWeather(){if(!world)return;const w=WX.normalize(world.weather);world.weather=w;writeWeatherFields('wfBuilderWeather',w);engine?.setWeather?.(w);weatherOverlayKey='';weatherLast=-Infinity;lastBuilderInput=performance.now();$('wfWeatherApply').disabled=mode!=='build';}
function applyWeatherSettings(){
 if(!builderAllowed()||saving||backupBusy)return;const next=readWeatherFields('wfBuilderWeather'),old=WX.normalize(world.weather);if(JSON.stringify(next)===JSON.stringify(old)){status('Vejret er allerede valgt.');return;}
 finishStroke();remember();world.weather=next;syncWeather();sync();scheduleRecovery();status('Vejr ændret: '+WX.TYPES[next.type].label+' · kan fortrydes');nextDrawAt=0;scheduleFrame();
}
for(const id of ['Type','Intensity','Wind'])$('wfBuilderWeather'+id).addEventListener('input',()=>syncWeatherLabels('wfBuilderWeather',readWeatherFields('wfBuilderWeather')));
$('wfWeatherApply').onclick=applyWeatherSettings;
function drawWeather(now,paused){
 const overlay=$('wfWeatherCanvas'),raw=world.weather||{},key=JSON.stringify(raw);
 if(key!==weatherCacheKey||!weatherCache){weatherCacheKey=key;weatherCache=WX.profile(raw);}
 const p=weatherCache,reduced=app.classList.contains('wf-reduced-motion'),low=graphicsMode==='performance'||safeGraphics||menuPreferences.battery,count=WX.budget(p,coarseDevice,low,reduced),fallback=!engine&&(p.blend>0||dayProfileCache.hemi<.99);
 const visible=!levelLoading&&$('hubPanel').hidden&&(count>0||fallback);if(!visible){if(!overlay.hidden)overlay.hidden=true;return;}
 if(overlay.hidden){overlay.hidden=false;weatherOverlayKey='';}
 const size=WX.canvasSize(canvas.clientWidth,canvas.clientHeight),state=key+':'+count+':'+size.width+'x'+size.height+':'+fallback+(fallback?':'+dayRendered:'');
 if(state===weatherOverlayKey&&(paused||now-weatherLast<33))return;
 weatherOverlayKey=state;weatherLast=now;if(overlay.width!==size.width||overlay.height!==size.height){overlay.width=size.width;overlay.height=size.height;}
 const ctx=weatherCanvasContext||(weatherCanvasContext=overlay.getContext('2d'));if(!ctx)return;const w=overlay.width,h=overlay.height;ctx.clearRect(0,0,w,h);
 if(fallback){ctx.globalAlpha=p.type==='fog'?p.fog*.65:(1-p.light)*.38;ctx.fillStyle=p.tint;ctx.fillRect(0,0,w,h);ctx.globalAlpha=(1-dayProfileCache.hemi)*.68;ctx.fillStyle=dayProfileCache.sky;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;}
 if(count){const t=now*.001,snow=p.type==='snow';ctx.strokeStyle='#c9e8ff';ctx.fillStyle='#f8fcff';ctx.lineWidth=Math.max(.7,w/640);
 for(let i=0;i<count;i++){const a=WX.particle(i,t,p),x=a.x*w,y=a.y*h;ctx.globalAlpha=a.alpha*p.blend;ctx.beginPath();if(snow){ctx.arc(x,y,a.r*Math.max(.65,w/640),0,Math.PI*2);ctx.fill();}else{ctx.moveTo(x,y);ctx.lineTo(x+a.dx*w,y+a.dy*h);ctx.stroke();}}ctx.globalAlpha=1;}
}
window.WFWeather={state:()=>({weather:WX.normalize(world?.weather),particles:WX.budget(world?.weather,coarseDevice,graphicsMode==='performance'||safeGraphics,app.classList.contains('wf-reduced-motion'))})};

// Clock is runtime-only; saved worlds keep their authored starting time.
const DN=window.WFDayNightMath;let dayMinute=720,dayWorld=null,dayKey='',dayClockKey='',dayRendered=-1,dayProfileCache=DN.profile(720),dayPreview=false;
function readDayFields(prefix){return DN.normalize({mode:$(prefix+'Mode').value,minute:DN.parse($(prefix+'Time').value),duration:Number($(prefix+'Duration').value)});}
function syncDayLabels(prefix,d,busy=false){$(prefix+'Duration').disabled=busy||d.mode!=='cycle';$(prefix+'DurationRow').hidden=d.mode!=='cycle';$(prefix+'TimeLabel').textContent=d.mode==='cycle'?'Starttidspunkt':'Fast tidspunkt';}
function writeDayFields(prefix,d){d=DN.normalize(d);$(prefix+'Mode').value=d.mode;$(prefix+'Time').value=DN.format(d.minute);$(prefix+'Duration').value=String(d.duration);syncDayLabels(prefix,d);}
function resetDayClock(){const d=DN.normalize(world?.dayNight);dayWorld=world;dayKey=JSON.stringify(d);dayMinute=d.minute;dayRendered=-1;dayClockKey='';dayPreview=false;if($('wfDayPreview'))$('wfDayPreview').checked=false;updateDayVisual(true);}
function updateDayVisual(force=false){
 const n=Math.floor(DN.wrap(dayMinute));if(force||n!==dayRendered){dayRendered=n;dayProfileCache=DN.profile(n);engine?.setTimeOfDay?.(n);}
 const key=DN.format(n)+' · '+DN.phase(n);if(key!==dayClockKey){dayClockKey=key;$('wfDayCurrent').textContent=key;$('wfDayHud').textContent=key;}
}
function syncDayNight(){if(!world)return;const d=DN.normalize(world.dayNight);world.dayNight=d;const key=JSON.stringify(d);if(world!==dayWorld||key!==dayKey)resetDayClock();writeDayFields('wfBuilderDay',d);$('wfDayApply').disabled=mode!=='build';$('wfDayPreview').disabled=mode!=='build'||d.mode!=='cycle';$('wfDayPreviewRow').hidden=d.mode!=='cycle';$('wfDayHud').hidden=mode!=='play';updateDayVisual();}
function tickDayNight(ms,paused){if(!world)return;const d=DN.normalize(world.dayNight);if(d.mode==='cycle'&&!paused&&(mode==='play'||dayPreview))dayMinute=DN.advance(dayMinute,d,Math.min(.25,Math.max(0,ms/1000)));updateDayVisual();}
function applyDaySettings(){
 if(!builderAllowed()||saving||backupBusy)return;const next=readDayFields('wfBuilderDay'),old=DN.normalize(world.dayNight);if(JSON.stringify(next)===JSON.stringify(old)){status('Døgnindstillingerne er allerede valgt.');return;}
 finishStroke();remember();world.dayNight=next;resetDayClock();sync();scheduleRecovery();status('Døgnindstillinger gemt i kladde · kan fortrydes');nextDrawAt=0;scheduleFrame();
}
for(const id of ['Mode','Time','Duration'])$('wfBuilderDay'+id).addEventListener('input',()=>syncDayLabels('wfBuilderDay',readDayFields('wfBuilderDay')));
$('wfDayApply').onclick=applyDaySettings;
$('wfDayPreview').onchange=()=>{if(!builderAllowed()){ $('wfDayPreview').checked=dayPreview;return;}dayPreview=$('wfDayPreview').checked&&DN.normalize(world.dayNight).mode==='cycle';dayMinute=DN.normalize(world.dayNight).minute;updateDayVisual(true);nextDrawAt=0;scheduleFrame();};
window.WFDayNight={state:()=>({settings:DN.normalize(world?.dayNight),minute:dayMinute,time:DN.format(dayMinute),preview:dayPreview})};

function worldIssues(){return R.inspectWorld(world,{bounds:(x,z)=>T.boundsFor(world,x,z),height:(x,z)=>T.heightAt(world,x,z),water:WATER,contains:O.contains,questIssue:Q.issue,logicIssue:(r,objects)=>L.dependencyIssue(r,world.logic||[],objects)});}
function showWorldChecks(){finishStroke();const issues=worldIssues(),list=$('worldCheckResults');list.replaceChildren();if(!issues.length){const p=document.createElement('p');p.textContent='Ingen strukturelle problemer fundet. Gennemspil stadig banen.';list.append(p);}for(const issue of issues){const p=document.createElement('p');p.className=issue.severity==='error'?'world-check-error':'world-check-warning';p.textContent=(issue.severity==='error'?'Fejl: ':'Bemærk: ')+issue.message;list.append(p);}return issues;}
function startBuilderTest(){if(saving||backupBusy){status('En verden er ved at blive gemt.');return;}if(mode==='build'){if(draft){status('Bekræft eller annullér objektkladden før test.');return;}if(worldShapeActive){status('Anvend eller annullér landskabsmarkeringen før test.');return;}const issues=showWorldChecks();if(issues.some(i=>i.severity==='error')){setDrawer('world');status('Ret fejlene i banekontrollen før spiltest.');return;}if(issues.length&&!confirm('Banekontrollen fandt '+issues.length+' bemærkninger. Vil du teste alligevel?')){setDrawer('world');return;}playWorldId='';campaignRunId='';testSession=SV.capture(world,currentId,dirty,builderView(),selectedId,tool,category);if(dirty)flushRecovery(true);world=SV.testWorld(testSession);}setMode('play');}
function allowReplace(){finishStroke();if(testSession)setMode('build');if(saving||backupBusy){status('En verden er ved at blive gemt.');return false;}return !dirty||confirm('Den aktive verden har ikke-gemte ændringer. Vil du skifte verden? Du kan vælge Annuller og gemme først.');}
function launchCampaign(id,edit=false){if(!allowReplace())return;try{replace(campaignWorld(id),edit?'Eventyr indlæst i editor':'Eventyr klar');if(!edit){playWorldId=id;campaignRunId=id;setMode('play');}else{markDirty();scheduleRecovery();}}catch(e){status('Eventyret kunne ikke åbnes: '+e.message);}}
function renderMenuProfile(){
 const p=M.profileStats(profile,campaigns);
 $('profileStats').textContent=profile.name+(M.achievementTitle(profile)?' · '+M.achievementTitle(profile):'')+' · Niveau '+p.level+' · '+p.xp+' XP';
 $('menuLevel').textContent=String(p.level);$('menuXP').textContent=String(p.xp);$('menuCompleted').textContent=p.done+' / '+p.total;
 $('menuXPBar').value=p.progress;$('menuNextXP').textContent=p.next+' XP til niveau '+(p.level+1);
 $('campaignProgress').textContent=p.done+' / '+p.total+' eventyr gennemført';
 const list=$('menuRecords');list.replaceChildren();
 for(const [id,title] of campaigns){const row=document.createElement('div'),name=document.createElement('strong'),record=document.createElement('span');name.textContent=title;record.textContent=Number.isFinite(profile.completed[id])&&profile.completed[id]>0?'Rekord · '+profile.completed[id]+' sek.':'Ikke gennemført';row.append(name,record);list.append(row);}
 $('menuProfileName').value=profile.name;
 $('menuProfileTitle').textContent=M.achievementTitle(profile)||'Ingen aktiv titel';
 const achievementRows=M.achievementRows(profile,campaigns,library.length);
 $('menuAchievementSummary').textContent=achievementRows.filter(a=>a.earned).length+' / '+achievementRows.length+' præstationer · '+achievementRows.filter(a=>a.earned&&!a.claimed).length+' belønninger klar';
 $('menuProfileInitial').textContent=Array.from(profile.name)[0]?.toUpperCase()||'E';
 $('menuRank').textContent='Niveau '+p.level+' · '+(p.level<5?'Rekrut':p.level<10?'Eventyrer':p.level<20?'Veteran':'Mester');
 $('menuQuestCount').textContent=String(Object.keys(profile.questRewards).length);
 $('menuWorldCount').textContent=String(p.worlds);
 $('menuSavedCount').textContent=String(library.length);
 $('menuRunCount').textContent=String(profile.stats.runs);
 $('menuCrystalCount').textContent=String(profile.stats.crystals);
 $('menuTimeCount').textContent=M.durationLabel(profile.stats.seconds);
 $('menuRunXP').textContent=String(profile.stats.runXP);
 $('menuQuestXP').textContent=String(profile.stats.questXP);
 const history=$('menuRunHistory');history.replaceChildren();
 if(!profile.history.length){const empty=document.createElement('p');empty.className='menu-empty';empty.textContent='Gennemfør et eventyr for at starte din historik.';history.append(empty);}
 for(const r of profile.history){const row=document.createElement('div'),title=document.createElement('strong'),detail=document.createElement('span');title.textContent=r.title;detail.textContent=M.durationLabel(r.seconds)+' · +'+r.xp+' XP'+(r.record?' · Rekord':'');row.append(title,detail);history.append(row);}
 const custom=$('menuCustomRecords');custom.replaceChildren();const ids=new Set(campaigns.map(c=>c[0]));
 for(const [id,time] of Object.entries(profile.completed).filter(([id])=>!ids.has(id)).sort((a,b)=>a[1]-b[1])){const row=document.createElement('div'),title=document.createElement('strong'),detail=document.createElement('span');title.textContent=library.find(w=>w.id===id)?.world?.name||profile.history.find(r=>r.id===id)?.title||id.replace(/^custom:/,'');detail.textContent=M.durationLabel(time);row.append(title,detail);custom.append(row);}
 if(!custom.children.length){const empty=document.createElement('p');empty.className='menu-empty';empty.textContent='Ingen rekorder fra egne verdener endnu.';custom.append(empty);}

}
let achievementBusy=false;
function renderAchievements(){
 const rows=M.achievementRows(profile,campaigns,library.length),state=M.achievementState(profile);
 const earned=rows.filter(a=>a.earned).length,pending=rows.filter(a=>a.earned&&!a.claimed).length;
 $('achievementCount').textContent=earned+' / '+rows.length;
 $('achievementPending').textContent=String(pending);
 $('achievementBonusXP').textContent=String(state.bonusXP);
 $('achievementProgress').max=rows.length;$('achievementProgress').value=earned;
 const select=$('achievementTitle');select.replaceChildren();
 const empty=document.createElement('option');empty.value='';empty.textContent='Ingen titel';select.append(empty);
 for(const a of rows.filter(a=>a.earned)){const opt=document.createElement('option');opt.value=a.id;opt.textContent=a.title;select.append(opt);}
 select.value=state.title;select.disabled=achievementBusy;
 const filter=$('achievementFilter').value;
 const grid=$('achievementGrid');grid.replaceChildren();
 for(const a of rows.filter(a=>filter==='all'||filter==='locked'&&!a.earned||filter==='earned'&&a.earned||filter==='claim'&&a.earned&&!a.claimed)){
   const card=document.createElement('article');card.className='achievement-card'+(a.earned?' earned':'');
   const head=document.createElement('div');head.className='achievement-head';
   const icon=document.createElement('span');icon.className='achievement-icon';icon.textContent=a.icon;icon.setAttribute('aria-hidden','true');
   const info=document.createElement('div');const title=document.createElement('h4');title.textContent=a.name;const desc=document.createElement('p');desc.textContent=a.description;info.append(title,desc);head.append(icon,info);
   const progress=document.createElement('progress');progress.max=a.target;progress.value=a.progress;progress.setAttribute('aria-label',a.name+' fremskridt');
   const meta=document.createElement('p');meta.className='achievement-meta';meta.textContent=a.progress+' / '+a.target+' · '+a.xp+' XP · Titel: '+a.title;
   const claim=document.createElement('button');claim.type='button';claim.disabled=achievementBusy||!a.earned||a.claimed;claim.textContent=a.claimed?'✓ Modtaget':a.earned?'Hent '+a.xp+' XP':'Låst';
   claim.onclick=async()=>{if(achievementBusy)return;achievementBusy=true;const result=M.claimAchievement(profile,a.id,campaigns,library.length);if(!result.ok){achievementBusy=false;renderAchievements();return;}profile=result.profile;renderMenuProfile();renderAchievements();const ok=await saveProfile();achievementBusy=false;renderAchievements();$('achievementStatus').textContent=ok?'Belønning modtaget: +'+result.xp+' XP'+(result.levelUp?' · Nyt niveau!':'')+achievementMessage(result.newly):'Belønningen er registreret i denne session, men kunne ikke gemmes permanent. Prøv at gemme profilen igen.';};
   card.append(head,progress,meta,claim);grid.append(card);
 }
 if(!grid.children.length){const p=document.createElement('p');p.className='menu-empty';p.textContent='Ingen præstationer i denne kategori.';grid.append(p);}
}
let arsenalSaving=false;
function renderArsenal(){
 const state=P.arsenal(profile,campaigns),list=$('wfArsenalList');$('wfBankGold').textContent=state.gold+' guld';$('wfArsenalProgress').textContent=state.completed.length+' / '+campaigns.length+' kampagnebaner gennemført · Kun klassiske våbenregler';list.replaceChildren();
 for(const [key,item] of Object.entries(P.CATALOG)){
  const owned=state.owned.includes(key),card=document.createElement('article');card.className='wf-weapon-card';
  const title=document.createElement('strong');title.textContent=item.icon+' '+item.name;
  const desc=document.createElement('p');desc.textContent=owned?(state.equipped===key?'Valgt startudstyr':'Permanent oplåst'):'Oplås efter '+item.levels+' forskellige kampagnebaner eller køb for '+item.price+' guld';
  const btn=document.createElement('button');btn.type='button';btn.textContent=owned?(state.equipped===key?'Valgt':'Udstyr'):'Køb · '+item.price+' guld';btn.disabled=arsenalSaving||(owned?state.equipped===key:state.gold<item.price);
  btn.onclick=async()=>{if(arsenalSaving)return;const result=owned?P.equipPermanent(profile,campaigns,key):P.purchase(profile,campaigns,key);if(!result.ok)return;const prior=profile;profile=result.profile;arsenalSaving=true;renderArsenal();let ok=false;try{ok=await saveProfile();}catch{}if(!ok)profile=prior;arsenalSaving=false;renderArsenal();$('wfArsenalStatus').textContent=ok?(owned?'Startudstyr gemt til næste bane.':'Våben købt og permanent oplåst.'):'Kunne ikke gemme ændringen. Prøv igen.';};card.append(title,desc,btn);list.append(card);
 }
}
function renderMenuCharacter(){renderArsenal();const c=M.character(world);$('menuCharacterName').textContent=c.name;$('menuCharacterDetails').textContent=c.outfit+' dragt · '+c.hair+' hår · '+c.size+' størrelse · '+world.name;}
// v1.8.5 world library. Metadata lives beside the world, not in the portable schema.
const previewCache=new WeakMap(),validatedWorldCache=new WeakMap();
function validatedLibraryWorld(raw){if(!validatedWorldCache.has(raw))validatedWorldCache.set(raw,validate(raw));return validatedWorldCache.get(raw);}
function libraryPreview(raw,w){
 if(previewCache.has(raw))return previewCache.get(raw);
 const c=document.createElement('canvas');c.width=c.height=64;c.setAttribute('aria-hidden','true');
 const ctx=c.getContext('2d');if(!ctx)return null;
 const img=ctx.createImageData(64,64);
 for(let z=0;z<64;z++)for(let x=0;x<64;x++){
  const wx=-T.sizeOf(w)/2+(x+.5)*T.sizeOf(w)/64,wz=-T.sizeOf(w)/2+(z+.5)*T.sizeOf(w)/64,y=T.heightAt(w,wx,wz),rgb=y<WATER?[.20,.57,.76]:T.colorAt(w,wx,wz),k=(z*64+x)*4;
  for(let i=0;i<3;i++)img.data[k+i]=Math.round(rgb[i]*255);img.data[k+3]=255;
 }
 ctx.putImageData(img,0,0);
 const size=T.sizeOf(w),point=(x,z)=>[(x+size/2)*64/size,(z+size/2)*64/size];
 for(const o of w.placed){const [x,z]=point(o.x,o.z);ctx.fillStyle=o.obj==='goal'?'#ff6868':['house','ruin','stall','block'].includes(o.obj)?'#f2d29a':['tree','pine','bush'].includes(o.obj)?'#284d35':'#dce4ef';ctx.fillRect(x-1,z-1,2,2);}
 const [x,z]=point(w.spawn.x,w.spawn.z);ctx.strokeStyle='#25324d';ctx.fillStyle='#ffdc73';ctx.beginPath();ctx.arc(x,z,2.4,0,Math.PI*2);ctx.fill();ctx.stroke();
 previewCache.set(raw,c);return c;
}
function exportLibraryWorld(w){
 const blob=new Blob([JSON.stringify(w,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=(M.cleanWorldName(w.name).replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')||'worldforge')+'.json';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);status('Verden eksporteret.');
}
async function commitLibrary(next,changes={},after=()=>{},message='Bibliotek opdateret.'){
 if(saving){status('En verden er ved at blive gemt.');return false;}
 saving=true;const ok=await storage.write({'wf-library':next,...changes});saving=false;
 if(ok){library=next;after();const unlocked=refreshAchievements();if(unlocked.changed)void saveProfile();renderLibrary();renderMenuProfile();status(message+achievementMessage(unlocked.newly));}
 else status('Ændringen kunne ikke gemmes. Biblioteket er uændret.');
 return ok;
}
function libraryEntry(id){return library.find(it=>it?.id===id);}
function libraryOpen(id,play){
 if(!allowReplace())return;const it=libraryEntry(id);if(!it)return;
 try{replace(validate(it.world),'Verden indlæst');currentId=id;if(play){playWorldId=id;setMode('play');}else saveLabel('Gemt i bibliotek');}catch(e){status('Verden kunne ikke åbnes: '+e.message);}
}
function libraryFavorite(id){
 const it=libraryEntry(id);if(!it)return;
 void commitLibrary(M.editLibraryEntry(library,id,{favorite:it.favorite!==true}),{},()=>{},it.favorite?'Fjernet fra favoritter.':'Tilføjet til favoritter.');
}
function libraryDuplicate(id){
 if(saving)return;if(library.length>=30){status('Biblioteket er fuldt. Eksportér eller slet en verden først.');return;}
 const it=libraryEntry(id);if(!it)return;
 try{validate(it.world);const next=M.duplicateWorldEntry(library,id,globalThis.crypto?.randomUUID?.()||'w'+Date.now(),Date.now());if(!next)throw Error('Kunne ikke oprette en unik kopi.');void commitLibrary(next,{},()=>{},'Kopi gemt i Mine verdener.');}catch(e){status(e.message);}
}
function libraryRename(id){
 const it=libraryEntry(id);if(!it||saving)return;
 if(currentId===id&&(dirty||mode==='play')){status('Afslut eller gem den aktive verden, før du omdøber den.');return;}
 const raw=prompt('Nyt navn på verdenen',it.world.name);if(raw===null)return;
 const name=M.cleanWorldName(raw);if(name===it.world.name)return;
 const w={...it.world,name},changes={};
 if(storage.get('wf-current-id','')===id){const saved=storage.get('worldforge-v1-current',null);if(saved)changes['worldforge-v1-current']={...saved,name};}
 const draft=storage.get('wf-recovery',null);if(draft?.id===id&&draft.world?.name===it.world.name)changes['wf-recovery']={...draft,world:{...draft.world,name}};
 void commitLibrary(M.editLibraryEntry(library,id,{world:w,updated:Date.now()}),changes,()=>{if(currentId===id&&world.name===it.world.name){world.name=name;sync();if(dirty)scheduleRecovery();}},'Verden omdøbt.');
}
function libraryDelete(id){
 const it=libraryEntry(id);if(!it||saving||studioBusy)return;const refs=MW.references(id,studioList(),studioDraft);if(refs.length){status('Verden bruges i '+refs.join(', ')+'. Fjern den fra eventyrene og gem først.');$('menuStatus').textContent='Verden bruges i '+refs.join(', ')+'. Fjern den fra eventyrene og gem først.';return;}
 if(currentId===id&&(dirty||mode==='play')){status('Afslut eller gem den aktive verden, før du sletter den fra biblioteket.');return;}
 if(!confirm('Slet '+it.world.name+' fra biblioteket? Eksportér den først, hvis du vil beholde en kopi.'))return;
 const changes={};if(storage.get('wf-current-id','')===id){changes['wf-current-id']='';changes['worldforge-v1-current']=null;}
 const draft=storage.get('wf-recovery',null);if(draft?.id===id)changes['wf-recovery']={...draft,id:''};
 void commitLibrary(library.filter(v=>v?.id!==id),changes,()=>{if(currentId===id){currentId='';markDirty();scheduleRecovery();}},'Verden slettet fra biblioteket.');
}
function renderLibrary(){
 const l=$('library');l.replaceChildren();$('recoverDraft').hidden=!storage.get('wf-recovery',null);
 const rows=M.libraryRows(library,profile,{query:$('librarySearch').value,filter:$('libraryFilter').value,sort:$('librarySort').value});
 $('libraryCount').textContent=rows.length+' vist · '+library.length+' / 30 gemte · '+library.filter(it=>it?.favorite===true).length+' favoritter';
 if(!rows.length){const p=document.createElement('p');p.className='menu-empty';p.textContent=library.length?'Ingen verdener matcher søgningen.':'Gem din første verden fra editoren, så vises den her.';l.append(p);}
 for(const r of rows){try{
  const w=validatedLibraryWorld(r.item.world),sub=T.sizeOf(w).toLocaleString('da-DK')+' × '+T.sizeOf(w).toLocaleString('da-DK')+' · '+r.mission+' · '+w.placed.length+' objekter'+(r.record?' · Rekord '+r.record+' sek.':'')+(r.updated?' · '+new Date(r.updated).toLocaleDateString('da-DK'):'');
  const a=card(l,r.name,sub,'◇',[['Spil',()=>libraryOpen(r.id,true)],['Redigér',()=>libraryOpen(r.id,false)],[r.favorite?'★ Favorit':'☆ Favorit',()=>libraryFavorite(r.id)]]);
  const art=a.querySelector('.worldart'),preview=libraryPreview(r.item.world,w);if(preview){art.replaceChildren(preview);art.classList.add('library-map');}
  const fav=a.querySelector('.cardactions button:last-child');fav.setAttribute('aria-pressed',String(r.favorite));if(r.favorite)a.classList.add('favorite-world');
  const details=document.createElement('details');details.className='library-details';const summary=document.createElement('summary');summary.textContent='Administrér verden';const actions=document.createElement('div');actions.className='cardactions';
  actions.append(button('Omdøb',()=>libraryRename(r.id)),button('Duplikér',()=>libraryDuplicate(r.id)),button('Eksportér JSON',()=>exportLibraryWorld(w)),button('Slet',()=>libraryDelete(r.id)));
  details.append(summary,actions);a.append(details);
 }catch(e){const p=document.createElement('p');p.className='menu-empty';p.textContent=r.name+' kunne ikke åbnes. Eksportér den originale JSON fra din backup, hvis du har en.';l.append(p);}}
}
function renderCampaignBrowser(){
 const a=$('campaign');a.replaceChildren();
 const rows=M.campaignRows(campaigns,profile,{query:$('campaignSearch').value,difficulty:$('campaignDifficulty').value,filter:$('campaignFilter').value,sort:$('campaignSort').value});
 $('campaignCount').textContent=rows.length+' / '+campaigns.length+' eventyr vist';
 for(const r of rows){const [id,title,sub,icon,meta]=r.entry;card(a,title,sub+(r.record?' · Rekord '+r.record+' sek.':' · Ikke gennemført'),icon,[['Spil',()=>launchCampaign(id)],['Redigér',()=>launchCampaign(id,true)]],meta||M.META[id]);}
 if(!rows.length){const p=document.createElement('p');p.className='menu-empty';p.textContent='Ingen eventyr matcher dine filtre.';a.append(p);}
}
function renderMenuHome(){
 renderCampaignBrowser();
 const featured=M.featured(campaigns,profile),target=$('featuredCard');target.replaceChildren();if(featured){const [id,title,sub,icon,meta]=featured;card(target,title,sub,icon,[['Spil eventyr',()=>launchCampaign(id)],['Åbn i builder',()=>launchCampaign(id,true)]],meta||M.META[id]);$('featuredPlay').textContent='▶ '+title;$('featuredPlay').onclick=()=>launchCampaign(id);}
 $('currentWorldLabel').textContent=world.name+(dirty?' · Ikke gemte ændringer':' · Aktiv verden');
 $('continueAdventure').hidden=mode!=='play'||won;$('menuReturnGame').textContent=mode==='play'&&!won?'▶ Fortsæt eventyr':'✦ Åbn editor';
}
window.WFPlatformState=()=>({mode,storage:storage.backend,renderer:engine?'Three.js':flat?'2D':'WebGL',test:!!testSession,adventureTest:!!studioRun,loading:!!levelLoading,renderStopped});
function renderBetaDiagnostics(){
 const s=R.betaPerformance(betaSamples,coarseDevice,menuPreferences.fps),renderer=engine?'Three.js 3D':flat?'2D-reserve':'WebGL-reserve',info=engine?.getDiagnostics?.()||{},model=info.character||{};
 const display=(v,suffix='')=>v===null||v===undefined?'Ikke målt':String(v)+suffix;
 const lines=['WorldForge 3.3.15 Performance Monitor','Renderer: '+renderer,'Batterisparetilstand: '+(menuPreferences.battery?'Til':'Fra'),'Vibration understøttet: '+(typeof navigator.vibrate==='function'?'Ja':'Nej'),'Adaptiv grafik: '+(adaptiveActive()?'Til':'Fra'),'Aktuelt adaptivt niveau: '+(currentTier()?.name||'Manuel / editor'),'Adaptivt FPS-mål: '+(AG?.capFPS(adaptiveProfile,menuPreferences.fps)||30),'Automatiske niveauændringer: '+(adaptiveState?.changes||0),'Sidste ændring: '+(adaptiveState?.reason||'—'),'Vegetationstæthed: '+Math.round((info.adaptive?.vegetation??1)*100)+' %','LOD afstandsfaktor: '+(info.adaptive?.lod??1),'Lysprofil: '+(info.visual||'Reservegrafik'),'Bagt terrænlys: '+(info.lighting?.active?'Til':'Fra'),'Lyskort: '+(info.lighting?.res||0)+' × '+(info.lighting?.res||0),'Lyskort bytes: '+(info.lighting?.bytes||0),'Beregninger af lyskort: '+(info.lighting?.bakes||0),'Skyggegivere / glødkilder: '+(info.lighting?.casters||0)+' / '+(info.lighting?.glows||0),'Seneste lysberegning: '+display(info.lighting?.ms,' ms'),'GLB-verdensassets: '+(info.assets?info.assets.ready.join(', ')||'Ingen indlæst endnu':'Reserve'),'GLB-instanser: '+(info.assets?.instances||0),'Synsfeltsstreaming: '+(STREAMING?'Til':'Fra'),'Objekter i synsfelt: '+streamVisible+' / '+world.placed.length,'Objekter i renderbuffer: '+streamIds.size,'Chunk rendering: '+(engine&&CHUNK_RENDER?'Til':'Fra'),'Terrænchunks: '+(info.chunks?.terrain||0),'Statiske chunks: '+(info.chunks?.static||0),'Chunks i synsfelt: '+(info.chunks?.visible||0),'CPU-optimering: '+(CPU_OPT?'Til':'Fra'),'Lokale kollisionsopslag: '+(simIndex?.stats().queries||0),'Kollisionskandidater: '+(simIndex?.stats().candidates||0),'NPC / fjende opdateringer: '+npcChecks+' / '+enemyChecks,'Passive guard-opdateringer sprunget over: '+idleEnemySkips,'Asset-budget MiB (estimat): '+(info.assets?.budgetMiB||0),'Asset RAM/GPU-estimat MiB: '+(info.assets?.estimatedMiB||0),'Budgetoverskridelse MiB: '+(info.assets?.overBudgetMiB||0),'Genbrugte krystalgrupper: '+(info.assets?.poolHits||0),'Occlusion aktiv: '+(info.occlusion?.active?'Ja':'Nej'),'Skjulte dekorative objekter: '+(info.occlusion?.hidden||0),'Udeladte GLB-instanser: '+(info.assets?.culledInstances||0),'Occlusion CPU: '+display(info.occlusion?.ms,' ms'),'Occlusion maskerede felter: '+(info.occlusion?.cells||0),'Terrænchunks opdateret (session): '+chunkTerrainUpdates,'Objektchunks opdateret (session): '+chunkObjectUpdates,'GLB-batches genbrugt: '+(info.assets?.reusedBatches||0),'KTX2 GPU-understøttelse: '+(info.assets?.ktxEnabled?'Ja':'Nej'),'KTX2 indlæst: '+(info.assets?.ktxModels?.join(', ')||'Ingen – JPEG reserve'),'KTX2-fejl: '+(info.assets?.ktxFailures||0),'KTX2 tekstur-MiB: '+((info.assets?.ktxBytes||0)/1048576).toFixed(1),'LOD aktiv: '+(info.assets?.lodDisabled?'Nej':'Ja'),'LOD 0 / 1 / 2: '+(info.assets?.lodCounts?.join(' / ')||'—'),'GLB-trekanter pr. detaljeniveau: '+JSON.stringify(info.assets?.lodModels||{}),'GLB-trekanter i renderliste: '+(info.assets?.triangles||0),'FOV-profil: '+(mode==='build'?'Editor':fovMode),'Renderafstand: '+(cam?.far||140)+' verdenenheder','Afstandsprofil: '+(mode==='build'?'Editor':distanceMode),'FOV vertikal / horisontal: '+(cam?Object.values(V.cameraFov(cam.focal,cam.aspect)).map(a=>Math.round(a)+'°').join(' / '):'Ikke målt'),'GLB-typer efterspurgt: '+(info.assets?.wanted?.join(', ')||'Ingen'),'Frigivne GLB-typer: '+(info.assets?.evicted||0),'Asset-profil: '+(info.assets?.profile||'Reserve'),'Teksturgrænse: '+(info.assets?.textureLimit||'Original'),'GLB-teksturer: '+JSON.stringify(info.assets?.textureSizes||{}),'Kontaktskygger: '+(info.assets?.contactShadows||0),'Anslået GLB tekstur-MiB: '+(info.assets?.textureMiB||0),'GPU-teksturer: '+display(info.gpuTextures),'GPU-geometri: '+display(info.gpuGeometries),'GLB-fejl: '+(info.assets?.failed.join(', ')||'Ingen'),'Karakter: '+(model.status||'Reserve')+(model.quality?' / '+model.quality:''),'Animation: '+(model.animation||'Reserve'),'Våben: '+(model.weapons?JSON.stringify(model.weapons):'Reserve / ikke indlæst'),'Kamera: '+(flat?'2D':mode==='play'?'Tredjeperson · Stabil styring R3':'Editor'),'FPS (seneste aktive frames): '+display(s.fps),'P95 billedinterval: '+display(s.p95,' ms'),'CPU-tid pr. tegnet frame: '+display(s.cpu,' ms'),'Målinger: '+s.count,'FPS-mål: '+s.target,'Ydeevnetest: '+({pending:'Ikke nok målinger',pass:'Mål nået i seneste måling',review:'Kræver kontrol'}[s.status]),'Grafik: '+menuPreferences.graphics+' / '+Math.round(renderScale*100)+' %','FPS-grænse: '+(menuPreferences.fps||'Ingen'),'Canvas: '+canvas.width+' × '+canvas.height+' ('+(canvas.width*canvas.height).toLocaleString('da-DK')+' pixels)','Genbrugte kuglegrundformer: '+sphereTemplates.size,'Dynamiske objekter tegnet: '+(flat?'Ikke målt':dynamicDrawn),'Skjulte/indsamlede objekter sprunget over: '+(flat?'Ikke målt':dynamicSkipped),'Draw calls: '+display(info.calls),'Trekanter: '+display(info.triangles),'Lagring: '+storage.backend,'Netværk: '+(navigator.onLine===false?'Offline':'Online (browserstatus)'),'Renderstatus: '+(betaError||'Ingen registreret renderfejl')];
 const report=perfMonitor.report(),summary=PM.summarizeWindows(report.history),test=report.capture;
 lines.push('--- Performance Monitor ---','Målevinduer: '+report.history.length,'Aktiv tid (seneste historik): '+display(summary?Math.round(summary.durationMs/1000):null,' sek.'),'FPS (historik): '+display(summary?.fps),'Værste vindues-P95: '+display(summary?.worstWindowP95,' ms'),'Frameintervaller over 100 ms: '+display(summary?.stalls),'CPU pr. frame (inkl. mellemframes): '+display(summary?.cpuMs,' ms'),'Spilsimulering / UI: '+display(summary?.simulationMs,' ms'),'Streaming: '+display(summary?.streamMs,' ms'),'Render CPU: '+display(summary?.renderMs,' ms'),'60 sek. test: '+(test?.status||'Ikke startet'), 'Testresultat: '+JSON.stringify(test?.summary||null),'Grafikhændelser: '+JSON.stringify(report.events));
 renderPerfDashboard(report,summary);
 $('betaReport').value=lines.join('\n');$('betaFPS').textContent=display(s.fps);$('betaFrameTime').textContent=display(s.p95,' ms');$('betaRenderer').textContent=renderer;$('betaGate').textContent=s.status==='pending'?'Spil lidt længere for at måle målet.':s.status==='pass'?'FPS-mål '+s.target+' nået i seneste måling.':'FPS-mål '+s.target+' kræver yderligere kontrol.';
}
function renderPerfDashboard(report,summary){
 const row=report.history.at(-1),v=(n,s='')=>n===null||n===undefined?'—':n+s;
 $('perfAvg').textContent=v(summary?.fps,' FPS');$('perfP95').textContent=v(row?.p95,' ms');$('perfCPU').textContent=v(summary?.cpuMs,' ms');$('perfStalls').textContent=v(summary?.stalls);$('perfCalls').textContent=v(row?.calls);$('perfTriangles').textContent=v(row?.triangles);$('perfMemory').textContent=v(row?.assetMiB,' MiB');$('perfTier').textContent=row?.tier||'—';
 const capture=report.capture;$('perfTestStatus').textContent=!capture?'Klar til en 60 sekunders aktiv test.':capture.status==='running'?'Test i gang: '+Math.min(60,Math.floor(capture.elapsedMs/1000))+' / 60 sekunder. Fortsæt spillet.':(capture.status==='complete'?'Test gennemført':'Test stoppet')+' · '+v(capture.summary?.fps,' FPS')+' · '+v(capture.summary?.stalls)+' intervaller over 100 ms.';
 $('perfTestStop').disabled=capture?.status!=='running';$('perfTestStart').disabled=capture?.status==='running';
 const c=$('perfChart'),ctx=c.getContext('2d');if(!ctx)return;const w=c.width,h=c.height,rows=report.history.slice(-60);ctx.clearRect(0,0,w,h);ctx.fillStyle='#192334';ctx.fillRect(0,0,w,h);ctx.font='11px system-ui';ctx.fillStyle='#d9e7f1';if(!rows.length){ctx.fillText('Spil for at indsamle målinger',12,25);return;}
 const max=Math.max(60,...rows.map(r=>r.fps),...rows.map(r=>r.target)),x=i=>28+i*(w-38)/Math.max(1,rows.length-1),y=n=>h-18-n/max*(h-30);
 for(const val of [0,30,60]){ctx.strokeStyle='#40516a';ctx.beginPath();ctx.moveTo(28,y(val));ctx.lineTo(w-10,y(val));ctx.stroke();ctx.fillStyle='#d9e7f1';ctx.fillText(String(val),3,y(val)+4);}
 ctx.strokeStyle='#e7c477';ctx.setLineDash([4,3]);ctx.beginPath();rows.forEach((r,i)=>i?ctx.lineTo(x(i),y(r.target)):ctx.moveTo(x(i),y(r.target)));ctx.stroke();ctx.setLineDash([]);ctx.strokeStyle='#7ed6ab';ctx.lineWidth=2;ctx.beginPath();rows.forEach((r,i)=>i?ctx.lineTo(x(i),y(r.fps)):ctx.moveTo(x(i),y(r.fps)));ctx.stroke();ctx.fillStyle='#7ed6ab';ctx.beginPath();ctx.arc(x(rows.length-1),y(rows.at(-1).fps),3,0,Math.PI*2);ctx.fill();ctx.lineWidth=1;
}
const settingsFields={menuGraphics:'graphics',menuEnvironment:'environment',menuFPS:'fps',menuShadows:'shadows',menuCamera:'camera',menuInvertY:'invertY',menuDeadZone:'deadZone',menuTouchHand:'touchHand',menuTouchSize:'touchSize',menuControls:'controls',menuKeyboard:'keyboard',menuReducedMotion:'reducedMotion',menuContrast:'contrast',menuLargeText:'largeText',menuShowFPS:'showFPS',menuSound:'sound',menuVolume:'volume',menuAmbient:'ambient',menuAmbientVolume:'ambientVolume',menuBattery:'battery',menuHaptics:'haptics',menuPerformanceHUD:'performanceHUD'};
const numberSettings=new Set(['fps','camera','deadZone','volume','ambientVolume']);
function applyMenuPreferences(v,save=false){
 const previous=menuPreferences;menuPreferences={...M.accessPreferences(v),...AM.preferences(v),visual:'adventure'};if(!menuPreferences.sound||!menuPreferences.volume||!menuPreferences.ambient||!menuPreferences.ambientVolume)stopAmbient();if(!menuPreferences.sound||!menuPreferences.volume)slimeAudio?.stop();
 const graphicsChanged=previous.graphics!==menuPreferences.graphics||!save;
 const adaptiveChanged=graphicsChanged||previous.fps!==menuPreferences.fps||previous.environment!==menuPreferences.environment||previous.shadows!==menuPreferences.shadows||previous.battery!==menuPreferences.battery;
 if(adaptiveChanged){nextDrawAt=0;lastSampleAt=null;betaSamples=[];resetAdaptive();}
 const envChanged=previous.environment!==menuPreferences.environment||!save;
 graphicsMode=menuPreferences.graphics;if(graphicsChanged){renderScale=graphicsMode==='performance'?.65:safeGraphics?(window.WFAssetProfile?.renderStart||.80):1;avgFrame=16.7;lastAdapt=performance.now();}
 $('graphicsMode').value=menuPreferences.graphics;$('environmentQuality').value=menuPreferences.environment;
 for(const [id,key] of Object.entries(settingsFields)){const el=$(id);if(el.type==='checkbox')el.checked=menuPreferences[key];else el.value=String(menuPreferences[key]);}
 $('menuCameraValue').textContent=menuPreferences.camera+' %';$('menuDeadZoneValue').textContent=menuPreferences.deadZone+' %';$('menuVolumeValue').textContent=menuPreferences.volume+' %';$('menuAmbientVolumeValue').textContent=menuPreferences.ambientVolume+' %';
 app.classList.toggle('wf-left-handed',menuPreferences.touchHand==='left');
 app.classList.toggle('wf-touch-small',menuPreferences.touchSize==='small');app.classList.toggle('wf-touch-large',menuPreferences.touchSize==='large');
 app.classList.toggle('wf-touch-always',menuPreferences.controls==='always');app.classList.toggle('wf-high-contrast',menuPreferences.contrast);app.classList.toggle('wf-large-text',menuPreferences.largeText);
 $('gameFPS').hidden=!menuPreferences.showFPS;updatePerfHUD();
 const az=menuPreferences.keyboard==='azerty',swap=az?'R':'Q',movement=az?'ZQSD':'WASD';
 $('weaponSwap').setAttribute('aria-label','Skift våben ('+swap+')');
 $('menuKeyHelp').textContent=movement+' / piletaster · Mellemrum: hop · F: angreb · E: tal · I: rygsæk · J: missioner · H: drik · '+swap+': våben · Esc: indstillinger';
 if(mode==='play')$('help').textContent='Joystick/'+movement+' · E: tal · I: rygsæk · H: drik · J: missioner · F: angreb · '+swap+': våben';
 if(previous.keyboard!==menuPreferences.keyboard||previous.touchHand!==menuPreferences.touchHand||previous.touchSize!==menuPreferences.touchSize)clearInput();
 applyMotion();if(engine){engine.setVisualStyle('adventure');engine.setEnvironmentQuality(menuPreferences.environment);applyAdaptiveTier();if(world&&(graphicsChanged||envChanged))rebuild();}
 if(menuPreferences.sound){if(save)armAudio();}else if(audioContext?.state==='running'){resetMovementAudio();void audioContext.suspend().catch(()=>{});}
 if(save){const request=++settingsWrite;$('menuSettingsStatus').textContent='Gemmer indstillinger…';storage.write({'wf-menu-settings':menuPreferences}).then(ok=>{if(request===settingsWrite)$('menuSettingsStatus').textContent=ok?'Indstillinger gemt lokalt.':'Indstillinger kunne ikke gemmes permanent.';});}
}
function openHub(value='home'){
 if(progressionBusy)return;if(studioRun&&mode==='play'&&!levelLoading){void saveAdventureProgress(true);return;}
 $('wfWeatherCanvas').hidden=true; $('wfPortalUse').hidden=true; if((studioRun||MW.editorMatches(studioEditing,currentId,studioDraft))&&value==='home')value='studio';if(testSession)setMode('build');cancelWorldShape();hideCompletion(); resetMovementAudio(); if(levelLoading){if(levelLoading.kind==='play')setMode('build');stopLevelLoading();}
 closeLogic();closeInventory();closeQuestLog();closeDialogue();finishStroke();flushRecovery(true);setDrawer(null);app.classList.remove('creating');resetCanvasInput();clearInput();app.classList.remove('playing');closeMobileMenu();app.classList.add('menu-open');$('hubPanel').hidden=false;$('workspace').hidden=true;$('hub').classList.add('active');stopFrame();resetFrameClock();
 const unlocks=refreshAchievements();if(unlocks.changed)void saveProfile();
 renderMenuProfile();renderMenuCharacter();renderMenuHome();selectMenu(value);$('menuStatus').textContent=unlocks.newly.length?'Nye præstationer: '+unlocks.newly.map(a=>a.name).join(', '):'';
}
for(const id of studioViews)$('nav-'+id).onclick=()=>selectMenu(id);$('homeStudio').onclick=$('createStudio').onclick=()=>selectMenu('studio');
for(const [id,page] of [['allAdventures','adventures'],['homeCreate','create'],['homeLibrary','library'],['homeCharacter','character'],['homeProfile','profile'],['createTemplate','adventures']])$(id).onclick=()=>selectMenu(page);
$('continueAdventure').onclick=()=>{if(mode!=='play'||won||$('hubPanel').hidden)return;closeHub();app.classList.add('playing');app.classList.remove('creating');clearInput();last=performance.now();sync();canvas.focus({preventScroll:true});};
$('menuNew').onclick=$('libraryNew').onclick=()=> $('newworld').onclick();
$('menuImport').onclick=$('libraryImport').onclick=()=> $('import').onclick();
$('librarySearch').oninput=renderLibrary;
for(const id of ['libraryFilter','librarySort'])$(id).onchange=renderLibrary;
$('libraryReset').onclick=()=>{$('librarySearch').value='';$('libraryFilter').value='all';$('librarySort').value='recent';renderLibrary();};
$('campaignSearch').oninput=renderCampaignBrowser;
for(const id of ['campaignFilter','campaignDifficulty','campaignSort'])$(id).onchange=renderCampaignBrowser;
$('campaignReset').onclick=()=>{$('campaignSearch').value='';$('campaignFilter').value=$('campaignDifficulty').value='all';$('campaignSort').value='order';renderCampaignBrowser();};
$('characterEdit').onclick=()=>{setMode('build');setDrawer('world');};
$('openAchievements').onclick=()=>selectMenu('achievements');
$('achievementFilter').onchange=renderAchievements;
$('achievementTitle').onchange=async e=>{if(achievementBusy)return;const result=M.selectAchievementTitle(profile,e.target.value);if(!result.ok)return;achievementBusy=true;profile=result.profile;renderMenuProfile();renderAchievements();const ok=await saveProfile();achievementBusy=false;renderAchievements();$('achievementStatus').textContent=ok?'Titel gemt.':'Titlen kunne ikke gemmes permanent.';};
$('menuProfileForm').onsubmit=async e=>{e.preventDefault();profile.name=M.profileName($('menuProfileName').value);renderMenuProfile();$('menuProfileStatus').textContent='Gemmer…';const ok=await saveProfile();$('menuProfileStatus').textContent=ok?'Spillernavn gemt.':'Navnet kunne ikke gemmes permanent.';};
for(const [id,key] of Object.entries(settingsFields))$(id).onchange=e=>{const el=e.target;applyMenuPreferences({...menuPreferences,[key]:el.type==='checkbox'?el.checked:numberSettings.has(key)?Number(el.value):el.value},true);};
for(const [id,out] of [['menuCamera','menuCameraValue'],['menuDeadZone','menuDeadZoneValue'],['menuVolume','menuVolumeValue'],['menuAmbientVolume','menuAmbientVolumeValue']])$(id).oninput=e=>$(out).textContent=e.target.value+' %';
$('menuResetSettings').onclick=()=>applyMenuPreferences(M.accessPreferences(),true);
$('menuSoundTest').onclick=async()=>{if(!menuPreferences.sound||!menuPreferences.volume){$('menuSettingsStatus').textContent='Aktivér lydeffekter og skru op for lydstyrken først.';return;}armAudio();if(audioContext?.state==='suspended')try{await audioContext.resume();}catch{}if(audioContext?.state==='running'){playSfx('test',true);$('menuSettingsStatus').textContent='Afspiller testlyd.';}else $('menuSettingsStatus').textContent='Lyd er ikke tilgængelig i denne browser.';};
$('menuReturnGame').onclick=()=>{if(mode==='play'&&!won)$('continueAdventure').click();else setMode('build');};
$('mobileSettings').onclick=()=>openHub('settings');
$('betaRefresh').onclick=renderBetaDiagnostics;
$('betaReset').onclick=()=>{betaSamples=[];lastSampleAt=null;perfMonitor.reset();updatePerfHUD();renderBetaDiagnostics();$('betaStatus').textContent='Målingerne er nulstillet. Spil igen for at indsamle nye data.';};
$('perfTestStart').onclick=()=>{benchmarkUntil=performance.now()+120000;perfMonitor.start(perfMeta);renderBetaDiagnostics();$('betaStatus').textContent='Test klar. Gå tilbage til spillet og spil normalt i 60 aktive sekunder.';};
$('perfTestStop').onclick=()=>{benchmarkUntil=0;perfMonitor.stop(perfMeta);renderBetaDiagnostics();};
$('perfExport').onclick=()=>{renderBetaDiagnostics();const report={version:'3.3.15',created:new Date().toISOString(),compatibility:window.WFCompatibilityReport?.(),optimization:window.WFPerformance314(),...perfMonitor.report(),summaryText:$('betaReport').value};const blob=new Blob([JSON.stringify(report,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='WorldForge-3.3.15-performance.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);};
$('mobilePerfToggle').onclick=()=>{applyMenuPreferences({...menuPreferences,performanceHUD:!menuPreferences.performanceHUD},true);$('mobilePerfToggle').textContent=menuPreferences.performanceHUD?'Skjul performancepanel':'Vis performancepanel';};
$('betaCopy').onclick=async()=>{renderBetaDiagnostics();try{if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText($('betaReport').value);$('betaStatus').textContent='Testrapport kopieret.';}catch{$('betaReport').focus();$('betaReport').select();$('betaStatus').textContent='Markér og kopiér rapporten manuelt.';}};
$('menuFullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(app.requestFullscreen)await app.requestFullscreen();else status('Brug Tilføj til hjemmeskærm i Safari for fuld skærm.');}catch{status('Fuld skærm kunne ikke aktiveres.');}};
function closeMobileMenu(){const wasOpen=noticePause;clearInput();noticePause=false;$('mobilePanel').hidden=true;$('mobileMenu').setAttribute('aria-expanded','false');if(wasOpen){syncQuestHUD();syncInventoryHUD();}}
$('mobileMenu').onclick=()=>{if(!$('mobilePanel').hidden){closeMobileMenu();return;}resetCanvasInput();clearInput();noticePause=true;$('talkButton').hidden=true;syncQuestHUD();syncInventoryHUD();$('mobilePanel').hidden=false;$('mobileMenu').setAttribute('aria-expanded','true');$('mobileRoom').hidden=$('room').hidden;$('mobileRoom').textContent=$('room').textContent;};
$('mobileContinue').onclick=closeMobileMenu;$('mobileRestart').onclick=()=> $('restart').click();$('mobileBuild').onclick=()=> $('build').click();$('mobileHub').onclick=()=> $('hub').click();$('mobileRoom').onclick=()=>{$('room').click();closeMobileMenu();};
$('mobileMission').onclick=()=>{let on=document.querySelector('.hud').classList.toggle('mission-open');$('mobileMission').setAttribute('aria-expanded',String(on));};
function suspendMobile(){stopFrame();resetCanvasInput();clearInput();flushRecovery(true);resetFrameClock();if(audioContext?.state==='running')void audioContext.suspend().catch(()=>{});}
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendMobile();else{clearInput();resetFrameClock();scheduleFrame();}});
window.addEventListener('pagehide',suspendMobile);window.addEventListener('pageshow',()=>{clearInput();resetFrameClock();scheduleFrame();});
let lastCanvasBox=null,layoutFrame=0;
function onViewportChange(){if(layoutFrame)return;layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;const r=canvas.getBoundingClientRect(),box={width:r.width,height:r.height};stickRect=null;if(CP.viewportChanged(lastCanvasBox,box)){resetCanvasInput();clearInput();resetFrameClock();}lastCanvasBox=box;nextDrawAt=0;window.dispatchEvent(new Event('wf-platform-layout'));scheduleFrame();});}
window.addEventListener('resize',onViewportChange,{passive:true});window.addEventListener('orientationchange',onViewportChange,{passive:true});document.addEventListener('fullscreenchange',onViewportChange);window.visualViewport?.addEventListener('resize',onViewportChange,{passive:true});if(typeof ResizeObserver==='function')new ResizeObserver(onViewportChange).observe(canvas);
window.addEventListener('blur',()=>{clearInput();});
const standalone=()=>window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true;
function updateMobileStatus(){$('mobileInstallStatus').textContent=standalone()?'WorldForge kører som app.':'På iPhone: Åbn i Safari, tryk Del og vælg Føj til hjemmeskærm.';$('mobileNetworkStatus').textContent=navigator.onLine?'Forbindelse online':'Offline · lokale verdener kan bruges med cachede filer.';}
window.addEventListener('online',updateMobileStatus);window.addEventListener('offline',updateMobileStatus);updateMobileStatus();
$('mobileOffline').onclick=async()=>{
 const b=$('mobileOffline'),s=$('mobileOfflineStatus');b.disabled=true;s.textContent='Kontrollerer browserens cache…';
 let channel,timer;try{
  if(!navigator.serviceWorker)throw Error('Offlinecache understøttes ikke.');
  const registration=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Offlinecache er endnu ikke klar. Genindlæs spillet online.')),10000);})]);clearTimeout(timer);
  if(!registration.active)throw Error('Offlinecache er endnu ikke klar.');
  channel=new MessageChannel();await new Promise((resolve,reject)=>{
   timer=setTimeout(()=>reject(Error('Forbindelsen til offlinecache blev afbrudt. Prøv igen online.')),180000);
   channel.port1.onmessage=({data})=>{if(data.type==='progress')s.textContent='Offlinepakke: '+data.done+' / '+data.total+' filer';else if(data.type==='done'){s.textContent='Offlinepakke gemt ('+data.total+' filer). Browseren kan senere frigive cache.';resolve();}else if(data.type==='error')reject(Error(data.message));};
   registration.active.postMessage({type:'WF_OFFLINE_PREPARE'},[channel.port2]);
  });
 }catch(e){s.textContent='Offlinepakke ikke komplet: '+String(e.message||e);}finally{clearTimeout(timer);channel?.port1.close();b.disabled=false;}
};
$('recoverDraft').onclick=()=>{if(!allowReplace())return;const record=storage.get('wf-recovery',null);if(!record?.world)return;try{replace(record.world,'Kladde gendannet');currentId=record.id||'';markDirty();saveLabel('Kladde gendannet');scheduleRecovery();}catch(err){status('Kladde kunne ikke åbnes: '+err.message);}};$('hub').onclick=()=>openHub('home');$('resume').onclick=()=>setMode('build');$('restart').onclick=restartAdventureWorld;$('channel').onchange=e=>channel=+e.target.value;
// A small interface for the optional community client; no online services needed offline.
window.WorldForge={getWorld:()=>clone(world),loadWorld:(w,id)=>{if(!allowReplace())return false;replace(validate(w),'Onlineverden indlæst');playWorldId=id||'';setMode('play');return true;},getPosition:()=>mode==='play'&&$('hubPanel').hidden?{x:player.x,y:player.y,z:player.z}:null,setPeers:p=>remotePlayers=Array.isArray(p)?p:[],card, status,openHub};
let activeDrawer=null;
function isCompactEditor(){return window.matchMedia?window.matchMedia('(max-width: 1050px), (pointer:coarse)').matches:false;}
function setDrawer(name){
 activeDrawer=name;app.classList.toggle('drawer-library',name==='library');app.classList.toggle('drawer-inspector',name==='inspector');app.classList.toggle('drawer-world',name==='world');
 for(const [id,key] of [['openLibrary','library'],['openInspector','inspector'],['openWorld','world']]){$(id).classList.toggle('active',name===key);$(id).setAttribute('aria-expanded',String(name===key));}
}
function toggleDrawer(name){if(!isCompactEditor()&&name!=='world'){if(activeDrawer==='world')setDrawer(null);const closed=app.classList.toggle(name+'-collapsed');const btn=$(name==='library'?'openLibrary':'openInspector');btn.setAttribute('aria-expanded',String(!closed));btn.classList.toggle('active',!closed);return;}setDrawer(activeDrawer===name?null:name);}
$('openLibrary').onclick=()=>toggleDrawer('library');$('openInspector').onclick=()=>toggleDrawer('inspector');$('openWorld').onclick=()=>toggleDrawer('world');
for(const [id,name] of [['closeLibrary','library'],['closeInspector','inspector'],['closeWorld','world']])$(id).onclick=()=>{if(!isCompactEditor()&&name!=='world'){app.classList.add(name+'-collapsed');const btn=$(name==='library'?'openLibrary':'openInspector');btn.setAttribute('aria-expanded','false');btn.classList.remove('active');}else setDrawer(null);};
$('assetSearch').oninput=renderTools;
$('quickUndo').onclick=()=> $('undo').onclick();$('quickRedo').onclick=()=> $('redo').onclick();
$('graphicsMode').onchange=ev=>applyMenuPreferences({...menuPreferences,graphics:ev.target.value},true);$('environmentQuality').onchange=ev=>applyMenuPreferences({...menuPreferences,environment:ev.target.value},true);$('drawerFullscreen').onclick=()=>{setDrawer(null);$('fullscreen').onclick();};$('drawerExport').onclick=()=> $('export').onclick();$('drawerImport').onclick=()=> $('import').onclick();$('quickSave').onclick=()=> $('save').onclick();$('quickPlay').onclick=()=> $('play').onclick();$('worldCheck').onclick=showWorldChecks;
$('quickSelect').onclick=()=>{$('selectObject').onclick();if(isCompactEditor())setDrawer(null);};
$('quickMove').onclick=()=>{$('moveObject').onclick();if(isCompactEditor())setDrawer(null);};
$('quickRotate').onclick=()=>setTransform('rotation',O.angle(((draft||selection())?.rotation??placementRot)+rotationStep));
$('quickScaleDown').onclick=()=>setTransform('scale',clamp(((draft||selection())?.scale??placementScale)-.1,.25,3));
$('quickScaleUp').onclick=()=>setTransform('scale',clamp(((draft||selection())?.scale??placementScale)+.1,.25,3));
$('quickDelete').onclick=deleteSelected;
$('quickCopy').onclick=()=>{$('copyObject').onclick();if(isCompactEditor())setDrawer(null);};

window.WFBuilderUI={
 catalogue(cat){return (categories[cat]||[]).map(([id,symbol,label])=>({id,cat,label,symbol}));},
 thumbnail(id){return id==='enemy'?SLIME_ICON:makeThumbnail(id)||'';},
 selectTool(id){for(const [cat,items] of Object.entries(categories)){const entry=items.find(v=>v[0]===id);if(entry)return chooseBuilderTool(id,cat,entry[2]);}return false;},
 state(){return {tool:tool==='loot'&&lootTemplate.weapon!=='none'?'pickup-'+lootTemplate.weapon:tool,editorInput,selected:!!selection(),draft:!!draft,terrain:isTerrainTool(),label:Object.values(categories).flat().find(v=>v[0]===tool)?.[2]||tool};}
};
profile=P.normalize(profile,campaigns);applyMenuPreferences(menuPreferences);world=load();renderRestorePoints();currentId=recoveryLoaded?recoveredId:storage.get('wf-current-id','');dirty=recoveryLoaded;renderTools();setMode('build');openHub();saveLabel(recoveryLoaded?'Kladde gendannet':'Lokal lagring klar');frameLoopReady=true;window.WFReady=true;$('bootWarning').hidden=true;scheduleFrame();canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();stopLevelLoading();contextLost=true;renderStopped=true;stopFrame();betaError='context-lost';perfMonitor.event('context-lost');clearInput();try{finishStroke();}catch{}flushRecovery(true);$('mobileRecovery').hidden=false;$('mobileRecoveryText').textContent='Grafikforbindelsen blev afbrudt. Din lokale kladde er forsøgt gemt. Du kan genindlæse med lettere grafik.';});
canvas.addEventListener('webglcontextrestored',()=>{if(!contextLost||!engine||restoreAttempts>=1)return;restoreAttempts++;contextLost=false;try{renderStopped=false;rebuild();resetFrameClock();$('mobileRecovery').hidden=true;betaError='';perfMonitor.event('context-restored');scheduleFrame();}catch(e){renderStopped=true;$('mobileRecovery').hidden=false;}});
})();
