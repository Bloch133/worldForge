// WorldForge Adventurer V4.1 – Three.js r169 skin/animation adapter.
// This module never changes gameplay or collision state. Legacy visuals remain a fallback.
const LOADER='https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/GLTFLoader.js';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const MODEL_VERSION='4.1';
export const LEGACY_HERO_HEIGHT=1.55; // keep the existing world scale, not a 1.8-unit hero
const MANUAL=new Set(['Attack','Jump','Land','Build']);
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
  if(s.grounded===false){
    const scale=[.5,.7,1].includes(s.world?.heroScale)?s.world.heroScale:.5;
    const vy=Number(s.vy)||0;
    return {name:'Jump',progress:clamp((1-vy/(5.4+.8*scale))/2,.07,.94)};
  }
  if(Number.isFinite(s.attackProgress)&&s.attackProgress>=0&&s.attackProgress<1)return {name:'Attack',progress:s.attackProgress};
  if((s.landUntil||0)>now)return {name:'Land',progress:clamp(1-(s.landUntil-now)/160)};
  if(speed>.65)return {name:'Run',rate:.75+.40*speed};
  if(speed>.035)return {name:'Walk',rate:.65+.7*speed};
  return {name:'Idle',rate:1};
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
  let status='unloaded',mixer=null,current=null,actions=new Map(),lastTime=null,model=null;
  const quality=selectQuality(config.params,config.coarse);
  let loadedQuality=null,weights=new Map(),transition=null;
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
      for(const clip of gltf.animations){const action=mixer.clipAction(clip);action.setLoop(MANUAL.has(clip.name)?T.LoopOnce:T.LoopRepeat,MANUAL.has(clip.name)?1:Infinity);action.clampWhenFinished=MANUAL.has(clip.name);actions.set(clip.name,action);}
      if(!['Idle','Walk','Run','Jump','Land','Attack','Build'].every(k=>actions.has(k)))throw new Error('Missing WorldForge animation clips');
      root.add(model);status='ready';
    }catch(err){status='error';root.visible=false;log('Using original character:',err);}
  }
  function update(s){
    const now=Number(s?.now)||0;const dt=lastTime===null?0:clamp((now-lastTime)/1000,0,.05);lastTime=now;
    const wanted=!!s&&supportsAppearance(s.world)&&!config.params.has('classicHero');
    if(wanted&&status==='unloaded')void load();
    if(!wanted||status!=='ready'){
      if(current){mixer?.stopAllAction();current=null;weights.clear();transition=null;}
      root.visible=false;legacy.update(s);return;
    }
    try{
      legacy.update(null);root.visible=true;
      if(![s.x,s.y,s.z].every(Number.isFinite)){root.visible=false;legacy.update(null);return;}
      root.position.set(s.x,s.y,s.z);root.rotation.y=Number.isFinite(s.dir)?s.dir:0;
      const scale=[.5,.7,1].includes(s.world?.heroScale)?s.world.heroScale:.5;
      root.scale.setScalar(scale*LEGACY_HERO_HEIGHT/1.8);
      const next=chooseAnimation(s);const action=actions.get(next.name)||actions.get('Idle');
      if(current!==action){
        const previous=current,from=new Map(weights),duration=blendDuration(previous?.getClip().name,action.getClip().name);
        if(!weights.has(action))action.reset().setEffectiveTimeScale(1).setEffectiveWeight(0).play();
        current=action;transition=duration?{from,target:action,duration,elapsed:0}:null;
        if(!transition){for(const old of weights.keys())if(old!==action)old.stop();weights=new Map([[action,1]]);action.setEffectiveWeight(1);}
      }
      if(transition){
        transition.elapsed+=dt;const p=Math.min(1,transition.elapsed/transition.duration);
        const nextWeights=blendWeights(transition.from,transition.target,p);
        for(const [a,w] of nextWeights)a.setEffectiveWeight(w);
        weights=nextWeights;
        if(p>=1){for(const a of weights.keys())if(a!==current)a.stop();weights=new Map([[current,1]]);transition=null;}
      }
      if(MANUAL.has(next.name)){action.paused=true;action.time=clamp(next.progress)*action.getClip().duration;}
      else{action.paused=false;action.setEffectiveTimeScale(next.rate||1);}
      mixer.update(dt);
    }catch(err){status='error';root.visible=false;log('Animation error; using original character.',err);legacy.update(s);}
  }
  return {update,getStatus:()=>({status,quality:loadedQuality||quality}),load};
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
 if(next==='Attack'||next==='Jump'||next==='Land'||next==='Build')return .075;
 if(previous==='Attack'||previous==='Jump'||previous==='Land'||previous==='Build')return .12;
 return .18;
}
