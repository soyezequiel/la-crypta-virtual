import * as T from 'three'
import {seed} from './artwork'
import {brazier} from './brazier'
import {fireEffects} from './fire-effects'

import {woodpile} from './woodpile'
import {garden} from './garden'

const pi=Math.PI
function wall(kit,textures,shrubTips){
  const {rod,box,line,add}=kit
  const y=28.92,z=2.86
  const point=(u,v)=>[9.853,y+u,z+v]
  const path=[]
  for(let i=0;i<=48;i++)path.push(point(.52*Math.cos(i*pi/48),.032+.52*Math.sin(i*pi/48)))
  for(const [u,v] of [[-.52,-.036],[-.035,-.036],[-.035,-.172],[-.52,-.172],[-.52,-.224],[.116,-.224],[.116,-.354],[-.52,-.354],[-.52,-.406],[.293,-.406],[.293,-.537],[-.52,-.537],[-.52,-.587],[.52,-.587],[.52,.032]])path.push(point(u,v))
  const curve=new T.CurvePath()
  for(let i=1;i<path.length;i++)curve.add(new T.LineCurve3(new T.Vector3(...path[i-1]),new T.Vector3(...path[i])))
  add(new T.TubeGeometry(curve,540,.013,8,true),[0,0,0],0xe0edff,7)
  for(const h of [-.51,.01])for(const s of [-1,1])rod([10.26,y+s*.51,z+h],[9.865,y+s*.51,z+h],.008,0x45443c)
  box([10.027,y-.784,3.045],[.14,.15,.123],0x185799,0,.012)
  box([9.947,y-.784,3.045],[.053,.064,.066],0xe8e3d8,0,.006)
  // Route the sign lead in clips behind the sign, above the woodpile.
  line([[10.02,y-.71,3.045],[10.019,y-.66,3.045],[10.02,y-.593,3.013],[10.018,y-.54,2.95],[9.863,y-.52,2.89]],.006,0x3c3936)
  for(const u of [-.66,-.54])rod([10.02,y+u,2.98],[10.096,y+u,2.98],.009,0x484545)
  woodpile(kit,seed(419),textures,y,shrubTips)
}

export function patio(kit,scene,camera,night,textures,shrubTips,eventKit){
  wall(kit,textures,shrubTips)
  garden(kit,textures)
  const rand=seed(419)
  eventKit.moveWith('brazier')
  brazier(eventKit,rand,textures)
  eventKit.moveWith('')
  return fireEffects(scene,camera,night,rand)
}
