import * as T from 'three'
import {WorldMaterial} from './world-material.js'
import {canvas} from './fittings.js'

export function playlist(files={}){
  return Object.keys(files).sort((a,b)=>a.localeCompare(b,'es',{numeric:true})).map(path=>{
    const stem=path.split('/').pop().replace(/\.[^.]+$/,'')
    const clean=stem.replace(/(?:\s*\((?:official |[0-9]+kbit)[^)]*\))+$/i,'').trim()||stem
    const split=clean.indexOf(' - ')
    return {url:files[path],artist:split>0?clean.slice(0,split):'',title:split>0?clean.slice(split+3):clean}
  })
}
const digits=n=>String(n).padStart(2,'0')
const time=t=>Math.floor(t/60)+':'+digits(Math.floor(t%60))
const ink='#12171d',paper='#fff6ea',accent='#ff753e',gray='#b4bdc5'
const buttons=[96,270,480,690,864]

function draw(g,track,count,index,playing,elapsed,duration,status){
  g.fillStyle=ink;g.fillRect(0,0,960,600)
  function text(value,x,y,size,color,align='center',width=868){
    g.font='bold '+size+'px Arial'
    g.textBaseline='middle';g.textAlign=align;g.fillStyle=color
    g.fillText(value,x,y,width)
  }
  function circle(x,y,r,color){
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill()
  }
  function triangle(x,dir,size,color){
    g.fillStyle=color;g.beginPath()
    g.moveTo(x+size*dir,482);g.lineTo(x-size*dir,482-size*1.2)
    g.lineTo(x-size*dir,482+size*1.2);g.fill()
  }
  g.fillStyle=accent
  for(const [i,h] of [18,42,28,54,22].entries())g.fillRect(44+i*15,58-h/2,9,h)
  text('GARAGE',136,61,46,accent,'left')
  text(digits(count?index+1:0)+' / '+digits(count),914,61,46,gray,'right')
  text(track?.title||'Sin pistas',480,161,81,paper)
  text(status||track?.artist||(track?'La Crypta':'Agregá archivos en Música'),480,243,53,status?accent:gray)
  const progress=duration?elapsed/duration:0
  g.fillStyle='#46515c';g.fillRect(52,310,856,14)
  g.fillStyle=accent;g.fillRect(52,310,856*progress,14)
  circle(52+856*progress,317,20,accent)
  text(time(elapsed),48,372,43,gray,'left')
  text(duration?time(duration):'–:––',912,372,43,gray,'right')
  for(const i of [0,1,3,4]){
    const x=buttons[i],dir=i<2?-1:1
    circle(x,482,i===0||i===4?58:73,'#28313a')
    if(i===0||i===4){
      g.fillStyle=paper;g.fillRect(x-26,476,52,12)
      if(i===4)g.fillRect(x-6,456,12,52)
    }else{
      triangle(x-dir*6,dir,28,paper)
      g.fillRect(x+dir*29-6,449,12,66)
    }
  }
  circle(480,482,92,accent)
  if(playing){
    g.fillStyle=ink;g.fillRect(446,442,23,80);g.fillRect(491,442,23,80)
  }else triangle(490,1,36,ink)
}

export function garagePlayer(scene,walker,sound,files){
  const tracks=playlist(files)
  // The front of the existing tilted display faces +Y, behind the counter.
  const center=new T.Vector3(1.754,11.535,1.19),width=.304,height=.189
  const up=new T.Vector3(0,-.04,.183).normalize(),normal=new T.Vector3(0,up.z,-up.y)
  const plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,center),hit=new T.Vector3()
  const texture=canvas(960,600,()=>{}),g=texture.image.getContext('2d')
  const screen=new T.Mesh(new T.PlaneGeometry(width,height),new WorldMaterial({map:texture}))
  screen.name='Garage · reproductor'
  screen.position.copy(center)
  screen.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(-1,0,0),up,normal))
  scene.add(screen)
  let audio,index=0,volume=.8,error='',generation=0,dirty=true,volumeUntil=0
  let muted=sound.muted
  const playing=()=>audio&&!audio.paused&&!audio.ended
  const duration=()=>Number.isFinite(audio?.duration)?audio.duration:0
  const near=()=>walker.camera.position.distanceToSquared(center)<3.24&&walker.camera.position.y>center.y
  function refresh(){
    dirty=true
    if(near())walker.onInput?.()
  }
  function paint(){
    muted=sound.muted
    const status=error||(muted?'Música silenciada en Ajustes':
      volumeUntil||!volume?'Volumen '+Math.round(volume*100)+' %':'')
    draw(g,tracks[index],tracks.length,index,playing(),audio?.currentTime||0,duration(),status)
    texture.needsUpdate=true
    dirty=false
  }
  paint()
  function play(step=0){
    if(!tracks.length)return false
    if(!audio){
      audio=sound.receptionPlayer(center)
      if(!audio){error='Audio no disponible';refresh();return true}
      audio.volume=volume
      for(const event of ['play','pause','durationchange','timeupdate'])audio.addEventListener(event,refresh)
      audio.addEventListener('ended',()=>play(1))
      audio.addEventListener('error',()=>{error='No se pudo abrir la pista';refresh()})
    }
    const token=++generation
    if(!step&&playing()){audio.pause();refresh();return true}
    index=(index+step+tracks.length)%tracks.length
    if(step||!audio.hasAttribute('src')||error)audio.src=tracks[index].url
    error=''
    audio.play().catch(e=>{
      if(token!==generation||e.name==='AbortError')return
      error='No se pudo reproducir'
      refresh()
    })
    refresh()
    return true
  }
  function adjust(delta){
    volume=T.MathUtils.clamp(Math.round((volume+delta)*10)/10,0,1)
    if(audio)audio.volume=volume
    volumeUntil=performance.now()+1500
    refresh()
    return true
  }
  const controls=[
    {label:'Bajar volumen',activate:()=>adjust(-.1)},
    {label:'Pista anterior',activate:()=>play(-1)},
    {get label(){return playing()?'Pausar música':'Reproducir música'},activate:()=>play()},
    {label:'Pista siguiente',activate:()=>play(1)},
    {label:'Subir volumen',activate:()=>adjust(.1)}
  ]
  function target(ray,tip){
    if(!near()||!tracks.length)return
    if(tip){
      if(Math.abs(plane.distanceToPoint(tip))>.021)return
      hit.copy(tip)
    }else if(ray.direction.dot(normal)>=0||!ray.intersectPlane(plane,hit))return
    hit.sub(center)
    const x=960*(.5-hit.x/width),y=600*(.5-hit.dot(up)/height)
    if(x<0||x>960||y<0||y>600)return
    if(y>=278&&y<385&&duration()){
      const position=duration()*T.MathUtils.clamp((x-52)/856,0,1)
      return {label:'Ir a '+time(position),activate(){audio.currentTime=position;refresh();return true}}
    }
    if(y<385)return controls[2]
    return controls[buttons.findIndex((v,i)=>i===buttons.length-1||x<(v+buttons[i+1])/2)]
  }
  return {target,pointing:hand=>near()&&hand.position.distanceToSquared(center)<.12,
    update(now){
      if(!near())return false
      if(volumeUntil&&now>=volumeUntil){volumeUntil=0;dirty=true}
      if(!dirty&&muted===sound.muted)return false
      paint()
      return true
    }}
}
