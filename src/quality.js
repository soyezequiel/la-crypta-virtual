// Decide once per page load so rotating the phone or resizing a desktop
// window never changes the profile.
const mobile=navigator.userAgentData?.mobile ||
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (matchMedia('(pointer: coarse) and (hover: none)').matches && !matchMedia('(any-pointer: fine)').matches)
const storageKey='crypta.graphics.'+(mobile?'mobile':'desktop')

export const profiles={
  performance:{pixels:600000,motion:true,motionPixels:360000,dpr:1.25,samples:0,frames:6,shadow:0,window:1536,contact:6,rays:0,reflection:0},
  balanced:{pixels:1470*776,motion:true,fxaa:true,dpr:2,samples:0,frames:10,shadow:2048,window:2048,contact:10,rays:14,reflection:12},
  high:{pixels:3000000,dpr:Infinity,samples:4,frames:16,shadow:4096,window:3072,contact:16,rays:28,reflection:22}
}
// Keep the 720p minimum in either orientation, including the diagnostic replay.
// Three floors each dimension. Round the other edge before choosing the scale.
export function renderRatio(profile,w,h,scale,maxSize){
  const ratio=scale*Math.min(devicePixelRatio,profile.dpr,Math.sqrt(profile.pixels/(w*h)))
  if(profile!==profiles.balanced)return ratio
  const short=Math.min(w,h),long=Math.max(w,h)
  const min=Math.max(720/short,1280/long)
  const floor=Math.max(Math.round(w*min)/w,Math.round(h*min)/h)
  return Math.min(maxSize/long,Math.max(ratio,floor+1e-9))
}
export function graphicsSettings(gl){
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):''
  const software=/swiftshader|llvmpipe|software|basic render/i.test(gpu)
  const recommended='balanced'
  let initial=recommended
  try{
    const saved=localStorage.getItem(storageKey)
    if(Object.hasOwn(profiles,saved))initial=saved
  }catch{}
  return {initial,recommended,software}
}
export function rememberQuality(name){
  try{
    if(name===null)localStorage.removeItem(storageKey)
    else localStorage.setItem(storageKey,name)
  }catch{} // Private browsing can disable storage. The current session still works.
}
