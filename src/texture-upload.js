import {TextureLoader} from 'three'

// Decode from the compressed file. Creating a bitmap from an HTMLImageElement
// can force the browser to decode synchronously on the rendering thread.
const pending=new WeakMap()
export class MapLoader extends TextureLoader{
  async loadAsync(url,flip=true,open=null){
    if(typeof createImageBitmap!=='function'||!(navigator.deviceMemory>=8)||url.endsWith('.svg'))return super.loadAsync(url)
    const {response,discard}=open?await open():{response:await fetch(url)}
    if(!response.ok)throw Error(url+' '+response.status)
    let src
    try{
      const bytes=await response.blob()
      src=URL.createObjectURL(bytes)
      const texture=await super.loadAsync(src)
      const bitmap=createImageBitmap(bytes,{imageOrientation:flip?'flipY':'none',premultiplyAlpha:'none',colorSpaceConversion:'none'}).catch(()=>null)
      pending.set(texture,bitmap)
      return texture
    }catch{
      // A bad cache entry or a blocked blob URL must not prevent startup.
      await discard?.()
      return super.loadAsync(url)
    }finally{if(src)URL.revokeObjectURL(src)}
  }
}

export async function uploadImages(renderer,textures,needed=()=>true){
  const list=Array.from(textures)
  const decode=i=>{
    const t=list[i]
    return pending.get(t)??t?.image.decode?.().catch(()=>{})
  }
  let ready=decode(0),last=performance.now()
  for(let i=0;i<list.length;i++){
    const bitmap=await ready
    if(!needed())break
    ready=decode(i+1)
    const texture=list[i],image=texture.image
    try{
      if(bitmap)texture.image=bitmap
      renderer.initTexture(texture)
    }finally{
      // Keep the original source for quality changes and context restoration.
      if(bitmap){
        texture.image=image
        bitmap.close()
      }
      pending.delete(texture)
    }
    if(performance.now()-last>20){
      await (globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0)))
      last=performance.now()
    }
  }
}
