// WorldForge 1.8.0 menu data; existing simulation and save schema remain unchanged.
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
