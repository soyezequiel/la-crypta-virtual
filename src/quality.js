// Decide once per page load so rotating the phone or resizing a desktop
// window never changes the profile.
const mobile=navigator.userAgentData?.mobile ||
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (matchMedia('(pointer: coarse) and (hover: none)').matches && !matchMedia('(any-pointer: fine)').matches)
export const recommended=mobile?'performance':'high'
const storageKey='crypta.graphics.'+(mobile?'mobile':'desktop')

export const profiles={
  performance:{pixels:600000,dpr:1.25,samples:0,frames:6,shadow:0,window:1536,contact:6,rays:0,reflection:0},
  balanced:{pixels:1350000,dpr:2,samples:0,frames:10,shadow:2048,window:2048,contact:10,rays:14,reflection:12},
  high:{pixels:3000000,dpr:Infinity,samples:4,frames:16,shadow:4096,window:3072,contact:16,rays:28,reflection:22}
}
export function initialQuality(){
  try{
    const saved=localStorage.getItem(storageKey)
    if(Object.hasOwn(profiles,saved))return saved
  }catch{}
  return recommended
}
export function rememberQuality(name){
  try{
    if(name===recommended)localStorage.removeItem(storageKey)
    else localStorage.setItem(storageKey,name)
  }catch{} // Private browsing can disable storage. The current session still works.
}
