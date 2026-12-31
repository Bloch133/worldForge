// WorldForge 3.0.14 — authored Mushroom 107 LODs.
import {oakLevel} from '../v3.0.8/oak-101.mjs';
export const MUSHROOM_HEIGHT=1.2;
export const MUSHROOM_SCALE=.65/MUSHROOM_HEIGHT;
export const MUSHROOM_TRIANGLES=[2932,1449,650,350];
export function mushroomLevel(distance,scale,previous,options){return oakLevel(distance/.7,scale,previous,options);}
