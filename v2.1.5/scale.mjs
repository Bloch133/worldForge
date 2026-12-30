// WorldForge 1.6.6: character-to-world proportions, in world units.
export const DEFAULT_SCALE=.5;
export function heroScale(value){return [.5,.7,1].includes(Number(value))?Number(value):DEFAULT_SCALE;}
export function tuning(value){
 const scale=heroScale(value);
 return {scale,speed:1.5+1.9*scale,jump:5.4+.8*scale,spring:8.2+scale,radius:.13*scale,interactionPad:.16*scale,eye:.85*scale,cameraDistance:5.5+2*scale};
}
