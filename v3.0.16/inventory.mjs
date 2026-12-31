import * as old from '../v2.1.13/inventory.mjs';
export const ITEMS={...old.ITEMS,fists:{name:'Håndkraft',icon:'✊',max:1}};
export const loot=old.loot,grant=old.grant,summary=old.summary,usePotion=old.usePotion,absorb=old.absorb;
export function createInventory(){return {gold:0,potion:0,shield:0,fists:1,sword:0,hammer:0};}
export function equip(b,k){return k==='fists'||old.equip(b,k);}
