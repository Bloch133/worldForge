// v1.6.6: version-isolated durable storage. One atomic envelope per transaction.
// IndexedDB is preferred; a bounded localStorage fallback remains available.
const KEY='worldforge180:state',DB='worldforge-180',STORE='saves';
export function readLegacy(ls,key,def=null){
 for(const prefix of ['worldforge164:','worldforge163:','worldforge162:','worldforge161:','worldforge160:','worldforge15:','worldforge14:','worldforge13:','']){
  try{const s=ls?.getItem(prefix+key);if(s!==null&&s!==undefined){const v=JSON.parse(s);if(v!==null)return v;}}catch{}
 }return def;
}
function envelope(v){return v&&typeof v==='object'&&Number.isFinite(v.updated)&&v.values&&typeof v.values==='object'&&!Array.isArray(v.values)?v:null;}
function readLocal(ls,key=KEY){try{return envelope(JSON.parse(ls?.getItem(key)||'null'));}catch{return null;}}
function openDB(idb,timeout=1800,name=DB,readOnly=false){
 return new Promise(resolve=>{if(!idb){resolve(null);return;}let settled=false;let timer=setTimeout(()=>{settled=true;resolve(null);},timeout);
  try{const req=readOnly?idb.open(name):idb.open(name,1);req.onupgradeneeded=()=>{if(readOnly){req.transaction.abort();return;}if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE);};req.onsuccess=()=>{if(settled){req.result.close();return;}settled=true;clearTimeout(timer);resolve(req.result);};req.onerror=req.onblocked=()=>{if(!settled){settled=true;clearTimeout(timer);resolve(null);}};}catch{clearTimeout(timer);resolve(null);}
 });
}
function readDB(db){return new Promise(resolve=>{if(!db){resolve({ok:false,state:null});return;}let timer=setTimeout(()=>resolve({ok:false,state:null}),1200);try{const req=db.transaction(STORE,'readonly').objectStore(STORE).get('state');req.onsuccess=()=>{clearTimeout(timer);const state=envelope(req.result);resolve({ok:req.result===undefined||!!state,state});};req.onerror=()=>{clearTimeout(timer);resolve({ok:false,state:null});};}catch{clearTimeout(timer);resolve({ok:false,state:null});}});}
function writeDB(db,state){return new Promise(resolve=>{if(!db){resolve(false);return;}let settled=false,timer=null;const done=ok=>{if(settled)return;settled=true;clearTimeout(timer);resolve(ok);};try{const tx=db.transaction(STORE,'readwrite');tx.oncomplete=()=>done(true);tx.onabort=tx.onerror=()=>done(false);timer=setTimeout(()=>{try{tx.abort();}catch{}done(false);},5000);tx.objectStore(STORE).put(state,'state');}catch{done(false);}});}
export async function createStorage({idb,ls}={}){
 let db=await openDB(idb);const result=await readDB(db),disk=result.state,local=readLocal(ls);if(db&&!result.ok){db.close();db=null;}
 let state=local&&(!disk||local.updated>disk.updated)?local:disk;
 if(!state){for(const v of ['177','176','175','174','173','172','171','170','166','165']){const prior=await openDB(idb,1800,'worldforge-'+v,true),previous=await readDB(prior),priorLocal=readLocal(ls,'worldforge'+v+':state');if(prior)prior.close();state=priorLocal&&(!previous.state||priorLocal.updated>previous.state.updated)?priorLocal:previous.state;if(state)break;}}
 state=state||{updated:0,values:{}};
 let queue=Promise.resolve(),backend=db?'IndexedDB':'lokal lagring';
 const api={
  get(key,def=null){if(Object.prototype.hasOwnProperty.call(state.values,key))return state.values[key];return readLegacy(ls,key,def);},
  write(changes){
   // A write captures its values immediately; edits after Save cannot mutate queued data.
   let captured;try{captured=JSON.parse(JSON.stringify(changes));}catch{return Promise.resolve(false);}
   const job=queue.then(async()=>{
    const next={updated:Math.max(Date.now(),state.updated+1),values:{...state.values,...captured}};
    let ok=await writeDB(db,next);
    if(ok){backend='IndexedDB';try{ls?.removeItem(KEY);}catch{}}
    else{try{if(!ls)throw Error('Storage unavailable');ls.setItem(KEY,JSON.stringify(next));ok=true;backend='lokal lagring';}catch{ok=false;}}
    if(ok)state=next;return ok;
   });queue=job.catch(()=>false);return job.catch(()=>false);
  },
  get backend(){return backend;}
 };return api;
}
