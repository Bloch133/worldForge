import * as slimeRender from '../v3.2.5/slime-render.mjs';
window.WFSlimeRender=slimeRender;
import * as slimeAudio from '../v3.2.4/slime-audio.mjs';
window.WFSlimeAudio=slimeAudio;
import * as slimeDeath from '../v3.2.3/slime-death.mjs';
window.WFSlimeDeath=slimeDeath;
import * as slimeProjectiles from '../v3.2.2/slime-projectiles.mjs';
window.WFSlimeProjectiles=slimeProjectiles;
import * as slimeTrail from '../v3.2.1.1/slime-trail.mjs';
window.WFSlimeTrail=slimeTrail;
import * as slimeMotion from '../v3.1.2/slime-motion.mjs';
window.WFSlimeMotion=slimeMotion;
import * as arsenal from '../v3.0.16/arsenal.mjs';
window.WFArsenal=arsenal;
import * as npcTalk from '../v3.3.3/npc-talk.mjs';
window.WFNpcTalk=npcTalk;
import * as completion from '../v3.0.15.4/completion.mjs';
window.WFCompletion=completion;
import * as surfaceAudio from '../v3.0.15.3/surface-audio.mjs';
window.WFSurfaceAudio=surfaceAudio;
import {PROFILE} from '../v2.1.13/asset-profile.mjs';
window.WFAssetProfile=PROFILE;
import * as chunks from '../v3.4.3/chunks.mjs';
window.WFChunks=chunks;
import * as cpu from '../v2.1.13/cpu-memory.mjs';
window.WFCPU=cpu;
import * as adaptive from '../v2.1.13/adaptive.mjs';
window.WFAdaptive=adaptive;
import * as mobile from '../v2.1.13/mobile.mjs';
window.WFMobile=mobile;
import * as builderNav from '../v3.4.3/builder-navigation.mjs';
window.WFBuilderNav=builderNav;
import * as transform from '../v3.4.3/building-tools.mjs';
import * as objectManager from '../v3.3.8/object-management.mjs';
import * as terrainTools from '../v3.3.9/terrain-tools.mjs';
import * as worldTools from '../v3.3.10/world-creation.mjs';
import * as perfOptimization from '../v3.3.14/performance-optimization.mjs';
import * as dynamicProps from './dynamic-properties.mjs';
window.WFDynamicPropertyMath=dynamicProps;
window.WFPerformanceOptimization=perfOptimization;
window.WFWorldCreationMath=worldTools;
window.WFTerrainTools=terrainTools;
window.WFObjectManagerMath=objectManager;
window.WFBuildingTools=transform;
import * as monitor from '../v2.1.13/performance-monitor.mjs';
window.WFMonitor=monitor;
import * as visibility from '../v2.1.13/visibility.mjs';
window.WFVisibility=visibility;
// Load a pinned renderer; old gameplay remains available if the dependency cannot load.
import {createStorage} from '../v2.1.13/storage.mjs';
import * as scale from '../v2.1.13/scale.mjs';
import * as combat from '../v3.2.4/combat.mjs';
window.WFCombat=combat;
import * as enemies from '../v3.2.0/enemies.mjs';
window.WFEnemies=enemies;
import * as npcs from './npcs.mjs';
window.WFNpcs=npcs;
import * as quests from './quests.mjs';
window.WFQuests=quests;
import * as inventory from '../v3.0.16/inventory.mjs';
window.WFInventory=inventory;
import * as logic from './logic.mjs';
import * as saveTools from '../v3.3.13/save-test.mjs';
import * as platformTools from '../v3.3.15/cross-platform.mjs';
import * as adventureStudio from './adventure-studio.mjs';
import * as portalConnections from './portal-connections.mjs';
import * as progression from './progression.mjs';
window.WFProgression=progression;
window.WFPortalMath=portalConnections;
import * as multiWorld from '../v3.4.1/multi-world.mjs';
window.WFMultiWorldMath=multiWorld;
window.WFAdventureStudioMath=adventureStudio;
window.WFCrossPlatformMath=platformTools;
window.WFSaveTestMath=saveTools;
window.WFLogic=logic;
import * as adventures from '../v2.1.13/adventures.mjs';
window.WFAdventures=adventures;
import * as runtime from '../v3.2.0/runtime.mjs';
window.WFRuntime=runtime;
import * as menu from '../v2.1.13/menu.mjs';
window.WFMenu=menu;
window.WFScale={...scale,tuning(value){const t=scale.tuning(value);return new URLSearchParams(location.search).has('originalSpeed')?t:{...t,speed:Math.min(t.speed,3.8*t.scale*1.55/1.8)};}};
import * as camera from '../v2.1.13/camera.mjs';
window.WFCamera=camera;
import {terrain,expand,historyLimit} from '../v3.4.3/terrain.mjs';
import * as biome from '../v3.4.4/biomes.mjs';
import * as weather from '../v3.4.5/weather.mjs';
import * as dayNight from './day-night.mjs';
import * as ambient from './ambient.mjs';
window.WFAmbientMath=ambient;
window.WFDayNightMath=dayNight;
window.WFWeatherMath=weather;
window.WFBiomeMath=biome;
window.WFExpansionMath={expand,historyLimit};
window.WFTerrain=terrain;
import * as lootTables from './loot-tables.mjs';
import * as weaponRules from './weapon-rules.mjs';
window.WFLootTables=lootTables;window.WFWeaponRules=weaponRules;
import * as bosses from './bosses.mjs';
window.WFBossMath=bosses;
import * as spawners from './spawners.mjs';
window.WFSpawnerMath=spawners;
import * as objects from './objects.mjs';
import {allObjects} from '../v3.0.11/rock-104.mjs';
window.WFObjects=allObjects(objects);
let ls,idb;try{ls=window.localStorage;}catch{}try{idb=window.indexedDB;}catch{}
window.WFBootStage?.(1,'Åbner lokal lagring…');const bootStatus=document.getElementById('bootError');if(bootStatus)bootStatus.textContent='Åbner lokal lagring…';
window.WFStorage=await createStorage({idb,ls});window.WFBootStage?.(2,'Indlæser grafikmotor…');if(bootStatus)bootStatus.textContent='Indlæser grafikmotor…';
const params=new URLSearchParams(location.search);
if(!params.has('legacy')&&!params.has('2d')){
  try{
    let timer;try{const mod=await Promise.race([import('./engine.mjs'),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('3D loader timeout')),9000);})]);window.WFThree=mod;}finally{clearTimeout(timer);}
  }catch(e){console.warn('Three.js unavailable; using legacy renderer.',e);}
}
function load(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(Error('Could not load '+src));document.body.append(s);});}
try{
  if(bootStatus)bootStatus.textContent='Klargør spil og styring…';window.WFBootStage?.(3,'Klargør spil, menuer og styring…');await load('../v3.4.13/game.js');
  if(!window.WFReady)throw Error(window.WFBootScriptError||'Spillet kunne ikke initialiseres. Brug reservegrafik.');window.WFBootComplete?.();
  try{await load('./online.js');}catch(e){console.warn('Optional online client unavailable; local game remains available.',e);}
}catch(e){
  const n=document.getElementById('bootError');if(n)n.textContent=e.message;window.WFBootFail?.(e.message);
}
