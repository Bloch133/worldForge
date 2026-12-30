// Browser capabilities, lifecycle and optional power saving. No device-specific assumptions.
export function shouldFrame({ready=true,hidden=false,menu=false,stopped=false}={}){return ready&&!hidden&&!menu&&!stopped;}
export function powerFPS(normal,battery){return battery?Math.min(normal||30,30):normal;}
export function powerTier(tier,battery){return battery?Math.max(2,tier):tier;}
export function touchPoint(rect,x,z){return {dx:x-rect.left-rect.width/2,dz:z-rect.top-rect.height/2,radius:Math.max(1,Math.min(rect.width,rect.height)*.34)};}
export function hapticPattern(kind){return ({jump:12,attack:15,crystal:[12,25,12],damage:28,win:[20,40,20]})[kind]||null;}
export function offlineAssetPaths(kinds){return kinds.flatMap(k=>['assets/world/'+k+'.glb','assets/world/'+k+'-ktx2.glb']);}
