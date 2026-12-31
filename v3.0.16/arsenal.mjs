export const CATALOG={fists:{name:'Håndkraft',icon:'✊',price:0,levels:0},sword:{name:'Eventyrsværd',icon:'⚔',price:100,levels:1},hammer:{name:'Forgehammer',icon:'🔨',price:300,levels:3}};
const cash=n=>Number.isFinite(n)?Math.max(0,Math.min(999999,Math.floor(n))):0;
export function arsenal(p={},campaigns=[]){
 const a=p.arsenal,ids=new Set(campaigns.map(c=>c[0])),completed=Array.isArray(a?.completed)?[...new Set(a.completed.filter(id=>ids.has(id)))]:[...ids].filter(id=>Number.isFinite(p.completed?.[id])&&p.completed[id]>0);
 const owned=['fists',...['sword','hammer'].filter(k=>(Array.isArray(a?.owned)&&a.owned.includes(k))||completed.length>=CATALOG[k].levels)];
 return {gold:cash(a?.gold),completed,owned,equipped:owned.includes(a?.equipped)?a.equipped:'fists'};
}
export function normalize(p,c){return {...p,arsenal:arsenal(p,c)};}
export function complete(p,c,id,gold){
 const a=arsenal(p,c);if(!c.some(x=>x[0]===id))return {profile:{...p,arsenal:a},gold:0,unlocked:[]};
 const first=!a.completed.includes(id),next=arsenal({...p,arsenal:{...a,completed:first?[...a.completed,id]:a.completed,gold:cash(a.gold+Math.min(500,cash(gold))+(first?50:15))}},c);
 return {profile:{...p,arsenal:next},gold:next.gold-a.gold,unlocked:next.owned.filter(k=>!a.owned.includes(k))};
}
export function purchase(p,c,k){const a=arsenal(p,c);if(!Object.hasOwn(CATALOG,k)||k==='fists'||a.owned.includes(k)||a.gold<CATALOG[k].price)return {ok:false,profile:p};return {ok:true,profile:{...p,arsenal:{...a,gold:a.gold-CATALOG[k].price,owned:[...a.owned,k]}}};}
export function equipPermanent(p,c,k){const a=arsenal(p,c);return a.owned.includes(k)?{ok:true,profile:{...p,arsenal:{...a,equipped:k}}}:{ok:false,profile:p};}
export function startInventory(p,c,only=false){const a=arsenal(p,c),owned=only?['fists']:a.owned;return {weapon:owned.includes(a.equipped)?a.equipped:'fists',permanent:owned,bag:{gold:0,potion:0,shield:0,fists:1,sword:+owned.includes('sword'),hammer:+owned.includes('hammer')}};}
export function available(b){return ['fists','sword','hammer'].filter(k=>k==='fists'||b[k]>0);}
export function nextWeapon(b,k){const a=available(b);return a[(a.indexOf(k)+1)%a.length];}
