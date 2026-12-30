import {PROFILE} from './asset-profile.mjs';
window.WFAssetProfile=PROFILE;
import * as chunks from './chunks.mjs';
window.WFChunks=chunks;
import * as cpu from './cpu-memory.mjs';
window.WFCPU=cpu;
import * as adaptive from './adaptive.mjs';
window.WFAdaptive=adaptive;
import * as mobile from './mobile.mjs';
window.WFMobile=mobile;
import * as monitor from './performance-monitor.mjs';
window.WFMonitor=monitor;
import * as visibility from './visibility.mjs';
window.WFVisibility=visibility;
// Load a pinned renderer; old gameplay remains available if the dependency cannot load.
import {createStorage} from './storage.mjs';
import * as scale from './scale.mjs';
import * as combat from './combat.mjs';
window.WFCombat=combat;
import * as enemies from './enemies.mjs';
window.WFEnemies=enemies;
import * as npcs from './npcs.mjs';
window.WFNpcs=npcs;
import * as quests from './quests.mjs';
window.WFQuests=quests;
import * as inventory from './inventory.mjs';
window.WFInventory=inventory;
import * as logic from './logic.mjs';
window.WFLogic=logic;
import * as adventures from './adventures.mjs';
window.WFAdventures=adventures;
import * as runtime from './runtime.mjs';
window.WFRuntime=runtime;
import * as menu from './menu.mjs';
window.WFMenu=menu;
window.WFScale=scale;
import * as camera from './camera.mjs';
window.WFCamera=camera;
import * as terrain from './terrain.mjs';
window.WFTerrain=terrain;
import * as objects from './objects.mjs';
window.WFObjects=objects;
let ls,idb;try{ls=window.localStorage;}catch{}try{idb=window.indexedDB;}catch{}
const bootStatus=document.getElementById('bootError');if(bootStatus)bootStatus.textContent='Åbner lokal lagring…';
window.WFStorage=await createStorage({idb,ls});if(bootStatus)bootStatus.textContent='Indlæser grafikmotor…';
const params=new URLSearchParams(location.search);
if(!params.has('legacy')&&!params.has('2d')){
  try{
    let timer;try{const mod=await Promise.race([import('./engine.mjs'),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('3D loader timeout')),9000);})]);window.WFThree=mod;}finally{clearTimeout(timer);}
  }catch(e){console.warn('Three.js unavailable; using legacy renderer.',e);}
}
function load(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(Error('Could not load '+src));document.body.append(s);});}
try{
  if(bootStatus)bootStatus.textContent='Klargør spil og styring…';await load('./game.js');
  if(!window.WFReady)throw Error('Spillet kunne ikke initialiseres. Brug reservegrafik.');
  try{await load('./online.js');}catch(e){console.warn('Optional online client unavailable; local game remains available.',e);}
}catch(e){
  const n=document.getElementById('bootError');if(n)n.textContent=e.message;
}
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('./sw.js').catch(console.warn);
