// WorldForge Adventurer V4.1 – Three.js r169 skin/animation adapter.
// This module never changes gameplay or collision state. Legacy visuals remain a fallback.
import {enhancedClips,GAIT} from './animation-clips.mjs';
const LOADER='https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/GLTFLoader.js';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const MODEL_VERSION='4.1';
export const LEGACY_HERO_HEIGHT=1.55; // keep the existing world scale, not a 1.8-unit hero
const ATTACKS=['Attack','Attack2','Attack3'];
const MANUAL=new Set([...ATTACKS,'AirAttack','Jump','Fall','Land','Build']);
const isAttack=name=>ATTACKS.includes(name);
export function attackClip(index){return ATTACKS[((Number.isInteger(index)?index:0)%3+3)%3];}
export function supportsAppearance(w={}){
  w=w||{};
  // The texture atlas is baked. Do not silently pretend other colors are supported.
  return (!w.hero||w.hero==='adventurer')&&(!w.skin||w.skin==='sand')&&
    (!w.hair||w.hair==='brown')&&(!w.outfit||w.outfit==='blue')&&
    (!w.hat||w.hat==='cap'||w.hat==='none');
}
export function chooseAnimation(s){
  const now=Number(s.now)||0,speed=clamp(Number(s.speed)||0);
  if(s.mode==='build'){
    if((s.buildUntil||0)>now)return {name:'Build',progress:clamp(1-(s.buildUntil-now)/360)};
    return {name:'Idle',rate:1};
  }
  if(s.airAttack===true&&Number.isFinite(s.attackProgress)&&s.attackProgress>=0&&s.attackProgress<1)return {name:'AirAttack',progress:s.attackProgress};
  if(s.grounded===false){
    const scale=[.5,.7,1].includes(s.world?.heroScale)?s.world.heroScale:.5;
    const vy=Number(s.vy)||0;
    const launch=5.4+.8*scale;
    if(vy<0)return {name:'Fall',progress:clamp(-vy/launch)};
    return {name:'Jump',progress:clamp(1-vy/launch)};
  }
  if(Number.isFinite(s.attackProgress)&&s.attackProgress>=0&&s.attackProgress<1)return {name:attackClip(s.attackIndex),progress:s.attackProgress};
  if((s.landUntil||0)>now)return {name:'Land',progress:clamp(1-(s.landUntil-now)/(s.landDuration||280))};
  if(s.sprint===true&&speed>.75)return {name:'Sprint',rate:1.05};
  if(speed>.65)return {name:'Run',rate:.75+.40*speed};
  if(speed>.035)return {name:'Walk',rate:.65+.7*speed};
  return {name:'Idle',rate:1};
}

// Continuous gait blend and disjoint upper/lower body animation layers.
const UPPER=/^(Spine|Chest|Neck|Head|(?:Left|Right)(?:UpperArm|ForeArm|Hand))$/;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export function gaitWeights(speed,sprint=false){
  speed=clamp(Number(speed)||0);
  const move=smooth(.025,.14,speed),run=smooth(.38,.66,speed);
  const fast=sprint?smooth(.75,1,speed):0;
  return new Map([['Idle',1-move],['Walk',move*(1-run)],['Run',move*run*(1-fast)],['Sprint',move*run*fast]]);
}
// During each stance a foot moves backwards by travel; dividing by stance
// yields full-cycle ground travel. Blend distances before converting to phase.
export function gaitCycleDistance(weights,scale){
 const total=['Walk','Run','Sprint'].reduce((sum,k)=>sum+(weights.get(k)||0),0);
 if(total<=1e-8)return 0;
 return scale*LEGACY_HERO_HEIGHT/1.8*['Walk','Run','Sprint'].reduce((sum,k)=>sum+(weights.get(k)||0)*GAIT[k].travel/GAIT[k].stance,0)/total;
}
export function advanceGaitPhase(phase,distance,weights,scale){
 const stride=gaitCycleDistance(weights,scale);
 return stride>0&&Number.isFinite(distance)?(phase+Math.max(0,distance)/stride)%1:phase;
}
export function approachWeights(from,target,dt,tau=.09){
  if(!from.size)return new Map([...target].filter(([,v])=>v>0));
  const alpha=1-Math.exp(-Math.max(0,dt)/tau),out=new Map();
  for(const k of new Set([...from.keys(),...target.keys()])){
    const v=(from.get(k)||0)*(1-alpha)+(target.get(k)||0)*alpha;
    if(v>.0005)out.set(k,v);
  }
  const total=[...out.values()].reduce((a,b)=>a+b,0);
  return total?new Map([...out].map(([k,v])=>[k,v/total])):new Map(target);
}
export function layerTargets(s){
  const next=chooseAnimation(s),gait=gaitWeights(s.mode==='build'?0:s.speed,s.sprint===true);
  const all=['Jump','Fall','Land','Build','AirAttack'].includes(next.name)?new Map([[next.name,1]]):gait;
  return {next,lower:all,upper:isAttack(next.name)?new Map([[next.name,1]]):all};
}
function prepareLayers(T,model,mixer,clips){
  // Sparse clips need explicit rest channels to avoid inheriting another pose.
  const channels=new Map();
  for(const clip of clips)for(const tr of clip.tracks){
    const dot=tr.name.lastIndexOf('.'),node=tr.name.slice(0,dot),property=tr.name.slice(dot+1);
    const bone=model.getObjectByName(node);
    if(!bone||!['quaternion','position','scale'].includes(property)||!bone[property]?.toArray)throw new Error('Unsupported rig channel: '+tr.name);
    channels.set(tr.name,{node,property,rest:bone[property].toArray()});
  }
  const layers={upper:{actions:new Map(),weights:new Map()},lower:{actions:new Map(),weights:new Map()}};
  for(const clip of clips){
    const authored=new Map(clip.tracks.map(t=>[t.name,t])),parts={upper:[],lower:[]};
    for(const [name,c] of channels){
      const layer=UPPER.test(c.node)?'upper':'lower';
      const Track=c.property==='quaternion'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
      parts[layer].push(authored.get(name)?.clone()||new Track(name,[0,clip.duration],[...c.rest,...c.rest]));
    }
    for(const key of ['upper','lower']){
      if(key==='lower'&&isAttack(clip.name))continue;
      if(!parts[key].length)throw new Error('Missing '+key+' body channels');
      const part=new T.AnimationClip(clip.name+'_'+key,clip.duration,parts[key]);
      const action=mixer.clipAction(part);
      action.setLoop(MANUAL.has(clip.name)?T.LoopOnce:T.LoopRepeat,MANUAL.has(clip.name)?1:Infinity);
      action.clampWhenFinished=MANUAL.has(clip.name);
      layers[key].actions.set(clip.name,action);
    }
  }
  return layers;
}
function applyLayer(layer,target,dt,tau,phase,idleTime,progress){
  const weights=approachWeights(layer.weights,target,dt,tau);
  for(const [name,w] of weights){
    const action=layer.actions.get(name);
    if(!action)throw new Error('Missing layer action: '+name);
    if(!layer.weights.has(name))action.reset().play();
    const duration=action.getClip().duration;
    action.enabled=true;action.paused=true;action.setEffectiveWeight(w);
    const p=name==='Idle'?(idleTime/duration)%1:MANUAL.has(name)?(progress.get(name)||0):phase;
    action.time=clamp(p,0,.999999)*duration;
  }
  for(const name of layer.weights.keys())if(!weights.has(name))layer.actions.get(name).stop();
  layer.weights=weights;
}
function resetLayers(mixer,layers){
  mixer?.stopAllAction();
  if(layers)for(const layer of Object.values(layers))layer.weights.clear();
}

export function selectQuality(params=new URLSearchParams(),coarse=false){
  const q=params.get('heroQuality');return q==='desktop'||q==='mobile'?q:coarse?'mobile':'desktop';
}
function browserOptions(){
  return {params:new URLSearchParams(globalThis.location?.search||''),coarse:!!globalThis.matchMedia?.('(pointer: coarse)').matches};
}
export function createModelCharacters(T,scene,shadows,legacy,options={}){
  const {params,coarse}=browserOptions();
  const config={params,coarse,...options};
  const root=new T.Group();root.name='WF_Adventurer_V4_1';root.visible=false;scene.add(root);
  let status='unloaded',mixer=null,layers=null,lastTime=null,model=null;
  let equipment=null;
  let phase=0,idleTime=0,lastState=null,leanX=0,leanZ=0,chest=null,chestPose=null,leanQ=null,leanEuler=null,animation='Idle';
  const progress=new Map();
  const quality=selectQuality(config.params,config.coarse);
  let loadedQuality=null;
  const assetUrl=q=>new URL(`./assets/characters/adventurer-${q}.glb`,import.meta.url).href;
  const log=(...args)=>{if(!config.silent)console.warn('[WorldForge character]',...args);};
  async function load(){
    if(status!=='unloaded'||config.params.has('classicHero'))return;
    status='loading';
    try{
      const loadAsset=config.loadAsset|| (async url=>{const {GLTFLoader}=await import(LOADER);return new GLTFLoader().loadAsync(url);});
      const required=['Idle','Walk','Run','Jump','Land','Attack','Build'];
      async function attempt(q){
        let timer;try{
          const gltf=await Promise.race([loadAsset(assetUrl(q)),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Character load timed out')),config.timeoutMs||15000);})]);
          if(!gltf?.scene||!Array.isArray(gltf.animations)||!required.every(name=>gltf.animations.some(c=>c.name===name&&Number.isFinite(c.duration)&&c.duration>0)))throw new Error('Invalid character GLB or missing animations');
          loadedQuality=q;return gltf;
        }finally{clearTimeout(timer);}
      }
      let gltf;try{gltf=await attempt(quality);}
      catch(err){if(quality==='mobile')throw err;log('2K asset unavailable; loading 1K instead.',err);gltf=await attempt('mobile');}
      model=gltf.scene;model.traverse(o=>{if(o.isMesh){o.castShadow=!!shadows;o.receiveShadow=false;if(o.isSkinnedMesh)o.frustumCulled=false;}});
      mixer=new T.AnimationMixer(model);
      const clips=config.params.has('originalClips')?gltf.animations:enhancedClips(T,model,gltf.animations);
      // Original-clips mode retains the new state machine using source aliases.
      if(config.params.has('originalClips')){const jump=clips.find(c=>c.name==='Jump').clone(),run=clips.find(c=>c.name==='Run').clone();jump.name='Fall';run.name='Sprint';const a2=clips.find(c=>c.name==='Attack').clone(),a3=a2.clone();a2.name='Attack2';a3.name='Attack3';const air=clips.find(c=>c.name==='Attack').clone();air.name='AirAttack';clips.push(jump,run,a2,a3,air);}
      layers=prepareLayers(T,model,mixer,clips);
      if(!required.every(k=>layers.upper.actions.has(k)&&(k==='Attack'||layers.lower.actions.has(k))))throw new Error('Missing WorldForge animation clips');
      chest=model.getObjectByName('Chest');
      if(chest){chestPose=new T.Quaternion();leanQ=new T.Quaternion();leanEuler=new T.Euler(0,0,0,'YXZ');}
      root.add(model);status='ready';
      // Equipment loads independently: a missing weapon never breaks the hero.
      const hand=model.getObjectByName('RightHand');
      if(hand){
       const socket=new T.Group();socket.name='WeaponGrip';socket.position.set(-.012,-.045,.018);
       // Asset +Y becomes palm-forward +Z. Both assets share grip origin.
       socket.rotation.set(Math.PI/2,0,0);socket.scale.setScalar(.78);
       hand.add(socket);equipment={socket,sword:null,hammer:null};
       for(const key of ['sword','hammer'])void (async()=>{try{
        const {GLTFLoader}=await import(LOADER);
        const asset=await new GLTFLoader().loadAsync(new URL('./assets/weapons/ruby-'+key+'.gltf',import.meta.url).href);
        if(!asset?.scene)return;asset.scene.visible=false;
        asset.scene.traverse(o=>{if(o.isMesh){o.castShadow=!!shadows;o.receiveShadow=false;}});
        socket.add(asset.scene);equipment[key]=asset.scene;
       }catch(err){log('Weapon asset unavailable:',key,err);}})();
      }
    }catch(err){status='error';root.visible=false;log('Using original character:',err);}
  }
  function update(s){
    const now=Number(s?.now)||0,rawDt=lastTime===null?0:(now-lastTime)/1000;
    const dt=clamp(rawDt,0,.10);lastTime=now;
    const wanted=!!s&&supportsAppearance(s.world)&&!config.params.has('classicHero');
    if(wanted&&status==='unloaded')void load();
    if(!wanted||status!=='ready'){
      if(lastState){if(chest)chest.quaternion.copy(chestPose);resetLayers(mixer,layers);}
      lastState=null;phase=idleTime=leanX=leanZ=0;progress.clear();root.visible=false;legacy.update(s);return;
    }
    try{
      legacy.update(null);root.visible=true;
      if(![s.x,s.y,s.z].every(Number.isFinite)){root.visible=false;legacy.update(null);return;}
      const dir=Number.isFinite(s.dir)?s.dir:0;
      const discontinuity=!lastState||rawDt>.30||rawDt<0||lastState.mode!==s.mode||
        Math.hypot(s.x-lastState.x,s.y-lastState.y,s.z-lastState.z)>1.5;
      if(lastState&&chest)chest.quaternion.copy(chestPose);
      if(discontinuity){resetLayers(mixer,layers);phase=idleTime=leanX=leanZ=0;progress.clear();}
      root.position.set(s.x,s.y,s.z);root.rotation.y=dir;
      const scale=[.5,.7,1].includes(s.world?.heroScale)?s.world.heroScale:.5;
      root.scale.setScalar(scale*LEGACY_HERO_HEIGHT/1.8);
      const {next,lower,upper}=layerTargets(s);
      animation=isAttack(next.name)?next.name+(s.speed>.035?' + locomotion':''):next.name;
      const speed=s.mode==='build'?0:clamp(Number(s.speed)||0);
      if(!discontinuity){
        // Advance phase by actual grounded path distance, not time alone.
        // Animation Studio supplies previewDistance when standing in place.
        const travelled=Number.isFinite(s.gaitDistance)&&Number.isFinite(lastState.gaitDistance)?Math.max(0,s.gaitDistance-lastState.gaitDistance):Number.isFinite(s.previewDistance)?Math.max(0,s.previewDistance):Math.hypot(s.x-lastState.x,s.z-lastState.z);
        const gait=gaitWeights(speed,s.sprint===true);
        if(s.grounded!==false&&lastState.grounded!==false&&s.mode!=='build'&&next.name!=='AirAttack'&&next.name!=='Land')phase=advanceGaitPhase(phase,travelled,gait,scale);
        idleTime+=dt;
      }
      if(MANUAL.has(next.name))progress.set(next.name,config.params.has('originalClips')&&next.name==='Fall'?.5+.44*clamp(next.progress):config.params.has('originalClips')&&next.name==='Jump'?.07+.43*clamp(next.progress):clamp(next.progress));
      const lowerTau=next.name==='AirAttack'?.025:next.name==='Jump'||next.name==='Fall'||next.name==='Land' ? .025 : next.name==='Build' ? .06 : .105;
      const upperTau=isAttack(next.name) ? .018 : lowerTau;
      applyLayer(layers.lower,lower,dt,lowerTau,phase,idleTime,progress);
      applyLayer(layers.upper,upper,dt,upperTau,phase,idleTime,progress);
      mixer.update(0);
      if(equipment){const key=s.mode==='build'?'hammer':s.weapon==='hammer'?'hammer':'sword';for(const k of ['sword','hammer'])if(equipment[k])equipment[k].visible=k===key;}
      // Bounded chest-only lean; never modify collision or player position.
      if(chest){
        const grounded=s.mode!=='build'&&s.grounded!==false;
        const turn=!discontinuity&&dt>0?Math.atan2(Math.sin(dir-lastState.dir),Math.cos(dir-lastState.dir))/dt:0;
        const locomotion=grounded&&['Idle','Walk','Run','Sprint'].includes(next.name);
        const targetX=0,targetZ=locomotion?clamp(-turn*.012,-.065,.065)*speed:0;
        const alpha=discontinuity?1:1-Math.exp(-dt/.10);
        leanX+=(targetX-leanX)*alpha;leanZ+=(targetZ-leanZ)*alpha;
        chestPose.copy(chest.quaternion);
        leanEuler.set(leanX,0,leanZ,'YXZ');leanQ.setFromEuler(leanEuler);chest.quaternion.multiply(leanQ);
      }
      lastState={x:s.x,y:s.y,z:s.z,dir,mode:s.mode,grounded:s.grounded,gaitDistance:s.gaitDistance};
    }catch(err){status='error';root.visible=false;log('Animation error; using original character.',err);legacy.update(s);}
  }
  return {update,getStatus:()=>({status,quality:loadedQuality||quality,animation}),load};
}

// v1.9.3 normalized, interruptible animation transitions.
export function blendWeights(from,target,progress){
 const t=Math.max(0,Math.min(1,Number.isFinite(progress)?progress:0)),weights=new Map();
 for(const [key,value] of from)if(Number.isFinite(value)&&value>0)weights.set(key,value*(1-t));
 weights.set(target,(weights.get(target)||0)+t);
 const total=[...weights.values()].reduce((a,b)=>a+b,0);
 if(total<=0)return new Map([[target,1]]);
 for(const [key,v] of weights)weights.set(key,v/total);
 return weights;
}

export function blendDuration(previous,next){
 if(!previous||previous===next)return 0;
 if(next==='Attack'||next==='Jump'||next==='Fall'||next==='Land'||next==='Build')return .075;
 if(previous==='Attack'||previous==='Jump'||previous==='Fall'||previous==='Land'||previous==='Build')return .12;
 return .18;
}
