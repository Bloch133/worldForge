// WorldForge 3.0.6: correct purple baked lighting in the Adventurer's color atlas.
// One-time CPU transform at load; no additional GPU textures or per-frame work.
const corrected=new WeakSet();
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
export function leatherColor(r,g,b){
 const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
 if(d<1e-8||max<1e-8)return [r,g,b];
 const h=((max===r?(g-b)/d:max===g?(b-r)/d+2:(r-g)/d+4)*60+360)%360;
 const s=d/max;
 // Select violet/magenta; leave blue cloth, cyan goggles, red scarf and skin alone.
 const w=.96*smooth((h-246)/22)*(1-smooth((h-327)/25))*smooth((s-.07)/.16);
 const l=.2126*r+.7152*g+.0722*b;
 return [r+(clamp(l*1.30)-r)*w,g+(clamp(l*.93)-g)*w,b+(clamp(l*.72)-b)*w];
}
export function correctHeroAtlas(T,texture){
 if(!texture||corrected.has(texture))return {status:'unchanged'};
 const image=texture.image,w=image?.width,h=image?.height;
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1||w*h>4194304)return {status:'unsupported'};
 try{
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Canvas unavailable');
   ctx.drawImage(image,0,0,w,h);
   const img=ctx.getImageData(0,0,w,h),a=img.data;
   let changed=0;
   for(let i=0;i<a.length;i+=4){
     if(!a[i+3])continue;
     const [r,g,b]=leatherColor(a[i]/255,a[i+1]/255,a[i+2]/255);
     const R=Math.round(r*255),G=Math.round(g*255),B=Math.round(b*255);
     if(Math.max(Math.abs(R-a[i]),Math.abs(G-a[i+1]),Math.abs(B-a[i+2]))>3)changed++;
     a[i]=R;a[i+1]=G;a[i+2]=B;
   }
   ctx.putImageData(img,0,0);
   // Keep the glTF UV transform, orientation, sampler, color space and texture identity.
   texture.source=new T.Source(canvas);texture.needsUpdate=true;
   corrected.add(texture);
   return {status:'corrected',width:w,height:h,changed};
 }catch(e){console.warn('[WF3] Atlas correction failed; original texture retained.',e);return {status:'fallback',detail:String(e.message||e)};}
}
