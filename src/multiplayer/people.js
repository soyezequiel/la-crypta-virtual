import {inStreet} from '../street-layout.js'
import * as T from 'three'
import {mesh} from './mesh.js'
import {fallAt} from './falls.js'
import {motionInterval,recordPose,samplePose} from './motion.js'
import {characters} from './characters.js'
import {basicBatch} from './basic.js'
import {palette} from './basic-rig.js'
import {baseSkin,colorsFor,visitorLighting} from './colors.js'

// The optional XR pose contains pitch, roll and two wrist targets relative
// to the avatar. No joint names, device data or local room coordinates.
function validTracking(xr){
  const hand=v=>v===null||Array.isArray(v)&&v.length===6&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=2.5)
  return xr&&Number.isFinite(xr.pitch)&&Math.abs(xr.pitch)<=1.58&&Number.isFinite(xr.roll)&&
    Math.abs(xr.roll)<=Math.PI&&hand(xr.left)&&hand(xr.right)
}
function tracking(model,a,b,t){
  if(!b)return
  if(!a||a===b)return b
  const pose=model.tracked??={kind:'xr',left:null,right:null}
  pose.pitch=T.MathUtils.lerp(a.pitch,b.pitch,t)
  pose.roll=T.MathUtils.lerp(a.roll,b.roll,t)
  for(const side of ['left','right']){
    if(!b[side]){pose[side]=null;continue}
    const dest=pose[side]??=[]
    const start=a[side]||b[side]
    for(let i=0;i<6;i++)dest[i]=T.MathUtils.lerp(start[i],b[side][i],t)
  }
  return pose
}

// One draw call for the entire group. The small transform hierarchy stays
// on the CPU so each visitor can still walk, turn and fall independently.
function fallbackModels(scene,night={value:0}) {
  const material=new T.ShaderMaterial({
    uniforms:{night},
    vertexShader:`varying vec3 n,tint;
      ${visitorLighting}
      void main(){
        mat3 m=mat3(instanceMatrix);
        vec3 scale2=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
        n=normalMatrix*m*(normal/scale2);
        tint=instanceColor*visitorLight(instanceMatrix[3].y);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec3 n,tint; layout(location=1) out vec4 properties;
      void main(){vec3 v=normalize(n);gl_FragColor=vec4(tint*(.5+.35*v.y+.22*v.z),1.);properties=vec4(v,.86);}`
  })
  const mesh=new T.InstancedMesh(new T.CapsuleGeometry(1,1,3,8),material,32*8)
  mesh.count=0
  mesh.setColorAt(0,new T.Color())
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  scene.add(mesh)
  return {
    start(){mesh.count=0},
    add(root,distance){
      if (!root.visible || distance>32) return
      root.updateMatrixWorld(true)
      for (const part of root.children) {
        if (distance>8 && part.scale.x<.04) continue
        mesh.setColorAt(mesh.count,part.tint)
        mesh.setMatrixAt(mesh.count++,part.matrixWorld)
      }
    },
    finish(){mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true},
    dispose(){mesh.removeFromParent();mesh.geometry.dispose();material.dispose();mesh.dispose()}
  }
}

function avatar() {
  const root=new T.Group(),color=new T.Color(),dark=new T.Color(0x332638)
  root.rotation.order='ZXY'
  function part(r,len,x,y,z,tint=color) {
    const m=new T.Object3D()
    m.tint=tint
    m.rotation.x=Math.PI/2
    m.position.set(x,y,z)
    m.scale.set(r,(len+2*r)/3,r)
    root.add(m)
    return m
  }
  part(.235,.32,0,0,.98)
  part(.208,.04,0,0,1.55)
  const legs = []
  for (const sign of [-1,1]) {
    part(.025,.024,sign*.075,.193,1.56,dark)
    part(.082,.3,sign*.29,0,1)
    legs.push(part(.102,.44,sign*.122,0,.36,dark))
  }
  const tag = document.createElement('div')
  tag.className = 'visitor'
  tag.innerHTML = '<img hidden alt=""><span></span><b hidden></b>'
  document.body.append(tag)
  root.visible = false
  tag.hidden=true
  return {root,tag,legs,color,skin:new T.Color(baseSkin),samples:[],modelId:'',remove(){tag.remove()}}
}

function restore(game,key) {
  game.go(8)
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (!saved || ![saved.x,saved.y,saved.level,saved.yaw].every(Number.isFinite)) return
    const {x,y,level,yaw} = saved
    const z = level/25+1.16
    game.walker.place(['Regreso',null,[x,y,z],[x+Math.sin(yaw),y+Math.cos(yaw),z]])
  } catch { game.go(8) }
}

export function startVisit(lab) {
  const life=lab.lifecycle
  const {game,identity} = lab
  const {camera,walker,doors,wake,state,scene} = game
  const key = lab.topic + ':position:' + identity.account
  life.add(wake)
  life.add(()=>game.viewer.resetView())
  life.add(()=>{
    lab.mesh=lab.avatars=lab.status=lab.frame=lab.refreshCharacters=null
  })
  // The portal selects the final view after the shared house has been restored.
  // A first-time visitor may also choose Nostr from the arrival screen.
  if (!game.travel?.pending && !state.atPortal && !state.choseActivity) {
    restore(game,key)
    state.labelPosition()
  }
  state.atPortal=false
  // Claims travel with presence. Simultaneous arrivals converge by session id.
  game.bottles.occupied=(body,contest=false)=>{
    const id=body.place??lab.ids.get(body)
    for(const peer of lab.mesh.peers.values()){
      if(peer.pose?.seat===id&&(!contest||peer.id<identity.session)&&
          body.group.position.distanceToSquared(peer.pose)<(body.place?1.9:1.6))return true
    }
    return false
  }
  life.add(()=>{delete game.bottles.occupied;walker.stand?.()})
  const badge = document.createElement('div')
  badge.id = 'presence'
  life.add(()=>badge.remove())
  document.body.append(badge)
  const point = new T.Vector3()
  const avatars = new Map(),bodies=fallbackModels(scene,game.viewer.u?.night)
  life.add(()=>bodies.dispose())
  const visitors=basicBatch(game)
  life.add(()=>visitors.dispose())
  const feet=game.viewer.u?.visitorFeet?.value,nearby=[]
  life.add(()=>feet?.fill(0))
  life.add(()=>game.viewer.mirrors?.releasePlayer())
  function removeAvatar(id) {
    const model=avatars.get(id)
    if (!model) return
    avatars.delete(id)
    life.run(()=>model.character?.dispose())
    life.run(()=>model.basic?.skeleton.dispose())
    life.run(()=>model.remove())
    if (model.character) life.run(()=>game.viewer.resetView())
  }
  life.add(()=>{for (const id of avatars.keys()) removeAvatar(id)})
  let animationTimer
  life.add(()=>clearTimeout(animationTimer))
  function applyColors(avatar) {
    const colors=avatar.colors?.model===avatar.modelId ? avatar.colors : null
    avatar.color.set(avatar.modelId ? avatar.defaultColor : colors?.cloth || avatar.defaultColor)
    avatar.skin.set(colors?.skin || baseSkin)
    avatar.character?.setClothing?.(colors?.cloth)
  }
  async function setCharacter(peer) {
    const avatar=avatars.get(peer.id)
    const id=lab.admin?.modelFor(peer.account) || ''
    if (!avatar || avatar.modelId===id) return
    avatar.modelId=id
    const request=avatar.request=Symbol()
    avatar.character?.dispose()
    avatar.character=null
    applyColors(avatar)
    if (!id) {
      game.viewer.resetView()
      wake()
      return
    }
    try {
      const character=await characters.get(id).load()
      if (avatars.get(peer.id)!==avatar || avatar.request!==request) return character.dispose()
      avatar.basic?.skeleton.dispose()
      avatar.basic=null
      avatar.character=character
      applyColors(avatar)
      scene.add(character.body)
      game.viewer.resetView()
      wake()
    } catch (error) {
      if (avatars.get(peer.id)!==avatar || avatar.request!==request) return
      avatar.modelId=null
      console.warn('No se pudo cargar el modelo. Se mantiene el avatar básico.',error)
    }
  }
  lab.refreshCharacters=()=>{
    lab.appearance?.refresh()
    for (const peer of lab.mesh.peers.values()) setCharacter(peer)
  }
  let lastLabels=0
  let seq = 0, previous = '', lastPose, lastSent = 0, dirty = false, wasMoving = false
  function status() {
    state.refreshEntry?.()
    const members = [...lab.mesh.peers.values()]
    const limited = members.some(p=>p.limited)
    const count = members.length+1
    badge.textContent = count + ' en la casa' + (limited?' · Conexión limitada':'') +
      (lab.incomplete?' · Faltan cambios · Podés explorar a solas':
        !lab.loaded?' · Recuperando':!lab.mesh.sockets.size || lab.pending ? ' · Sincronización pendiente':' · Guardado')
    const keys = [...members.map(p=>p.id),identity.session].sort()
    const defaultColor=palette[keys.indexOf(identity.session)%palette.length]
    if (lab.defaultColor!==defaultColor) {
      lab.defaultColor=defaultColor
      lab.appearance?.updateDefault()
    }
    for (const peer of members) {
      const model = avatars.get(peer.id)
      const automatic=palette[keys.indexOf(peer.id)%palette.length]
      if (model.defaultColor!==automatic) {
        model.defaultColor=automatic
        applyColors(model)
      }
      model.tag.querySelector('span').textContent = peer.name
    }
    lab.updateMembers?.()
    wake()
  }
  function pose() {
    const seat=walker.seated?walker.seated.body.place??lab.ids.get(walker.seated.body):undefined
    if (!state.active && lastPose && !lastPose.xr && lastPose.seat===seat && !lab.fall && !lastPose.fellAt) return lastPose
    const {x,y,z} = camera.position
    const xr=state.active?walker.xrPose:undefined
    const crouch=xr?walker.xrCrouch:walker.crouch
    const height=xr&&!seat?walker.groundEye+walker.lift-.62*crouch:z+(lab.fall||0)*1.08
    return {type:'pose',x,y,z:height,floor:walker.level/25-.4,seat,yaw:walker.seated?.yaw??walker.yaw,crouch,xr,
      fellAt:lab.fall?lab.fellAt:undefined,fallYaw:lab.fallYaw||0}
  }
  function sendPose(force=false) {
    const current = pose()
    const json = JSON.stringify(current)
    const moving = previous !== json
    // Repeat the final position on the reliable channel after movement stops.
    if (!force && !moving && !wasMoving && Date.now()-lastSent < 3500) return
    wasMoving = moving
    previous = json
    lastPose = current
    lastSent = Date.now()
    lab.mesh.broadcast({...current,seq:++seq,stamp:performance.now()},moving && !force)
    if (moving && state.active && !walker.lift && !walker.vz) dirty = true
  }
  lab.flushPose=()=>sendPose(true)
  life.add(()=>{lab.flushPose=null})
  function save() {
    if (!dirty || !lastPose || lastPose.seat || walker.lift || walker.vz) return
    const {x,y,yaw,floor} = lastPose
    try {localStorage.setItem(key,JSON.stringify({x,y,yaw,level:Math.round((floor+.4)*25)}))} catch {}
    dirty = false
  }
  function receive(peer,m) {
    if (m.type==='colors') {
      if (m.model!=='' && !characters.has(m.model)) return
      const avatar=avatars.get(peer.id)
      const colors=colorsFor(m.model,m)
      if (avatar.colors?.model===m.model && avatar.colors.cloth===colors.cloth && avatar.colors.skin===colors.skin) return
      avatar.colors=colors
      applyColors(avatar)
      game.viewer.resetView()
      wake()
      return
    }
    if (m.type !== 'pose') return lab.message?.(peer,m)
    if (![m.x,m.y,m.z,m.floor,m.yaw,m.seq].every(Number.isFinite) ||
        (Math.abs(m.x)>30&&!inStreet(m.x,m.y)) || Math.abs(m.y)>60 || Math.abs(m.z)>15 || m.seq <= (peer.pose?.seq ?? 0)) return
    if(typeof m.seat!=='string'||!lab.objects.get(m.seat)?.chair&&!game.bottles.seats?.all.has(m.seat))m.seat=undefined
    m.crouch=Number.isFinite(m.crouch)?Math.max(0,Math.min(1,m.crouch)):0
    const model = avatars.get(peer.id)
    if(validTracking(m.xr))m.xr={kind:'xr',pitch:m.xr.pitch,roll:m.xr.roll,left:m.xr.left,right:m.xr.right}
    else delete m.xr
    if (peer.pose && !peer.pose.xr && !m.xr && ['x','y','z','floor','yaw','fellAt','crouch','seat'].every(k=>peer.pose[k]===m[k])) {
      peer.pose.seq=m.seq
      return
    }
    recordPose(model.samples,m,m.relayed===true)
    game.viewer.resetView()
    const age=(lab.environment?.peerTime(peer.id)??Date.now())-m.fellAt
    if (peer.pose?.fellAt!==m.fellAt) peer.fallStart=Number.isSafeInteger(m.fellAt) && age>=-500 ?
      performance.now()-Math.max(0,age) : undefined
    peer.pose = m
    wake()
  }
  const handlers = {
    joined(peer,announced) {
      avatars.set(peer.id,avatar())
      setCharacter(peer)
      if (announced) lab.voice?.joined(peer)
      status()
    },
    ready(peer) {
      sendPose(true)
      if (lab.appearance) lab.mesh.transmit(peer,lab.appearance.packet)
      lab.ready?.(peer)
      status()
    },
    left(peer) {
      removeAvatar(peer.id)
      lab.left?.(peer)
      status()
    },
    status,data:receive,
    track:peer=>lab.track?.(peer),
    event:(e,url)=>lab.event?.(e,url),
    synced:url=>lab.synced?.(url),
    ack:(...args)=>lab.ack?.(...args),
    blocked:account=>lab.blocked?.(account)
  }
  lab.mesh=mesh(lab,handlers)
  lab.avatars = avatars
  lab.status = status
  const motion = setInterval(sendPose,motionInterval)
  life.add(()=>clearInterval(motion))
  const saveTimer = setInterval(save,1500)
  life.add(()=>clearInterval(saveTimer))
  life.add(save)
  status()
  function resume() {
    if (document.hidden) save()
    else {
      lab.mesh.announce()
      sendPose(true)
      lab.resync?.()
    }
  }
  document.addEventListener('visibilitychange',resume,{signal:life.signal})
  lab.frame = () => {
    const now=performance.now()
    let moving = lab.shared?.progress(now),animationDelay=0
    const labels=now-lastLabels>=32 || !walker.walking
    if (labels) lastLabels=now
    bodies.start()
    camera.updateMatrixWorld()
    visitors.start()
    nearby.length=0
    for (const peer of lab.mesh.peers.values()) {
      const p = peer.pose
      if (!p) continue
      const model=avatars.get(peer.id)
      const {root,tag,legs,samples,character} = model
      const {from,to,fraction}=samplePose(samples,now)
      const down=fallAt(now-peer.fallStart)
      const walking = Math.hypot(to.x-from.x,to.y-from.y)>.001
      if (samples.length>1) moving=true
      root.position.copy(from).lerp(to,fraction)
      const distance=camera.position.distanceTo(root.position)
      // The camera already dipped. Anchor the skeleton at the feet and
      // interpolate the knee bend on the same timeline as the eye height.
      const crouch=(from.crouch+(to.crouch-from.crouch)*fraction)*(1-down)
      root.sitting=!!p.seat&&!down
      root.crouch=crouch
      root.position.z+=.62*crouch-1.56
      const turn=to.yaw-from.yaw
      const yaw=from.yaw+Math.atan2(Math.sin(turn),Math.cos(turn))*fraction
      root.rotation.z=down && Number.isFinite(p.fallYaw)?-p.fallYaw:-yaw
      root.rotation.x=-down*1.5
      if (down) {root.position.z=p.floor+.23*down;moving=true}
      root.visible = distance > .45
      root.gesture=lab.gestures?.sample(peer.id,now)??tracking(model,from.xr,to.xr,fraction)
      if (character) {
        if (character.update(root,distance,walking,down,yaw,now,game,lab.voice?.sources.get(peer.id))) moving=true
        if (character.body.visible && state.active && distance<18)
          animationDelay=distance<8 ? 34 : animationDelay || 100
      } else if (visitors.ready()) {
        if (visitors.add(model,distance,walking,down,yaw,now,lab.voice?.sources.get(peer.id))) moving=true
      } else {
        root.scale.z=1-.34*crouch
        const stride=walking ? .44*Math.sin(now*.012) : 0
        legs[0].rotation.x=Math.PI/2+stride+.42*down
        legs[1].rotation.x=Math.PI/2-stride-.28*down
        bodies.add(root,distance)
        root.scale.z=1
      }
      if (root.gesture && root.visible) moving=true
      if (feet && root.visible && distance<6.5 && (!character||character.body.visible)) {
        model.distance=distance
        model.floor=from.floor+(to.floor-from.floor)*fraction
        if(root.position.z-model.floor<2/3)nearby.push(model)
      }
      if (!labels) continue
      point.copy(root.position)
      point.z += 1.91-.5*crouch
      point.project(camera)
      const hidden = !state.active || !root.visible || distance>9 || Math.abs(point.z)>1 ||
        Math.abs(point.x)>1.2 || Math.abs(point.y)>1.2 ||
        Math.abs(p.floor-walker.level/25+.4)>1.7 ||
        !doors.visible(p,camera.position.x,camera.position.y,p.x-camera.position.x,p.y-camera.position.y)
      if (tag.hidden!==hidden) tag.hidden=hidden
      if (hidden) continue
      const x=(point.x+1)*innerWidth*.5,y=(1-point.y)*innerHeight*.5
      tag.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-100%)'
      tag.style.opacity = Math.min(1,(9-distance)/4)
      const img = tag.firstChild
      const hidePhoto=!peer.picture || distance>3
      if (img.hidden!==hidePhoto) img.hidden=hidePhoto
      if (!img.hidden && img.getAttribute('src') !== peer.picture) {
        img.referrerPolicy = 'no-referrer'
        img.src = peer.picture
      }
    }
    nearby.sort((a,b)=>a.distance-b.distance)
    feet?.fill(0)
    for(let i=0;i<nearby.length && i*4<feet.length;i++){
      const {root,distance,floor}=nearby[i]
      const j=i*4
      feet[j]=root.position.x
      feet[j+1]=root.position.y
      feet[j+2]=floor
      feet[j+3]=Math.min(1,6.5-distance)*Math.max(0,1-Math.max(0,root.position.z-floor)*1.5)
    }
    bodies.finish()
    if (visitors.finish()) moving=true
    if (visitors.delay) animationDelay=Math.min(animationDelay||Infinity,visitors.delay)
    if (animationDelay && !animationTimer)
      animationTimer=setTimeout(()=>{animationTimer=null;wake()},animationDelay)
    if(lab.gestures?.frame(now))moving=true
    return moving||!!lab.fall
  }
}
