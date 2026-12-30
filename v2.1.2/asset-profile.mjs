// Optimized GLBs retain their original mesh and baked base color. Use a conservative mobile GPU budget.
export function assetProfile(ua='',search='',touch=false){
 const q=new URLSearchParams(search),safari=/AppleWebKit/i.test(ua)&&/Safari/i.test(ua)&&!/CriOS|FxiOS|EdgiOS|OPiOS|Chrome|Chromium|Android/i.test(ua);
 const ios=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&touch);
 const low=q.get('quality')==='low',safe=low||q.get('safari')==='1'||ios||touch||(safari&&q.get('safari')!=='0');
 return {safe,safari,ios,disabled:q.get('assets')==='off',textureLimit:low?256:ios||touch?512:1024,concurrency:safe?1:2};
}
export const PROFILE=assetProfile(navigator.userAgent,location.search,!!matchMedia('(pointer:coarse)').matches);
