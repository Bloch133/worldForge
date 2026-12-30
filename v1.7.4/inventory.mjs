// Adventure-local inventory.
export const ITEMS={gold:{name:'Guld',icon:'🪙',max:999999},potion:{name:'Helbredelsesdrik',icon:'🧪',max:99},shield:{name:'Skjoldladning',icon:'🛡',max:99},sword:{name:'Eventyrsværd',icon:'⚔',max:1},hammer:{name:'Forgehammer',icon:'🔨',max:1}};
const int=(v,d,min,max)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,Math.round(v))):d;
export function loot(v={},legacy=false){if(!v||typeof v!=='object')v={};return {gold:int(v.gold,legacy?10:0,0,500),potion:int(v.potion,legacy?1:0,0,10),shield:int(v.shield,0,0,10),weapon:['sword','hammer'].includes(v.weapon)?v.weapon:'none',heal:int(v.heal,legacy?1:0,0,3)};}
export function createInventory(start='sword',both=true){const first=start==='hammer'?'hammer':'sword';return {gold:0,potion:0,shield:0,sword:both||first==='sword'?1:0,hammer:both||first==='hammer'?1:0};}
export function grant(bag,reward){const q=loot(reward),added={gold:0,potion:0,shield:0,sword:0,hammer:0};for(const k of Object.keys(added)){const n=k==='sword'||k==='hammer'?Number(q.weapon===k):q[k],old=bag[k];bag[k]=Math.min(ITEMS[k].max,old+n);added[k]=bag[k]-old;}return added;}
export function summary(v){const a=[];for(const k of Object.keys(ITEMS))if(v[k])a.push((k==='sword'||k==='hammer'?'':v[k]+' ')+ITEMS[k].name);if(v.weapon&&v.weapon!=='none'&&ITEMS[v.weapon])a.push(ITEMS[v.weapon].name);if(v.heal)a.push('+'+v.heal+' liv');return a.join(' · ')||'Ingen genstande';}
export function usePotion(bag,h,max=3){if(!bag.potion||h>=max||h<=0)return {used:false,health:h};bag.potion--;return {used:true,health:Math.min(max,h+1)};}
export function absorb(bag,damage){if(damage>0&&bag.shield>0){bag.shield--;return {damage:Math.max(0,damage-1),blocked:true};}return {damage,blocked:false};}
export function equip(bag,key){return (key==='sword'||key==='hammer')&&bag[key]>0;}
