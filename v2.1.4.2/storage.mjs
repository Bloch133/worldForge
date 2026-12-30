// v1.6.6: version-isolated durable storage. One atomic envelope per transaction.
// IndexedDB is preferred; a bounded localStorage fallback remains available.
const KEY='worldforge180:state',DB='worldforge-180',STORE='saves',JOURNAL='worldforge180:recovery-journal';
export function readLegacy(ls,key,def=null){
 for(const prefix of ['worldforge164:','worldforge163:','worldforge162:','worldforge161:','worldforge160:','worldforge15:','worldforge14:','worldforge13:','']){
  try{const s=ls?.getItem(prefix+key);if(s!==null&&s!==undefined){const v=JSON.parse(s);if(v!==null)return v;}}catch{}
 }return def;
}
function envelope(v){return v&&typeof v==='object'&&Number.isFinite(v.updated)&&v.values&&typeof v.values==='object'&&!Array.isArray(v.values)?v:null;}
export function readRecoveryJournal(ls){try{const j=JSON.parse(ls?.getItem(JOURNAL)||'null');return j&&Number.isFinite(j.updated)&&j.record?.world?j:null;}catch{return null;}}
export function journalRecovery(ls,record,now=Date.now()){try{if(!ls||!record?.world)return false;ls.setItem(JOURNAL,JSON.stringify({updated:now,record}));return true;}catch{return false;}}
export function recoveryValue(state,journal){const record=state?.values?.['wf-recovery']??null;if(!journal)return record;return journal.updated>(state?.recoveryUpdated??state?.updated??0)?journal.record:record;}
function readLocal(ls,key=KEY){try{return envelope(JSON.parse(ls?.getItem(key)||'null'));}catch{return null;}}
function openDB(idb,timeout=1800,name=DB,readOnly=false){
 return new Promise(resolve=>{if(!idb){resolve(null);return;}let settled=false;let timer=setTimeout(()=>{settled=true;resolve(null);},timeout);
  try{const req=readOnly?idb.open(name):idb.open(name,1);req.onupgradeneeded=()=>{if(readOnly){req.transaction.abort();return;}if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE);};req.onsuccess=()=>{if(settled){req.result.close();return;}settled=true;clearTimeout(timer);resolve(req.result);};req.onerror=req.onblocked=()=>{if(!settled){settled=true;clearTimeout(timer);resolve(null);}};}catch{clearTimeout(timer);resolve(null);}
 });
}
function readDB(db){return new Promise(resolve=>{if(!db){resolve({ok:false,state:null});return;}let timer=setTimeout(()=>resolve({ok:false,state:null}),1200);try{const req=db.transaction(STORE,'readonly').objectStore(STORE).get('state');req.onsuccess=()=>{clearTimeout(timer);const state=envelope(req.result);resolve({ok:req.result===undefined||!!state,state});};req.onerror=()=>{clearTimeout(timer);resolve({ok:false,state:null});};}catch{clearTimeout(timer);resolve({ok:false,state:null});}});}
// Merge within the same IndexedDB transaction. Same-key edits remain last-writer-wins.
export function newestState(...states){return states.filter(Boolean).reduce((a,b)=>!a||b.updated>a.updated?b:a,null);}
export function mergeState(base,changes,now=Date.now(),recoveryVersion=null){const updated=Math.max(now,(base?.updated||0)+1);return {updated,recoveryUpdated:Object.prototype.hasOwnProperty.call(changes,'wf-recovery')?(recoveryVersion??updated):(base?.recoveryUpdated??base?.updated??0),values:{...(base?.values||{}),...changes}};}
function writeDB(db,changes,state,ls,recoveryVersion){
 return new Promise(resolve=>{if(!db){resolve(null);return;}let settled=false,timer=null,next=null;const done=value=>{if(settled)return;settled=true;clearTimeout(timer);resolve(value);};
 try{const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE),req=store.get('state');
 tx.oncomplete=()=>done(next);tx.onabort=tx.onerror=()=>done(null);
 timer=setTimeout(()=>{try{tx.abort();}catch{}done(null);},5000);
 req.onsuccess=()=>{try{next=mergeState(newestState(envelope(req.result),readLocal(ls),state),changes,Date.now(),recoveryVersion);store.put(next,'state');}catch{try{tx.abort();}catch{}done(null);}};
 req.onerror=()=>{try{tx.abort();}catch{}done(null);};
 }catch{done(null);}
 });
}
export async function createStorage({idb,ls}={}){
 let db=await openDB(idb);const result=await readDB(db),disk=result.state,local=readLocal(ls);if(db&&!result.ok){db.close();db=null;}
 let state=local&&(!disk||local.updated>disk.updated)?local:disk;
 if(!state){const priorStates=await Promise.all(['177','176','175','174','173','172','171','170','166','165'].map(async v=>{const prior=await openDB(idb,1800,'worldforge-'+v,true),previous=await readDB(prior),priorLocal=readLocal(ls,'worldforge'+v+':state');if(prior)prior.close();return newestState(priorLocal,previous.state);}));state=priorStates.find(Boolean)||null;}
 state=state||{updated:0,values:{}};
 let queue=Promise.resolve(),backend=db?'IndexedDB':'lokal lagring',recoveryClock=state.recoveryUpdated??state.updated;
 const nextRecoveryVersion=()=>recoveryClock=Math.max(Date.now(),recoveryClock+1,(state.recoveryUpdated??state.updated)+1,(readRecoveryJournal(ls)?.updated||0)+1);
 const api={
  checkpointRecovery(record){return journalRecovery(ls,record,nextRecoveryVersion());},
  get(key,def=null){if(key==='wf-recovery'){const draft=recoveryValue(state,readRecoveryJournal(ls));if(draft)return draft;}if(Object.prototype.hasOwnProperty.call(state.values,key))return state.values[key];return readLegacy(ls,key,def);},
  write(changes){
   // A write captures its values immediately; edits after Save cannot mutate queued data.
   let captured;try{captured=JSON.parse(JSON.stringify(changes));if(!captured||typeof captured!=='object'||Array.isArray(captured))return Promise.resolve(false);}catch{return Promise.resolve(false);}
   const touchesRecovery=Object.prototype.hasOwnProperty.call(captured,'wf-recovery'),recoveryVersion=touchesRecovery?nextRecoveryVersion():null;
   let staged=null;try{if(touchesRecovery)staged=ls?.getItem(JOURNAL)||null;}catch{}
   const job=queue.then(async()=>{
    let next=await writeDB(db,captured,state,ls,recoveryVersion);
    if(next){backend='IndexedDB';try{const local=readLocal(ls);if(!local||local.updated<=next.updated)ls?.removeItem(KEY);}catch{}}
    else{try{if(!ls)throw Error('Storage unavailable');next=mergeState(newestState(readLocal(ls),state),captured,Date.now(),recoveryVersion);ls.setItem(KEY,JSON.stringify(next));backend='lokal lagring';}catch{next=null;}}
    if(next){state=next;if(touchesRecovery&&staged)try{const j=JSON.parse(staged);if(ls.getItem(JOURNAL)===staged&&(captured['wf-recovery']===null||(captured['wf-recovery']?.updated||0)>=(j.record?.updated||0)))ls.removeItem(JOURNAL);}catch{}}
    return !!next;
   });queue=job.catch(()=>false);return job.catch(()=>false);
  },
  get backend(){return backend;}
 };return api;
}
