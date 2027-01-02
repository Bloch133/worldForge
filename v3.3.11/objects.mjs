// Preserve existing collision and asset functions; extend only serialization.
import * as base from '../v3.2.0/objects.mjs';
import {attach} from './dynamic-properties.mjs';
export * from '../v3.2.0/objects.mjs';
export function clean(o){return attach(base.clean(o),o);}
export function migrate(w){const next=base.migrate(w),raw=new Map((w.placed||[]).map(o=>[o.id,o]));return {...next,placed:next.placed.map(o=>attach(o,raw.get(o.id)))};}
