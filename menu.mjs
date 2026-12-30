// WorldForge 1.8.3 menu data; existing simulation and save schema remain unchanged.
export const VIEWS=['home','adventures','create','library','character','profile','settings','community'];
export const LABELS={home:'Hovedmenu',adventures:'Eventyr',create:'Skab en verden',library:'Mine verdener',character:'Min karakter',profile:'Spillerprofil',settings:'Indstillinger',community:'Fællesskab'};
export const META={
 emerald:{theme:'isles',difficulty:'Let',story:'Find de fem krystaller på de frodige, svævende øer.'},
 temple:{theme:'ruins',difficulty:'Mellem',story:'Aktivér de gamle kontakter og find en vej gennem templet.'},
 sky:{theme:'sky',difficulty:'Mellem',story:'Spring mellem platformene og nå flaget på under 60 sekunder.'},
 valley:{theme:'forest',difficulty:'Mellem',story:'Mød Elias og Freya, saml krystaller og find skjulte skatte.'}
};
export function view(v){return VIEWS.includes(v)?v:'home';}
export function preferences(v={}){if(!v||typeof v!=='object')v={};return {graphics:['auto','quality','performance'].includes(v.graphics)?v.graphics:'auto',environment:['auto','high','low','off'].includes(v.environment)?v.environment:'auto'};}
export function profileStats(p,campaigns){
 const xp=Number.isFinite(p?.xp)?Math.max(0,Math.floor(p.xp)):0,completed=p?.completed&&typeof p.completed==='object'?p.completed:{};
 const valid=id=>Number.isFinite(completed[id])&&completed[id]>0;
 return {xp,level:1+Math.floor(xp/250),next:250-xp%250,progress:xp%250,done:campaigns.filter(c=>valid(c[0])).length,total:campaigns.length,worlds:Object.keys(completed).filter(valid).length};
}
export function featured(campaigns,p){
 const done=p?.completed||{};
 return campaigns.find(c=>!(Number.isFinite(done[c[0]])&&done[c[0]]>0))||campaigns[0]||null;
}
export function character(w){return {name:w?.hero==='builder'?'Bygmester':'Eventyrer',outfit:({blue:'Azurblå',green:'Skovgrøn',red:'Koralrød',purple:'Violet'})[w?.outfit]||'Azurblå',hair:({brown:'Brunt',black:'Sort',gold:'Blond',pink:'Pink'})[w?.hair]||'Brunt',size:Math.round((Number(w?.heroScale)||.5)*100)+' %'};}

// v1.8.3: additive local progression; historical totals are not invented.
function count(v){return Number.isFinite(v)?Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,Math.floor(v))):0;}

export function profileName(v){return (typeof v==='string'?Array.from(v.replace(/[\u0000-\u001f\u007f]/g,'').trim()).slice(0,24).join(''):'')||'Eventyrer';}

function recordMap(v,flag=false){return Object.fromEntries(Object.entries(v&&typeof v==='object'&&!Array.isArray(v)?v:{}).filter(([k,n])=>k.length>0&&k.length<=500&&(flag?n===true:Number.isFinite(n)&&n>0)).map(([k,n])=>[k,flag?true:Math.max(1,count(n))]));}

export function normalizeProfile(p={}){
 if(!p||typeof p!=='object'||Array.isArray(p))p={};
 const stats=p.stats&&typeof p.stats==='object'?p.stats:{};
 const history=(Array.isArray(p.history)?p.history:[]).filter(r=>r&&typeof r.id==='string'&&typeof r.title==='string'&&Number.isFinite(r.seconds)&&r.seconds>0&&Number.isFinite(r.at)&&r.at>=0&&r.at<=8640000000000000).slice(0,12).map(r=>({id:r.id.slice(0,500),title:r.title.slice(0,80),seconds:Math.max(1,count(r.seconds)),xp:count(r.xp),crystals:count(r.crystals),record:!!r.record,at:r.at}));
 return {...p,xp:count(p.xp),completed:recordMap(p.completed),questRewards:recordMap(p.questRewards,true),name:profileName(p.name),stats:{runs:count(stats.runs),crystals:count(stats.crystals),seconds:count(stats.seconds),runXP:count(stats.runXP),questXP:count(stats.questXP)},history};
}

export function completeRun(p,run){
 const next=normalizeProfile(p),id=String(run.id||'custom:Ukendt').slice(0,500),title=String(run.title||'Ukendt verden').slice(0,80),seconds=Math.max(1,count(run.seconds)),crystals=count(run.crystals),prev=Object.hasOwn(next.completed,id)?next.completed[id]:null;
 const xp=count((prev?20:100)+crystals*5),levelBefore=1+Math.floor(next.xp/250);
 next.xp=count(next.xp+xp);Object.defineProperty(next.completed,id,{value:Math.min(prev||Infinity,seconds),enumerable:true,writable:true,configurable:true});
 const record=!prev||seconds<prev;
 const s=next.stats;s.runs=count(s.runs+1);s.crystals=count(s.crystals+crystals);s.seconds=count(s.seconds+seconds);s.runXP=count(s.runXP+xp);
 next.history=[{id,title,seconds,xp,crystals,record,at:Number.isFinite(run.at)&&run.at>=0&&run.at<=8640000000000000?run.at:0},...next.history].slice(0,12);
 const level=1+Math.floor(next.xp/250);return {profile:next,xp,record,level,levelUp:level>levelBefore};
}

export function completeQuest(p,key,amount){
 const next=normalizeProfile(p);key=String(key).slice(0,500);const levelBefore=1+Math.floor(next.xp/250);
 if(Object.hasOwn(next.questRewards,key))return {profile:next,xp:0,claimed:false,level:levelBefore,levelUp:false};
 const xp=count(amount);Object.defineProperty(next.questRewards,key,{value:true,enumerable:true,writable:true,configurable:true});next.xp=count(next.xp+xp);next.stats.questXP=count(next.stats.questXP+xp);
 const level=1+Math.floor(next.xp/250);return {profile:next,xp,claimed:true,level,levelUp:level>levelBefore};
}

export function durationLabel(v){const n=count(v);return Math.floor(n/60)+' min '+String(n%60).padStart(2,'0')+' sek.';}
