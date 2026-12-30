// WF_ADVENTURER_V41 – WorldForge 1.8.0.5
import {createModelCharacters} from './character-model.mjs';
// Original WorldForge character prototypes. Mesh parts and rig are created once,
// then animated via hierarchical transforms, without rebuilding geometry per frame.
function createLegacyCharacters(T,scene,shadows){
  const sphere=new T.SphereGeometry(1,20,14),cube=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(1,1,1,20),cone=new T.ConeGeometry(1,1,18),ring=new T.TorusGeometry(1,.17,10,24);
  const mat=(color,roughness=.82,metalness=0,emissive=0)=>new T.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity:emissive?.65:0});
  const m={skin:mat('#efb786'),hair:mat('#54352c'),cloth:mat('#4376bd'),shirt:mat('#efe0c6'),pants:mat('#644b3b'),boot:mat('#45382e'),sole:mat('#232b36'),leather:mat('#895831'),gold:mat('#e4b44f',.42,.25),steel:mat('#bfcddd',.28,.45),dark:mat('#292534'),white:mat('#fff5e3'),iris:mat('#49372c'),lens:mat('#64ccec',.22,.13),scarf:mat('#cb403a'),purple:mat('#8951bd'),glow:mat('#ffd57b',.5,0,0xffa93c),magic:mat('#70d9ff',.4,0,0x269bdd)};
  function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;}
  function part(parent,geo,material,x,y,z,sx,sy,sz){const o=new T.Mesh(geo,material);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=shadows;o.receiveShadow=false;parent.add(o);return o;}
  const ell=(p,ma,x,y,z,a,b,c)=>part(p,sphere,ma,x,y,z,a,b,c);
  const box=(p,ma,x,y,z,a,b,c)=>part(p,cube,ma,x,y,z,a,b,c);
  function cyl(p,ma,x,y,z,r,h,d=r){return part(p,cylinder,ma,x,y,z,r,h,d);}
  const root=group(scene),body=group(root,0,.52,0),head=group(body,0,.72,.015);
  root.visible=false;
  // Face, ears, cheeks, expressive eyes, nose, lips and raised brows.
  ell(head,m.skin,0,0,0,.29,.30,.255);
  for(const s of [-1,1]){
    ell(head,m.skin,s*.285,-.015,0,.063,.087,.05);
    ell(head,m.white,s*.103,.035,.224,.073,.085,.037);
    ell(head,m.iris,s*.102,.032,.254,.045,.059,.022);
    ell(head,m.dark,s*.102,.032,.270,.026,.037,.012);
    ell(head,m.white,s*.114,.053,.281,.012,.014,.007);
    const brow=ell(head,m.hair,s*.108,.147,.222,.076,.022,.028);brow.rotation.z=s*.12;
  }
  ell(head,m.skin,0,-.045,.256,.052,.045,.047);
  ell(head,m.dark,0,-.123,.228,.085,.028,.021);ell(head,m.white,0,-.116,.245,.060,.012,.008);
  ell(head,m.hair,0,.16,-.028,.304,.19,.255);
  const explorerHair=group(head),builderHair=group(head);
  for(let i=0;i<5;i++){const o=part(explorerHair,cone,m.hair,-.205+i*.087,.244+Math.sin(i)*.027,.073,.104,.25,.115);o.rotation.z=-.52+i*.18;o.rotation.x=.16;}
  ell(explorerHair,m.hair,-.20,.045,-.065,.104,.15,.13);ell(explorerHair,m.hair,.20,.045,-.065,.104,.15,.13);
  ell(builderHair,m.hair,0,.295,-.12,.172,.158,.17);ell(builderHair,m.gold,0,.26,-.12,.129,.036,.13);
  for(const s of [-1,1]){const lock=ell(builderHair,m.hair,s*.217,.043,.095,.086,.20,.10);lock.rotation.z=s*.29;}
  // Goggles sit on the forehead and can be swapped with a crown or no head gear.
  const goggles=group(head,0,.196,.183);
  box(goggles,m.leather,0,-.012,-.045,.46,.065,.30);
  for(const s of [-1,1]){
    ell(goggles,m.steel,s*.103,0,.045,.103,.085,.048);
    ell(goggles,m.lens,s*.103,0,.083,.075,.060,.025);
    ell(goggles,m.white,s*.123,.024,.104,.018,.012,.006);
  }
  box(goggles,m.gold,0,0,.065,.07,.037,.045);
  const crown=group(head,0,.252,0);cyl(crown,m.gold,0,.04,0,.198,.09,.19);
  for(let i=0;i<6;i++)part(crown,cone,m.gold,Math.cos(i*Math.PI/3)*.16,.135,Math.sin(i*Math.PI/3)*.16,.054,.15,.054);
  // Tailored torso, shirt collar, belts, buckle and backpack.
  ell(body,m.cloth,0,.265,0,.239,.31,.161);ell(body,m.pants,0,.025,0,.207,.13,.144);
  cyl(body,m.shirt,0,.53,0,.094,.12,.095);
  const sash=ell(body,m.leather,0,.105,0,.242,.067,.171);
  box(body,m.gold,0,.105,.178,.105,.075,.032);box(body,m.dark,0,.105,.198,.052,.035,.012);
  const adventurerGear=group(body),builderGear=group(body);
  ell(adventurerGear,m.scarf,0,.505,0,.155,.077,.135);
  const scarfTail=box(adventurerGear,m.scarf,-.12,.435,-.13,.14,.22,.038);scarfTail.rotation.z=-.35;
  for(const s of [-1,1]){const strap=box(adventurerGear,m.leather,s*.125,.305,.149,.055,.34,.031);strap.rotation.z=s*.08;}
  const pack=ell(body,m.leather,0,.30,-.222,.212,.244,.124);
  box(body,m.gold,0,.23,-.342,.073,.06,.025);
  const roll=cyl(body,m.shirt,0,.56,-.224,.075,.38,.075);roll.rotation.z=Math.PI/2;
  for(const s of [-1,1]){const strap=cyl(body,m.leather,s*.13,.56,-.224,.082,.041,.082);strap.rotation.z=Math.PI/2;}
  const lantern=group(adventurerGear,-.244,.065,-.01);
  box(lantern,m.leather,0,0,0,.10,.15,.095);box(lantern,m.glow,0,0,.051,.073,.102,.018);box(lantern,m.gold,0,.083,0,.115,.027,.11);box(lantern,m.gold,0,-.083,0,.115,.028,.11);
  box(builderGear,m.purple,0,.205,.157,.29,.37,.056);box(builderGear,m.shirt,0,.20,.191,.11,.10,.012);
  box(builderGear,m.leather,.20,.075,.11,.105,.13,.11);
  box(builderGear,m.magic,.20,.17,.13,.063,.10,.065);
  const book=box(builderGear,m.purple,-.23,.13,.10,.12,.20,.13);book.rotation.z=.10;
  box(builderGear,m.gold,-.23,.13,.18,.11,.16,.02);
  // Independent shoulder and hip pivots allow a real alternating stride.
  const arms=[],legs=[];
  for(const s of [-1,1]){
    const arm=group(body,s*.236,.405,0);
    ell(arm,m.shirt,0,-.06,0,.092,.13,.091);
    ell(arm,m.skin,0,-.20,0,.064,.125,.065);
    ell(arm,m.leather,0,-.30,0,.077,.085,.073);
    ell(arm,m.skin,s*.019,-.346,.01,.054,.055,.054);
    arms.push(arm);
    const leg=group(root,s*.116,.52,0);
    ell(leg,m.pants,0,-.137,0,.105,.17,.104);
    ell(leg,m.boot,0,-.325,.012,.108,.13,.116);
    ell(leg,m.boot,0,-.445,.058,.116,.087,.165);
    box(leg,m.sole,0,-.493,.061,.215,.035,.30);
    box(leg,m.gold,0,-.338,.123,.07,.048,.025);
    legs.push(leg);
  }
  // Tools are original stylized meshes; equipment is cosmetic at this milestone.
  const sword=group(arms[1],0,-.31,.11);
  cyl(sword,m.leather,0,.015,0,.032,.15);
  box(sword,m.gold,0,.10,0,.235,.047,.061);
  box(sword,m.steel,0,.35,0,.125,.46,.048);
  part(sword,cone,m.steel,0,.63,0,.09,.17,.040);
  const hammer=group(arms[1],0,-.30,.10);
  cyl(hammer,m.leather,0,.11,0,.035,.40);
  box(hammer,m.steel,0,.31,0,.27,.15,.17);
  box(hammer,m.magic,0,.31,.093,.13,.084,.026);
  let phase=0,last=0;
  function update(s){
    root.visible=!!s;if(!s)return;
    const w=s.world||{},isBuilder=w.hero==='builder',inBuild=s.mode==='build';
    root.position.set(s.x,s.y,s.z);root.rotation.y=s.dir||0;
    m.skin.color.set(({sand:'#efb786',amber:'#c48b62',umber:'#82543c'})[w.skin]||'#efb786');
    m.hair.color.set(({brown:'#60392b',black:'#25252e',gold:'#d5a548',pink:'#ae458d'})[w.hair]||'#60392b');
    m.cloth.color.set(({blue:'#4376bd',green:'#39965c',red:'#bc5149',purple:'#8850b6'})[w.outfit]||'#4376bd');
    explorerHair.visible=!isBuilder;builderHair.visible=isBuilder;adventurerGear.visible=!isBuilder;builderGear.visible=isBuilder;
    goggles.visible=w.hat==='cap';crown.visible=w.hat==='crown';
    sword.visible=!inBuild&&s.weapon!=='hammer';hammer.visible=inBuild||s.weapon==='hammer';
    const now=s.now||0,dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
    const speed=inBuild?0:Math.min(1,Math.max(0,s.speed||0));
    const airborne=!inBuild&&s.grounded===false,landing=!inBuild&&(s.landUntil||0)>now,building=inBuild&&(s.buildUntil||0)>now;
    phase+=dt*speed*12;
    const run=Math.max(0,Math.min(1,(speed-.40)/.32));const stride=Math.sin(phase)*(.48+.43*run)*Math.min(1,speed*3);
    const bob=(.5-.5*Math.cos(2*phase-.5))*speed*(.023+.026*run)+Math.sin(now*.003)*.009;
    const size=[.5,.7,1].includes(w.heroScale)?w.heroScale:.5;
    root.scale.set(size,size*(landing?.93:1),size);
    body.position.y=.52+(airborne?.025:landing?-.035:bob);
    body.rotation.x=airborne?-.13:(.065+.43*run+.035*Math.sin(2*phase-.6))*Math.min(1,speed*4);
    body.rotation.z=speed*Math.sin(phase)*(.045+.025*run);
    head.rotation.z=-body.rotation.z*.65;
    head.rotation.x=airborne?-.08:-(.04+.26*run)*Math.min(1,speed*4);
    for(let i=0;i<2;i++){
      const sign=i===0?1:-1;legs[i].rotation.x=airborne?sign*.28:stride*sign;legs[i].rotation.z=0;
      arms[i].rotation.x=airborne?-1.05:stride*-sign*1.12;
      arms[i].rotation.z=sign*.12;
    }
    if(!inBuild){arms[1].rotation.x-=.32;const p=s.attackProgress;if(Number.isFinite(p)&&p>=0&&p<1){const swing=Math.sin(p*Math.PI);if(s.airAttack){arms[1].rotation.x=p<.42?-1.2-3.1*Math.sin(p/.42*Math.PI*.65):-2.3+2.7*(p-.42)/.58;arms[0].rotation.x=arms[1].rotation.x*.65;body.rotation.x=.45*swing;legs[0].rotation.x=-.65*swing;legs[1].rotation.x=.4*swing;}else{arms[1].rotation.x=-.65-1.6*swing;arms[1].rotation.z=-.85+1.6*p;}body.rotation.y=(p-.5)*.8;}else body.rotation.y=Math.cos(phase-.25)*speed*.26;}else body.rotation.y=0;
    if(building){arms[1].rotation.x=-1.85+Math.sin(now*.022)*.65;body.rotation.z=.08;}
    scarfTail.rotation.x=.12+speed*.45+Math.sin(now*.009)*.10;
  }
  return {update};
}

export function createCharacters(T,scene,shadows){
  const legacy=createLegacyCharacters(T,scene,shadows);
  return createModelCharacters(T,scene,shadows,legacy);
}
