import {Euler,Quaternion} from 'three'

// Sample the received voice before spatial attenuation. No audio leaves Web Audio.
export function voiceMeter(source) {
  const analyser=source.context.createAnalyser()
  analyser.fftSize=1024
  const samples=new Float32Array(analyser.fftSize)
  source.connect(analyser)
  const level=()=>{
    analyser.getFloatTimeDomainData(samples)
    let sum=0
    for (const v of samples) sum+=v*v
    const rms=Math.sqrt(sum/samples.length)
    return Math.min(1,Math.sqrt(Math.max(0,rms-.007)*8))
  }
  level.dispose=()=>source.disconnect(analyser)
  return level
}

const smooth=(a,b,dt,rate)=>a+(b-a)*(1-Math.exp(-dt*rate))
const clamp=(a,limit)=>Math.max(-limit,Math.min(limit,a))

// Drive anatomical bones in model axes, preserving the rest orientation from Blender.
export const tigerRig=model=>animalRig(model,.39,.73,.36,9)
export const gorilaRig=model=>animalRig(model,.31,.99,.29,0)
export const panteraRig=model=>animalRig(model,.34,1.02,.36,9)
export const avestruzRig=model=>animalRig(model,.265,1.34,.36,1,{ostrich:true})
export const osoRig=model=>animalRig(model,.26,.78,.318,1,{neckPitch:.26,neckYaw:.38})

function animalRig(model,jawAngle,lidAngle,armSwing,tailBones,{ostrich=false,neckPitch=0,neckYaw=0}={}) {
  const bones={},e=new Euler(),q=new Quaternion()
  model.updateMatrixWorld(true)
  model.traverse(node=>{
    if (!node.isBone) return
    const rest=node.getWorldQuaternion(new Quaternion())
    const inverse=node.parent.getWorldQuaternion(new Quaternion()).invert()
    bones[node.name]={node,rest,inverse}
  })
  function turn(name,x=0,y=0,z=0) {
    const {node,rest,inverse}=bones[name]
    q.setFromEuler(e.set(x,y,z,'YXZ'))
    node.quaternion.copy(inverse).multiply(q).multiply(rest)
  }
  const pelvis=bones.Pelvis.node,home=pelvis.position.clone()
  const headPitch=ostrich ? .75 : 1-neckPitch
  const headYaw=ostrich ? .66 : 1-neckYaw
  const up=home.clone().set(0,1,0).applyQuaternion(bones.Pelvis.inverse)
  let last,phase=0,walk=0,jaw=0,ex=0,ey=0,hx=0,hy=0
  let nextLook=0,sx=0,sy=0,nextBlink=0
  return function animate(now,{walking=false,down=0,voice=0,x=0,y=0,near=true,blink,motion}={}) {
    const dt=last===undefined ? .033:Math.min(.12,Math.max(0,now-last))
    last=now
    if (now>nextLook) {
      sx=(Math.random()-.5)*.13
      sy=(Math.random()-.5)*.08
      nextLook=now+.45+Math.random()*1.45
    }
    if (now>nextBlink+.19 || !nextBlink) nextBlink=now+1.8+Math.random()*4.1
    const lid=near ? blink??Math.max(0,Math.min(1,(now-nextBlink)/.063,(nextBlink+.19-now)/.113)) : 0
    hx=smooth(hx,clamp(x*.55,.29),dt,5)
    hy=smooth(hy,clamp(y*.6,.16)+Math.sin(now*1.52)*.014,dt,5)
    ex=smooth(ex,clamp(x-hx+sx,.205),dt,30)
    ey=smooth(ey,clamp(y-hy+sy,.136),dt,26)
    jaw=near ? smooth(jaw,voice,dt,voice>jaw?39:16) : voice
    walk=smooth(walk,walking&&!down?1:0,dt,13)
    phase+=dt*10.5
    const swing=Math.sin(phase)*walk
    const rise=-.022*Math.abs(swing)
    pelvis.position.copy(home).addScaledVector(up,rise)
    if (motion) {
      motion.rise=rise
      motion.swing=swing
    }
    turn('Pelvis',0,-.075*swing,.027*swing)
    turn('Spine',.035*walk,.095*swing)
    turn('Chest',.014*Math.sin(now*2.34),.058*swing)
    if (ostrich) {
      turn('Neck',.02*walk-.016*Math.sin(phase*2)*walk,hx*.13)
      turn('Nape',hy*.25,hx*.21)
    } else if (neckPitch || neckYaw) {
      turn('Neck',hy*neckPitch,hx*neckYaw)
    }
    turn('Head',hy*headPitch-.03*walk+.032*jaw,hx*headYaw-.07*swing,.012*Math.sin(now*1.83))
    turn('Jaw',jaw*jawAngle)
    for (const side of ['L','R']) {
      const sign=side==='L'?1:-1
      turn('Eye'+side,ey,ex-.013*sign)
      if (ostrich) {
        // The eyelids pivot around mirrored axes along the sides of the beak.
        const {node,rest,inverse}=bones['Lid'+side]
        const a=lid*lidAngle*.5
        q.set(.67*Math.sin(a),0,-sign*.74236*Math.sin(a),Math.cos(a)).normalize()
        node.quaternion.copy(inverse).multiply(q).multiply(rest)
      } else {
        turn('Lid'+side,lid*lidAngle)
        turn('Ear'+side,0,sign*.045*Math.sin(now*2.3+sign))
      }
      turn('Arm'+side,sign*swing*armSwing,-sign*.05,sign*(.055*walk+.78*down))
      turn('Forearm'+side,-.19*walk+sign*.074*swing-.26*down)
      turn('Hand'+side,-.07*walk)
      const bend=Math.max(0,sign*Math.cos(phase))*.56*walk
      turn('Thigh'+side,-sign*swing*.41-bend*.44-sign*.27*down)
      turn('Shin'+side,bend+.15*down)
      turn('Foot'+side,sign*swing*.32-bend*.38)
      turn('Toe'+side,-.19*bend)
    }
    for(let i=0;i<tailBones;i++)
      turn('Tail'+i,.038*Math.sin(now*2.1-i*.42)+.018*walk,.092*Math.sin(now*1.73-i*.37)+.026*swing)
    return jaw
  }
}

