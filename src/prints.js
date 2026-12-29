import * as T from 'three'
import {MapLoader} from './texture-upload.js'

export async function maps(regions){
 const loader=new MapLoader()
 return Object.fromEntries(await Promise.all(Object.entries(regions).map(async ([k,url])=>{
   const t=await loader.loadAsync(url)
   t.colorSpace=T.SRGBColorSpace
   t.anisotropy=6
   return [k,t]
 })))
}

// Bilinear UVs in a measured reference grid. Winding matches PlaneGeometry:
// top left, top right, bottom left and bottom right.
export function uvMap(g,width,height,points,limit=null){
 const [x,y,r,s]=points
 const [a,b,c,d]=points.length===4?[[x,y],[r,y],[x,s],[r,s]]:
   [points.slice(0,2),points.slice(2,4),points.slice(4,6),points.slice(6,8)]
 const uv=g.attributes.uv
 for(let i=0;i<uv.count;i++){
   const u=uv.getX(i),v=1-uv.getY(i)
   const val=k=>(1-v)*((1-u)*a[k]+u*b[k])+v*((1-u)*c[k]+u*d[k])
   let y=val(1)
   if(limit)y=limit(val(0),y)
   uv.setXY(i,val(0)/width,1-y/height)
 }
 return g
}
export function panel(w,h,width,height,points,limit=null){
 return uvMap(new T.PlaneGeometry(w,h,limit?36:7,limit?36:6),width,height,points,limit).rotateX(Math.PI/2)
}

