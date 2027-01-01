import * as T from 'three'
import {WorldMaterial} from './world-material.js'
import {garagePlayer} from './garage-player.js'
import {canvas} from './fittings.js'

export function entryControls(scene,home,walker,sound){
  const notebook=garagePlayer(scene,walker,sound,home.receptionTracks)
  const center=new T.Vector3(4.922,2.506,1.25)
  const hit=new T.Vector3(),keys='123456789*0#'
  let last='',down=-1,until=0
  function draw(g){
    g.fillStyle='#d1d2cd';g.fillRect(0,0,540,360)
    g.font='bold 59px Arial';g.textAlign='center';g.textBaseline='middle'
    for(let i=0;i<12;i++){
      const x=i%3*180,y=Math.floor(i/3)*90
      g.fillStyle=i===down?'#779fe9':'#fbfaf4';g.fillRect(x+5,y+5,170,80)
      g.fillStyle='#172444';g.fillText(keys[i],x+90,y+49)
    }
  }
  const texture=canvas(540,360,draw)
  const pad=new T.Mesh(new T.PlaneGeometry(.159,.096),new WorldMaterial({map:texture}))
  pad.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(-1,0,0),new T.Vector3(0,0,1),new T.Vector3(0,1,0)))
  pad.position.copy(center);pad.name='Teclado del pasillo'
  scene.add(pad)
  function paint(){
    draw(texture.image.getContext('2d'))
    texture.needsUpdate=true
    walker.onInput?.()
  }
  function key(i){
    if(down===i&&performance.now()<until-100)return true
    down=i;until=performance.now()+180
    last=keys[i]==='*'?'':(last+keys[i]).slice(-9)
    const screen=home.keyDisplay
    const g=screen.image.getContext('2d')
    g.fillStyle='#071f9b';g.fillRect(0,70,420,72)
    g.fillStyle='#b9d6ff';g.font='bold 47px Consolas,monospace'
    g.fillText(last||'—',14,119)
    screen.needsUpdate=true
    sound.contact('switch',center,.4)
    paint()
    return true
  }
  const keyboard=Array.from(keys,(label,i)=>({label:'Tecla '+label,activate:()=>key(i)}))
  function target(ray,tip){
    const eye=walker.camera.position
    if(eye.distanceToSquared(center)<3&&eye.y>center.y){
      if(tip)hit.copy(tip)
      else if(ray.direction.y<-.001)ray.at((center.y-ray.origin.y)/ray.direction.y,hit)
      else return
      const x=(center.x-hit.x)/.159+.5,y=(center.z-hit.z)/.096+.5
      if(x>=0&&x<1&&y>=0&&y<1&&Math.abs(hit.y-center.y)<.021)return keyboard[Math.floor(y*4)*3+Math.floor(x*3)]
    }
    return notebook.target(ray,tip)
  }
  return {target,pointing:hand=>hand.position.distanceToSquared(center)<.09||notebook.pointing(hand),
    update(now){
      let changed=notebook.update(now)
      if(down>=0&&now>=until){down=-1;paint();changed=true}
      return changed
    }}
}
