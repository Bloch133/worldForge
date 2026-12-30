// WorldForge 1.8.7 menu data; existing simulation and save schema remain unchanged.
export const VIEWS=['home','adventures','create','library','character','profile','achievements','settings','community'];
export const LABELS={home:'Hovedmenu',adventures:'Eventyr',create:'Skab en verden',library:'Mine verdener',character:'Min karakter',profile:'Spillerprofil',achievements:'Præstationer',settings:'Indstillinger',community:'Fællesskab'};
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

// v1.8.4: permanent achievement ledger and claim-once XP, local profile titles.
export const ACHIEVEMENTS=[
  {
    "id": "first",
    "icon": "⚑",
    "name": "Første eventyr",
    "description": "Gennemfør ét officielt eventyr.",
    "metric": "campaigns",
    "target": 1,
    "xp": 50,
    "title": "Opdagelsesrejsende"
  },
  {
    "id": "explore",
    "icon": "🧭",
    "name": "Verdensrejsende",
    "description": "Gennemfør tre forskellige officielle eventyr.",
    "metric": "campaigns",
    "target": 3,
    "xp": 100,
    "title": "Verdensrejsende"
  },
  {
    "id": "all",
    "icon": "♛",
    "name": "WorldForge-mester",
    "description": "Gennemfør alle officielle eventyr.",
    "metric": "all",
    "target": 1,
    "xp": 250,
    "title": "WorldForge-mester"
  },
  {
    "id": "runs",
    "icon": "⚔",
    "name": "Eventyret fortsætter",
    "description": "Gennemfør 10 verdener.",
    "metric": "runs",
    "target": 10,
    "xp": 100,
    "title": "Eventyrsveteran"
  },
  {
    "id": "crystals",
    "icon": "💎",
    "name": "Krystaljæger",
    "description": "Saml 25 krystaller i gennemførte verdener.",
    "metric": "crystals",
    "target": 25,
    "xp": 75,
    "title": "Krystaljæger"
  },
  {
    "id": "crystals100",
    "icon": "✦",
    "name": "Krystalmester",
    "description": "Saml 100 krystaller i gennemførte verdener.",
    "metric": "crystals",
    "target": 100,
    "xp": 200,
    "title": "Krystalmester"
  },
  {
    "id": "quest",
    "icon": "📜",
    "name": "En hjælpende hånd",
    "description": "Modtag XP for én unik NPC-mission.",
    "metric": "quests",
    "target": 1,
    "xp": 50,
    "title": "Hjælperen"
  },
  {
    "id": "quests5",
    "icon": "📚",
    "name": "Missionsekspert",
    "description": "Modtag XP for fem unikke NPC-missioner.",
    "metric": "quests",
    "target": 5,
    "xp": 125,
    "title": "Missionsekspert"
  },
  {
    "id": "builder",
    "icon": "⚒",
    "name": "Den første skabelse",
    "description": "Gem din første egen verden.",
    "metric": "saved",
    "target": 1,
    "xp": 50,
    "title": "Skaberen"
  },
  {
    "id": "builder3",
    "icon": "🏰",
    "name": "Verdensbygger",
    "description": "Hav tre gemte verdener i biblioteket.",
    "metric": "saved",
    "target": 3,
    "xp": 100,
    "title": "Verdensbygger"
  },
  {
    "id": "level5",
    "icon": "★",
    "name": "På vej mod toppen",
    "description": "Nå spillerniveau 5.",
    "metric": "level",
    "target": 5,
    "xp": 75,
    "title": "Stigende stjerne"
  },
  {
    "id": "level10",
    "icon": "🏆",
    "name": "Legenden vokser",
    "description": "Nå spillerniveau 10.",
    "metric": "level",
    "target": 10,
    "xp": 150,
    "title": "Legenden"
  }
];
function achCount(v){return Number.isFinite(v)?Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,Math.floor(v))):0;}

export function achievementState(p={}){
 const raw=p?.achievements, earned={},claimed={};
 for(const a of ACHIEVEMENTS){if(raw?.earned?.[a.id]===true)earned[a.id]=true;if(raw?.claimed?.[a.id]===true){earned[a.id]=true;claimed[a.id]=true;}}
 return {earned,claimed,title:typeof raw?.title==='string'&&ACHIEVEMENTS.some(a=>a.id===raw.title&&earned[a.id])?raw.title:'',bonusXP:achCount(raw?.bonusXP)};
}

function achievementMetrics(p,campaigns,saved){
 const ids=new Set((Array.isArray(campaigns)?campaigns:[]).filter(c=>Array.isArray(c)&&typeof c[0]==='string').map(c=>c[0]));
 const done=[...ids].filter(id=>Object.hasOwn(p?.completed||{},id)&&Number.isFinite(p.completed[id])&&p.completed[id]>0).length;
 return {campaigns:done,all:ids.size>0&&done===ids.size?1:0,runs:achCount(p?.stats?.runs),crystals:achCount(p?.stats?.crystals),quests:Object.values(p?.questRewards||{}).filter(v=>v===true).length,saved:achCount(saved),level:1+Math.floor(achCount(p?.xp)/250)};
}

export function achievementRows(p,campaigns,saved){
 const state=achievementState(p),metrics=achievementMetrics(p,campaigns,saved);
 return ACHIEVEMENTS.map(a=>({...a,progress:state.earned[a.id]?a.target:Math.min(a.target,metrics[a.metric]),earned:!!state.earned[a.id],claimed:!!state.claimed[a.id]}));
}

export function evaluateAchievements(p,campaigns,saved){
 const state=achievementState(p),metrics=achievementMetrics(p,campaigns,saved),newly=[];
 for(const a of ACHIEVEMENTS)if(!state.earned[a.id]&&metrics[a.metric]>=a.target){state.earned[a.id]=true;newly.push(a);}
 return {profile:{...p,achievements:state},newly,changed:newly.length>0||JSON.stringify(p?.achievements)!==JSON.stringify(state)};
}

export function claimAchievement(p,id,campaigns,saved){
 const before=evaluateAchievements(p,campaigns,saved),a=ACHIEVEMENTS.find(v=>v.id===id),state=before.profile.achievements;
 if(!a||!state.earned[id]||state.claimed[id])return {...before,ok:false,xp:0,levelUp:false};
 const levelBefore=1+Math.floor(achCount(p.xp)/250);
 state.claimed[id]=true;state.bonusXP=achCount(state.bonusXP+a.xp);
 const after=evaluateAchievements({...before.profile,xp:achCount(achCount(p.xp)+a.xp)},campaigns,saved);
 return {...after,newly:[...before.newly,...after.newly],changed:true,ok:true,xp:a.xp,levelUp:1+Math.floor(after.profile.xp/250)>levelBefore};
}

export function selectAchievementTitle(p,id){
 const state=achievementState(p);
 if(id!==''&&!ACHIEVEMENTS.some(a=>a.id===id&&state.earned[id]))return {profile:p,ok:false};
 state.title=id;return {profile:{...p,achievements:state},ok:true};
}

export function achievementTitle(p){
 const state=achievementState(p);return ACHIEVEMENTS.find(a=>a.id===state.title)?.title||'';
}

// v1.8.5 world browser: immutable helpers; existing world schema and profile IDs retained.
export const MISSIONS={"collect":"Krystaljagt","finish":"Find målet","switches":"Kontakter","time":"Tidsløb"};
export function cleanWorldName(v){return (typeof v==='string'?Array.from(v.replace(/[\u0000-\u001f\u007f]/g,'').trim()).slice(0,60).join(''):'')||'Min verden';}

export function worldSearch(v){return String(v??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('da-DK').trim();}

export function worldTime(v){return Number.isFinite(v)&&v>=0&&v<=8640000000000000?v:0;}

export function worldRecord(p,id){const n=Object.hasOwn(p?.completed||{},id)?p.completed[id]:0;return Number.isFinite(n)&&n>0?n:0;}

export function libraryRows(items,profile,options={}){
 const q=worldSearch(options.query),filter=options.filter||'all',sort=options.sort||'recent';
 const rows=(Array.isArray(items)?items:[]).filter(it=>it&&typeof it.id==='string'&&it.world&&typeof it.world==='object').map(it=>({item:it,id:it.id,name:cleanWorldName(it.world.name),mission:MISSIONS[it.world.mission]||'Eventyr',missionKey:it.world.mission,updated:worldTime(it.updated),favorite:it.favorite===true,record:worldRecord(profile,it.id),objects:Array.isArray(it.world.placed)?it.world.placed.length:Array.isArray(it.world.cells)?it.world.cells.filter(c=>c?.obj).length:0}));
 return rows.filter(r=>(!q||worldSearch(r.name+' '+r.mission).includes(q))&&(filter==='all'||filter==='favorite'&&r.favorite||filter==='completed'&&r.record>0||filter==='unplayed'&&!r.record||r.missionKey===filter)).sort((a,b)=>{const name=a.name.localeCompare(b.name,'da-DK',{sensitivity:'base'});return sort==='name'?name||b.updated-a.updated:sort==='objects'?b.objects-a.objects||name:sort==='record'?(a.record||Infinity)-(b.record||Infinity)||name:b.updated-a.updated||name;});
}

export function campaignRows(campaigns,profile,options={}){
 const q=worldSearch(options.query),difficulty=options.difficulty||'all',filter=options.filter||'all',sort=options.sort||'order';
 return (Array.isArray(campaigns)?campaigns:[]).map((entry,index)=>({entry,index,id:entry[0],name:entry[1],meta:entry[4]||META[entry[0]]||{},record:worldRecord(profile,entry[0])})).filter(r=>(!q||worldSearch([r.name,r.entry[2],r.meta.story,r.meta.difficulty].join(' ')).includes(q))&&(difficulty==='all'||r.meta.difficulty===difficulty)&&(filter==='all'||filter==='completed'&&r.record>0||filter==='unplayed'&&!r.record)).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name,'da-DK'):sort==='record'?(a.record||Infinity)-(b.record||Infinity)||a.index-b.index:a.index-b.index);
}

export function upsertWorld(items,id,world,now){
 const prior=items.find(it=>it?.id===id);
 const item={...(prior||{}),id,world,updated:worldTime(now),favorite:prior?.favorite===true};
 return [item,...items.filter(it=>it?.id!==id)];
}

export function editLibraryEntry(items,id,changes){
 return items.map(it=>it?.id===id?{...it,...changes,id:it.id}:it);
}

export function duplicateWorldEntry(items,id,newId,now){
 const source=items.find(it=>it?.id===id);
 if(!source||!source.world||items.length>=30||items.some(it=>it?.id===newId)||!newId||newId===id)return null;
 const world=JSON.parse(JSON.stringify(source.world));world.name=cleanWorldName(Array.from(cleanWorldName(world.name)).slice(0,52).join('')+' (kopi)');
 return [{id:newId,world,updated:worldTime(now),favorite:false},...items];
}

// v1.8.6 validated settings; legacy preferences remain compatible with older callers.
function rangeSetting(v,min,max,def){return typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):def;}

export function accessPreferences(v={}){
 if(!v||typeof v!=='object'||Array.isArray(v))v={};
 return {...preferences(v),visual:['adventure','classic','sunset'].includes(v.visual)?v.visual:'adventure',fps:[0,30,60].includes(v.fps)?v.fps:0,shadows:['auto','on','off'].includes(v.shadows)?v.shadows:'auto',
 camera:Math.round(rangeSetting(v.camera,50,150,100)),invertY:v.invertY===true,deadZone:Math.round(rangeSetting(v.deadZone,5,30,13)),
 touchHand:v.touchHand==='left'?'left':'right',touchSize:['small','normal','large'].includes(v.touchSize)?v.touchSize:'normal',
 controls:['auto','always'].includes(v.controls)?v.controls:'auto',keyboard:v.keyboard==='azerty'?'azerty':'wasd',
 reducedMotion:['auto','on','off'].includes(v.reducedMotion)?v.reducedMotion:'auto',contrast:v.contrast===true,largeText:v.largeText===true,
 showFPS:v.showFPS===true,performanceHUD:v.performanceHUD===true,battery:v.battery===true,haptics:v.haptics===true,sound:v.sound===true,volume:Math.round(rangeSetting(v.volume,0,100,45))};
}

export function effectiveReducedMotion(p,system=false){return p.reducedMotion==='on'||p.reducedMotion==='auto'&&system;}

export function effectiveShadows(p,forcedLow=false){return !forcedLow&&(p.shadows==='on'||p.shadows==='auto'&&p.graphics!=='performance');}

export function movementKey(key,layout='wasd'){
 const k=String(key).toLowerCase(),arrows={arrowup:'up',arrowdown:'down',arrowleft:'left',arrowright:'right'};
 if(Object.hasOwn(arrows,k))return arrows[k];const letters=layout==='azerty'?{z:'up',s:'down',q:'left',d:'right'}:{w:'up',s:'down',a:'left',d:'right'};
 return Object.hasOwn(letters,k)?letters[k]:null;
}

export function cameraDelta(dx,dy,p,gesture=false){const scale=p.camera/100;return {yaw:-dx*(gesture?.006:.009)*scale,pitch:dy*(gesture?.004:.006)*scale*(p.invertY?-1:1)};}

export function renderDue(now,last,fps,resized=false){return resized||!fps||now-last>=1000/fps-1;}

// v1.8.7: preserve simultaneous movement aliases and use the actual keyboard layout.
export function heldDirections(pressed){const held={};for(const direction of pressed.values())held[direction]=true;return held;}
export function actionKey(key,layout='wasd'){const k=String(key).toLowerCase(),map={i:'inventory',h:'potion',j:'quests',e:'talk',' ':'jump',f:'attack',[layout==='azerty'?'r':'q']:'weapon',escape:'settings'};return Object.hasOwn(map,k)?map[k]:null;}
