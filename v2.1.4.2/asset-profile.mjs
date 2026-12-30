// Mobile texture budget: higher resolution for large and prominent assets.
const LARGE=new Set(['tree','pine','house','portal','stall']);
export function assetProfile(ua='',search='',touch=false){
 const q=new URLSearchParams(search),safari=/AppleWebKit/i.test(ua)&&/Safari/i.test(ua)&&!/CriOS|FxiOS|EdgiOS|OPiOS|Chrome|Chromium|Android/i.test(ua);
 const ios=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&touch);
 const low=q.get('quality')==='low',high=q.get('quality')==='high',mobile=ios||touch,safe=low||q.get('safari')==='1'||mobile||(safari&&q.get('safari')!=='0');
 return {safe,safari,ios,mobile,low,high,disabled:q.get('assets')==='off',textureLimit:low?256:1024,concurrency:safe?1:2,renderStart:low?.65:mobile?.80:1,renderMax:low?.75:mobile?.90:1};
}
export function textureSize(kind,p){return p.low?256:p.mobile&&!p.high&&!LARGE.has(kind)?512:1024;}
export const PROFILE=assetProfile(navigator.userAgent,location.search,!!matchMedia('(pointer:coarse)').matches);
