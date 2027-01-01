import * as T from 'three'
import {contains} from './footprint.js'
export const acceleration=11
// The packed walk spans still end at the old wardrobe back and console.
const wardrobe=(x,y)=>x>=9.31&&x<=9.746&&y>=.34&&y<=1.47
// Horizontal cost is a lower bound even on stairs. Keep the original
// row/column tie break when equally good cells have different heights.
const offsets=[]
for(let i=-28;i<=28;i++)for(let j=-28;j<=28;j++)
  offsets.push({i,j,d:i*i+j*j})
offsets.sort((a,b)=>a.d-b.d)
export class Walker {
  constructor(camera,spans,doors,clearance){
    this.clearance=clearance
    this.lift=this.vz=0
    this.doors=doors
    this.camera=camera
    this.spans=spans
    this.keys=new Set()
    this.stick=new T.Vector2()
    this.velocity=new T.Vector2()
    this.desired=new T.Vector2()
    this.meters=0
    this.bodycam=true
    this.resetMotion()
    camera.up.set(0,0,1)
  }
  height(x,y,z,from,scenic=false){
    if(Math.abs(z-95)<=7&&wardrobe(x,y))return this.doors?.blocks(x,y,95,from)?null:95
    // The older navigation packs still contain the kitchen minibar. Use
    // the same perimeter clearance as the updated voxel sweep.
    if(Math.abs(z-95)<=7&&x>=8.81&&x<=9.46&&y>=13.63&&y<=13.92)
      return this.doors?.blocks(x,y,95,from)?null:95
    if(this.street&&y<=-6.16){
      const k=this.street.floor(x,y,scenic)
      if(k===null||Math.abs(k-z)>7)return null
      return this.doors?.blocks(x,y,k,from)?null:k
    }
    const ix=Math.round((x+1)*25),iy=Math.round((y+11)*25)
    if(ix<0||ix>=300||iy<0||iy>=1250)return null
    const offset=(iy*300+ix)*5
    for(let i=0;i<5;i++){
      let k=this.spans[offset+i]
      if(!k)break
      const stage=this.doors?.platform
      if(stage&&Math.abs(k/25-.4-stage.floor)<.11&&contains(stage,stage.pose,x,y))
        k=Math.round((stage.floor+.268+.4)*25)
      if(Math.abs(k-z)<=7)return this.doors?.blocks(x,y,k,from)?null:k
    }
    return null
  }
  headroom(x,y,level){
    if(level===95&&wardrobe(x,y))return y<1.1?.085:.49
    if(level===95&&x>=8.81&&x<=9.46&&y>=13.63&&y<=13.92)return 2.44
    if(this.street&&y<=-6.16)return 2
    if(!this.clearance)return .6
    const i=(Math.round((y+11)*25)*300+Math.round((x+1)*25))*5
    for(let j=i;j<i+5;j++)if(this.spans[j]===level)return this.clearance[j]*.04
    return 0
  }
  resetMotion(){
    this.crouch=0
    this.crouchLocked=false
    this.stride=this.gait=this.bank=this.turn=this.nod=0
    this.offset=this.spring=this.pitchOffset=this.roll=0
  }
  get crouching(){
    return this.crouchLocked||this.keys.has('KeyX')||this.keys.has('ControlLeft')||this.keys.has('ControlRight')
  }
  get walking(){
    const k=this.keys
    return k.has('KeyW')||k.has('KeyA')||k.has('KeyS')||k.has('KeyD')||this.stick.lengthSq()>0
  }
  get settling(){
    if(this.seated)return false
    return this.crouch!==Number(this.crouching)||this.gait>.001||Math.abs(this.bank)+Math.abs(this.turn)+Math.abs(this.nod)+
      Math.abs(this.spring)+Math.abs(this.offset)>.0001||Math.abs(this.groundEye-this.groundTarget)>.0001
  }
  sit(body,id){
    const {position,quaternion}=body.group
    const yaw=Math.PI-new T.Euler().setFromQuaternion(quaternion,'ZXY').z
    this.seated={body,id,yaw,previousYaw:this.yaw,previousPitch:this.pitch,back:this.camera.position.clone(),origin:position.clone(),turn:quaternion.clone()}
    this.stop()
    this.resetMotion()
    this.yaw=yaw
    this.pitch=-.09
    this.camera.position.copy(position)
    this.camera.position.z+=body.seat-body.h/2+.77
    this.aim()
  }
  stand(){
    if(!this.seated)return false
    const {back,previousYaw,previousPitch}=this.seated
    this.seated=null
    // Return to the approach side, even when the chair faces a table.
    try{this.place(['Silla',null,[back.x,back.y,this.level/25+1.16],[back.x,back.y+1,back.z]])}
    catch{this.camera.position.copy(back)}
    this.yaw=previousYaw
    this.pitch=previousPitch
    this.aim()
    return true
  }
  jump(){
    if(this.stand())return
    const {x,y}=this.camera.position
    if(this.lift===0&&this.vz===0&&this.headroom(x,y,this.level)>.04){
      this.vz=3.12
      this.spring=-.59
      this.onInput?.()
    }
  }
  place([name,time,[x,y,z],look],scenic=false){
    let best=Infinity,p,row,col
    // The last shot was recorded sitting on the garden couch. Start on the path.
    if(time===340){ y=29.2;z=2.92 }
    const floor=Math.round((z-1.56+.4)*25)
    for(const {i,j,d} of offsets){
      if(d>best)break
      const level=this.height(x+i/25,y+j/25,floor,null,scenic)
      if(level===null)continue
      const score=d+(level-floor)**2*2
      if(score<best||score===best&&(i<row||i===row&&j<col)){
        best=score;row=i;col=j;p=[x+i/25,y+j/25,level]
      }
    }
    if(!p)throw Error('Sin piso para '+name)
    this.seated=null
    this.lift=this.vz=0
    this.resetMotion()
    this.groundTarget=this.groundEye=p[2]/25+1.16
    this.level=p[2]
    this.camera.position.set(p[0],p[1],this.level/25-.4+1.56)
    this.yaw=Math.atan2(look[0]-x,look[1]-y)
    this.pitch=Math.atan2(look[2]-z,Math.hypot(look[0]-x,look[1]-y))
    this.stop()
    this.aim()
  }
  look(dx,dy){
    if(!this.seated)this.turn=T.MathUtils.clamp(this.turn+dx*.00017,-.043,.043)
    if(!this.seated)this.nod=T.MathUtils.clamp(this.nod+dy*.00016,-.028,.028)
    this.yaw+=dx*.002
    this.pitch=T.MathUtils.clamp(this.pitch-dy*.002,-1.49,1.49)
    this.aim()
  }
  aim(){
    const pitch=this.pitch+(this.bodycam?this.pitchOffset+this.nod:0)
    this.camera.rotation.set(Math.PI/2+T.MathUtils.clamp(pitch,-1.51,1.51),this.bodycam?this.roll+this.turn:0,-this.yaw,'ZXY')
    this.onInput?.()
  }
  stop(){
    this.keys.clear();this.stick.set(0,0);this.velocity.set(0,0)
    this.crouchLocked=false
  }
  // Physical steps and thumbstick travel must cross the same collision
  // cells. Sweep short segments so neither can skip a thin closed door.
  travel(dx,dy){
    const pos=this.camera.position
    const steps=Math.ceil(Math.hypot(dx,dy)/.015)
    for(let i=0;i<steps;i++){
      const x=pos.x,y=pos.y
      for(const axis of ['x','y']){
        const target=pos[axis]+(axis==='x'?dx:dy)/steps
        const nx=axis==='x'?target:pos.x,ny=axis==='y'?target:pos.y
        const next=this.height(nx,ny,this.level,pos)
        if(next!==null&&(!this.lift||this.lift+(this.level-next)*.04<=this.headroom(nx,ny,next))){
          pos[axis]=target
          if(this.lift>0)this.lift=Math.max(0,this.lift+(this.level-next)*.04)
          this.level=next
        }else{
          if(import.meta.env?.MODE==='director')this.onDirectorBlock?.(nx,ny,this.level)
          if(this.xrPose)this.doors?.push?.(pos,nx,ny,this.level)
        }
      }
      if(x===pos.x&&y===pos.y)break
    }
  }
  // Slow frames still represent real walking time. Keep movement and door
  // sweeps interleaved, with a bounded catch-up after a long stall.
  advance(elapsed){
    if(elapsed<=0)return false
    const duration=Math.min(elapsed,.2)
    const steps=Math.ceil(duration*30),dt=duration/steps
    let changed=false
    for(let i=0;i<steps;i++){
      this.tick(dt)
      if(this.doors?.step(dt,this.camera.position))changed=true
    }
    return changed
  }
  tick(dt){
    if(this.seated){
      if(!this.walking)return
      const stick=this.stick.clone(),keys=[...this.keys]
      this.stand()
      this.stick.copy(stick)
      for(const key of keys)this.keys.add(key)
    }
    const k=this.keys
    const x=+k.has('KeyD')-k.has('KeyA')+this.stick.x
    const y=+k.has('KeyW')-k.has('KeyS')+this.stick.y
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw)
    // Change posture independently of the supporting span, jump and head bob.
    const low=Number(this.crouching)
    this.crouch=T.MathUtils.damp(this.crouch,low,13,dt)
    if(Math.abs(this.crouch-low)<.001)this.crouch=low
    const speed=low?.86:k.has('ShiftLeft')||k.has('ShiftRight')?3.68:1.78
    const v=this.desired.set(c*x+s*y,c*y-s*x).clampLength(0,1).multiplyScalar(speed)
    const rate=this.lift>0?2.4:v.lengthSq()?acceleration:17
    const before=this.velocity.x*s+this.velocity.y*c
    this.velocity.lerp(v,1-Math.exp(-dt*rate))
    const thrust=this.velocity.x*s+this.velocity.y*c-before
    if(!x&&!y&&this.velocity.lengthSq()<1e-5)this.velocity.set(0,0)
    const pos=this.camera.position
    const startX=pos.x,startY=pos.y
    this.travel(this.velocity.x*dt,this.velocity.y*dt)
    const travel=Math.hypot(pos.x-startX,pos.y-startY)
    this.meters+=travel
    this.groundTarget=this.level/25+1.16
    this.groundEye=T.MathUtils.damp(this.groundEye,this.groundTarget,15,dt)
    // Drive each footfall by actual ground travel, including strafing and wall contact.
    const pace=travel/Math.max(dt,.001)
    if(!this.lift&&!this.vz){
      // The bob reaches its low point at 3/4 of each half-cycle.
      const previous=Math.floor(this.stride/Math.PI+.25)
      this.stride+=travel*Math.PI/(.69+.119*pace)
      const contact=Math.floor(this.stride/Math.PI+.25)
      if(contact!==previous)this.onFootfall?.(pace,contact%2?1:-1,0)
    }
    const moving=this.lift||this.vz?0:Math.min(1.65,pace/1.78)
    this.gait=T.MathUtils.damp(this.gait,moving,13,dt)
    this.bank=T.MathUtils.damp(this.bank,((pos.x-startX)*c-(pos.y-startY)*s)/Math.max(dt,.001),8,dt)
    this.turn*=Math.exp(-dt*10)
    this.nod=T.MathUtils.clamp(this.nod*Math.exp(-dt*12)-.009*thrust,-.04,.04)
    if(this.vz||this.lift){
      const ceiling=this.headroom(pos.x,pos.y,this.level)
      this.lift+=this.vz*dt-4.905*dt*dt
      this.vz-=9.81*dt
      if(this.lift>=ceiling){this.lift=ceiling;this.vz=Math.min(this.vz,0)}
      if(this.lift<=0){
        if(this.vz<-.5)this.onFootfall?.(pace,0,-this.vz)
        this.spring=-Math.min(1.65,-this.vz*.48)
        this.lift=this.vz=0
      }
    }
    // Analytic damped spring for takeoff and the short compression on landing.
    const decay=Math.exp(-12*dt),a=Math.cos(15*dt),b=Math.sin(15*dt)
    const u=this.offset,vz=this.spring+12*u
    this.offset=decay*(u*a+vz*b/15)
    this.spring=decay*(vz*a-15*u*b)-12*this.offset
    const step=this.stride,beat=Math.sin(step*2)
    const bob=(.022*beat-.004*Math.cos(step*4))*this.gait
    this.roll=-.012*this.bank+.016*this.gait*Math.sin(step+.43)
    this.pitchOffset=.009*this.gait*Math.sin(2*step-.55)+.49*this.offset-.004*this.vz
    pos.z=this.groundEye-.62*this.crouch+this.lift+(this.bodycam?bob+this.offset:0)
    this.aim()
  }
}
