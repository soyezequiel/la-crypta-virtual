import * as T from 'three'
import {sunDirection as sun} from './daylight.js'
import {seed} from './artwork'

// Project both casters and receivers onto Z=0. The low sun sends upper
// branches beyond the curb, so the same 2048 x 384 map extends north.
const dx=-sun.x/sun.z,dy=-sun.y/sun.z
const width=256,height=46,left=-80,bottom=-30
export const treeProjection={
  TREE_SLOPE:`vec2(${dx},${dy})`,
  'TREE_UV(p)':`((p)*vec2(${1/width},${1/height})+vec2(${-left/width},${-bottom/height}))`
}

// Project the trees onto Villanueva once, in metres. Both the pavement
// and the car paint read the same filtered mask as the camera moves.
export function streetShade(){
  const c=document.createElement('canvas')
  c.width=2048;c.height=384
  const g=c.getContext('2d')
  g.setTransform(c.width/width,0,0,c.height/height,-left*c.width/width,-bottom*c.height/height)
  const mask=new T.CanvasTexture(c)
  mask.flipY=false
  function shade(x,y,z,r,base,stem,radius,opacity=1){
    if(y>0||y< -35||x< -80||x>176)return
    const random=seed(Math.round(x*14253+y*811))
    g.save()
    g.globalAlpha=opacity
    if(base){
      const sx=stem.x+stem.z*dx,sy=stem.y+stem.z*dy
      g.strokeStyle='rgba(0,0,0,.55)'
      g.lineCap='round';g.lineWidth=radius*1.77
      g.beginPath();g.moveTo(base.x+base.z*dx,base.y+base.z*dy);g.lineTo(sx,sy);g.stroke()
      g.lineWidth=radius*.76
      for(let i=0;i<6;i++){
        const a=2.4*i
        g.beginPath();g.moveTo(sx,sy)
        g.quadraticCurveTo(sx-.61+radius*Math.cos(a),sy+.65+radius*Math.sin(a),
          x+dx*z+r*.75*Math.cos(a),y+dy*z+r*.67*Math.sin(a))
        g.stroke()
      }
    }
    g.translate(x+z*dx,y+z*dy)
    g.rotate(Math.atan2(-dy,-dx))
    g.scale(r*1.19,r)
    // Overlapping crowns and gaps between small clusters of leaves.
    const penumbra=g.createRadialGradient(0,0,.1,0,0,1.25)
    penumbra.addColorStop(0,'rgba(0,0,0,.52)')
    penumbra.addColorStop(1,'rgba(0,0,0,0)')
    g.fillStyle=penumbra
    g.fillRect(-1.25,-1.25,2.5,2.5)
    g.fillStyle='rgba(0,0,0,.44)'
    for(let i=0;i<31;i++){
      const a=i*2.4,d=Math.sqrt(random())*.95,dx=d*Math.cos(a),dy=d*Math.sin(a)
      g.beginPath()
      for(let j=0;j<26;j++){
        const u=dx+.54*(random()-.5),v=dy+.54*(random()-.5)
        g.moveTo(u,v)
        g.ellipse(u,v,.034+random()*.091,.023+random()*.056,a+j,0,2*Math.PI)
      }
      g.fill()
    }
    g.restore()
  }
  return {shade,mask}
}
