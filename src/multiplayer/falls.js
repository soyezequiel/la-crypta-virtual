import {Vector3,Line3} from 'three'
import {finite} from './shared.js'

export function fallAt(age) {
  return age>=0 && age<2000?Math.min(1,age/240,(2000-age)/420):0
}
export function falls(lab) {
  const {walker,camera,bottles,cafe,wake}=lab.game
  const seen=new Set()
  const path=new Line3(),spot=new Vector3(),nearest=new Vector3()
  let start=-Infinity
  lab.impact=(peer,m)=>{
    const b=lab.objects.get(m.id)
    if (!b?.group || !finite(m.from,3) || !finite(m.value.p,3) || !Number.isFinite(m.speed) ||
        m.speed<3.6 || m.speed>35 || typeof m.throwId!=='string' || m.throwId.length>64 ||
        seen.has(m.throwId) || (peer?.pose && camera.position.distanceTo(peer.pose)>18)) return
    path.start.fromArray(m.from)
    path.end.fromArray(m.value.p)
    if (path.distance()>3) return
    spot.copy(camera.position)
    spot.z-=.55
    path.closestPointToPoint(spot,true,nearest)
    spot.z=Math.max(spot.z-.65,Math.min(spot.z+.56,nearest.z))
    if (nearest.distanceTo(spot)>(b.chair?.54:.34)) return
    seen.add(m.throwId)
    if (seen.size>128) seen.delete(seen.values().next().value)
    if (performance.now()-start<4300) return
    start=performance.now()
    lab.fellAt=Date.now()
    lab.fallYaw=Math.atan2(path.end.x-path.start.x,path.end.y-path.start.y)
    walker.stop()
    if (bottles.held) bottles.release('drop')
    if (cafe.state==='held') cafe.body.fall()
    wake()
  }
  const tick=walker.tick
  walker.tick=function(dt) {
    if (performance.now()-start<2000) walker.stop()
    tick.call(this,dt)
    const age=performance.now()-start
    const down=fallAt(age)
    if (down || lab.fall) {
      camera.position.z-=down*1.08
      walker.aim()
      camera.rotateZ(down*1.15)
      wake()
    }
    lab.fall=down
  }
  const disconnect=lab.disconnect
  lab.disconnect=()=>{
    walker.tick=tick
    camera.position.z+=lab.fall*1.08||0
    walker.aim()
    lab.fall=lab.fellAt=lab.impact=null
    disconnect()
  }
}
