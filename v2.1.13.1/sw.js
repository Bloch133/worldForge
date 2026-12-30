'use strict';
const CACHE='worldforge-preview-2.1.13.1-chunks-r2:-r2'+self.registration.scope;
const FILES=['./','./index.html','./animation-studio.html','./style.css','./game.js','./online.js','./bootstrap.mjs','./engine.mjs','./world-assets.mjs','./chunks.mjs','./occlusion.mjs','./cpu-memory.mjs','./lighting.mjs','./adaptive.mjs','./mobile.mjs','./performance-monitor.mjs','./texture-compression.mjs','./lod.mjs','./lod-client.mjs','./lod-worker.mjs','./vendor/meshopt-simplifier.mjs','./visibility.mjs','./asset-profile.mjs','./assets/world/manifest.json','./characters.mjs','./character-model.mjs','./weapons.mjs','./assets/weapons/ruby-sword.glb','./assets/weapons/ruby-hammer.glb','./animation-clips.mjs','./terrain.mjs','./objects.mjs','./asset-shapes.mjs','./environment.mjs','./storage.mjs','./scale.mjs','./camera.mjs','./combat.mjs','./enemies.mjs','./npcs.mjs','./quests.mjs','./inventory.mjs','./logic.mjs','./adventures.mjs','./runtime.mjs','./menu.mjs','./menu-art.svg','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png'];
const THREE='https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';
self.addEventListener('install',e=>e.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(FILES.map(path=>new URL(path,self.registration.scope).href));try{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3500);try{const r=await fetch(THREE,{mode:'cors',signal:controller.signal});if(r.ok)await cache.put(THREE,r);}finally{clearTimeout(timer);}}catch{}await self.skipWaiting();})()));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('worldforge-preview-')&&k.endsWith(':'+self.registration.scope)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url),scope=new URL(self.registration.scope);
 if(e.request.method!=='GET')return;
 const pinned=u.href===THREE||u.href.startsWith('https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/');
 if(!pinned&&(u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname)||u.pathname.includes('/api/')))return;
 const relative=u.pathname.slice(scope.pathname.length);
 const heroAsset=/^assets\/characters\/adventurer-(mobile|desktop)\.glb$/.test(relative);
 const worldAsset=/^assets\/world\/[A-Za-z0-9_.-]+\.glb$/.test(relative);
 if(!pinned&&!heroAsset&&!worldAsset&&!FILES.includes(relative?'./'+relative:'./'))return;
 e.respondWith((async()=>{
  const cache=await caches.open(CACHE),navigation=e.request.mode==='navigate'||relative==='assets/world/manifest.json';
  const key=pinned?u.href:new URL(relative===''?'./index.html':'./'+relative,scope).href;
  if(!navigation){const hit=await cache.match(key);if(hit)return hit;}
  try{const response=await fetch(e.request);if(response.ok){try{await cache.put(key,response.clone());}catch{}return response;}
   return await cache.match(key)||response;
  }catch{return await cache.match(key)||Response.error();}
 })());
});

// User-initiated offline package. Cache only the version's known public files.
const KINDS=['tree','pine','rock','bush','flower','mushroom','house','bridge','fence','portal','torch','lantern','barrel','stall','crystal'];
const CDN='https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/';
const EXTRA=[...KINDS.flatMap(k=>['assets/world/'+k+'.glb','assets/world/'+k+'-ktx2.glb']),'assets/characters/adventurer-mobile.glb','assets/characters/adventurer-desktop.glb'];
const PINNED=[THREE,...['loaders/GLTFLoader.js','loaders/KTX2Loader.js','utils/BufferGeometryUtils.js','utils/WorkerPool.js','libs/ktx-parse.module.js','libs/zstddec.module.js','libs/basis/basis_transcoder.js','libs/basis/basis_transcoder.wasm'].map(p=>CDN+p)];
let offlineJob=null;
self.addEventListener('message',e=>{if(e.data?.type!=='WF_OFFLINE_PREPARE'||!e.ports[0])return;const port=e.ports[0];if(offlineJob){port.postMessage({type:'error',message:'En offlinepakke er allerede under indlæsning.'});return;}offlineJob=(async()=>{try{const cache=await caches.open(CACHE),urls=[...new Set([...FILES,...EXTRA].map(p=>new URL(p==='./'?'./index.html':p,self.registration.scope).href).concat(PINNED))];let done=0;for(const url of urls){if(!await cache.match(url)){const response=await fetch(url,{mode:'cors'});if(!response.ok)throw Error('Kunne ikke hente '+new URL(url).pathname);await cache.put(url,response);}port.postMessage({type:'progress',done:++done,total:urls.length});}port.postMessage({type:'done',total:urls.length});}catch(err){port.postMessage({type:'error',message:String(err.message||err)});}finally{offlineJob=null;}})();e.waitUntil(offlineJob);});
