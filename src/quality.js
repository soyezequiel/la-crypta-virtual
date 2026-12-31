// Keep separate manual preferences for touch and desktop browsers.
const mobile=navigator.userAgentData?.mobile ||
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (matchMedia('(pointer: coarse) and (hover: none)').matches && !matchMedia('(any-pointer: fine)').matches)
const storageKey='crypta.graphics.'+(mobile?'mobile':'desktop')

export const profiles={
  performance:{pixels:600000,motion:true,motionPixels:360000,dpr:1.25,samples:0,frames:6,shadow:0,window:1536,contact:6,rays:0,reflection:0},
  balanced:{pixels:1470*776,motion:true,fxaa:true,dpr:2,samples:0,frames:10,shadow:2048,window:2048,contact:10,rays:14,reflection:12},
  high:{pixels:3000000,dpr:Infinity,samples:4,frames:16,shadow:4096,window:3072,contact:16,rays:28,reflection:22}
}
// Automatic preserves 720p even when reducing the cost of effects.
// Three floors each dimension. Round the other edge before choosing the scale.
export function renderRatio(profile,w,h,scale,maxSize,automatic=false){
  const ratio=scale*Math.min(devicePixelRatio,profile.dpr,Math.sqrt(profile.pixels/(w*h)))
  if(!automatic&&profile!==profiles.balanced)return ratio
  const short=Math.min(w,h),long=Math.max(w,h)
  const min=Math.max(720/short,1280/long)
  const floor=Math.max(Math.round(w*min)/w,Math.round(h*min)/h)
  return Math.min(maxSize/long,Math.max(ratio,floor+1e-9))
}
export function graphicsSettings(gl){
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):''
  const software=/swiftshader|llvmpipe|software|basic render/i.test(gpu)
  // Start conservatively on unknown adapters and integrated Macs. Only try
  // 4x MSAA on a known desktop GPU with enough room for both shadow maps.
  const limited=software||/OculusBrowser|Quest/i.test(navigator.userAgent)||(navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4||
    /Intel.*(?:UHD|HD Graphics)|Mali-(?:T\d+|G(?:31|51|52))\b|Adreno.*\b[45]\d\d\b/i.test(gpu)
  const fast=!mobile&&/GeForce RTX|Radeon RX [6-9][6-9]\d\d|Apple M\d+ (Max|Ultra)/i.test(gpu)
  const recommended=limited?'performance':fast?'high':'balanced'
  let initial=recommended
  let automatic=true
  try{
    const saved=localStorage.getItem(storageKey)
    if(Object.hasOwn(profiles,saved)){initial=saved;automatic=false}
  }catch{}
  return {initial,recommended,software,automatic}
}

// Two slow windows of actual camera movement are needed to step down.
// Never chase individual stalls or repeatedly try a profile that just failed.
export function motionQuality(){
  let seconds=0,frames=0,slow=0
  return (name,dt)=>{
    if(!(dt>0)||dt>.25||name==='performance'){
      seconds=frames=slow=0
      return
    }
    seconds+=Math.min(dt,.1)
    frames++
    if(seconds<1.5)return
    slow=frames/seconds<50?slow+1:0
    seconds=frames=0
    if(slow<2)return
    slow=0
    return name==='high'?'balanced':'performance'
  }
}
export function rememberQuality(name){
  try{
    if(name===null)localStorage.removeItem(storageKey)
    else localStorage.setItem(storageKey,name)
  }catch{} // Private browsing can disable storage. The current session still works.
}
