// Multi-world management: reference-aware library transactions.
export function references(id,adventures,draft){
 const map=new Map(adventures.map(a=>[a.id,a]));
 // A saved adventure remains a dependency even while its draft is being edited.
 const result=[...map.values()].filter(a=>a.worlds.includes(id)).map(a=>a.title||'Eventyr');
 if(draft?.worlds.includes(id)&&!map.get(draft.id)?.worlds.includes(id))result.push(draft.title||'Kladde');
 return result;
}
export function canCreate(a,library,adventures,limit=20){
 if(!a?.title)return 'Giv eventyret en titel først.';
 if(a.worlds.length>=limit)return 'Eventyret har plads til 20 verdener.';
 if(library.length>=30)return 'Verdensbiblioteket er fuldt (30 verdener).';
 if(!adventures.some(r=>r.id===a.id)&&adventures.length>=20)return 'Eventyrbiblioteket er fuldt.';
 return '';
}
export function linkedCopy(a,newId,sourceId=''){
 if(!newId||a.worlds.includes(newId))return a;
 const worlds=a.worlds.slice(),i=worlds.indexOf(sourceId);
 worlds.splice(i<0?worlds.length:i+1,0,newId);
 return {...a,worlds,start:worlds[0]};
}
export function editorMatches(context,id,adventure){return !!context&&context.worldId===id&&context.adventureId===adventure?.id;}
export function safeReturn(id,current,dirty,saving,pending){return id===current&&!dirty&&!saving&&!pending;}
