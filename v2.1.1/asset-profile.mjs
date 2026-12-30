// Keep Chromium's existing visual quality; Safari gets a conservative graphics profile.
export function assetProfile(ua='',search='',touch=false){
 const q=new URLSearchParams(search),safari=/AppleWebKit/i.test(ua)&&/Safari/i.test(ua)&&!/CriOS|FxiOS|EdgiOS|OPiOS|Chrome|Chromium|Android/i.test(ua);
 const ios=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&touch);
 const safe=q.get('quality')==='low'||q.get('safari')==='1'||(safari&&q.get('safari')!=='0');
 return {safe,safari,ios,disabled:q.get('assets')==='off',textureLimit:safe?(ios||touch?512:1024):0,concurrency:safe?1:3};
}
export const PROFILE=assetProfile(navigator.userAgent,location.search,!!matchMedia('(pointer:coarse)').matches);
