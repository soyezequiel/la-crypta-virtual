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
  line([[9.923,y-.785,3.05],[9.923,y-.806,2.91],[10.027,y-.95,2.052],[10.022,y-.75,1.83],[10.016,y-.495,2.288]],.005,0xded8c6)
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
