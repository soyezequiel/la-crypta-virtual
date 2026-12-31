import assert from 'node:assert/strict'
import {launchTestBrowser} from './test-browser.mjs'
import {startLab} from './mp-lab.mjs'

// Stand in only for the XR runtime. Use the game's real WebGL2 renderer,
// browser media tracks, two separate clients, WebRTC and isolated relays.
function headset(){
  WebGL2RenderingContext.prototype.makeXRCompatible=async()=>{}
  // Model the compositor swapchain. A new texture on the next frame must
  // replace the old attachment, even if both eyes share the same texture.
  window.XRWebGLBinding=class {
    constructor(session,gl){
      this.session=session
      this.gl=gl
    }
    createProjectionLayer({colorFormat,textureType}){
      const {gl,session}=this
      if(textureType!=='texture'||colorFormat!==gl.RGBA8)throw Error('projection format')
      const mirror=gl.createFramebuffer()
      const textures=[0,1].map(()=>{
        const texture=gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D,texture)
        gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,2000,1100)
        return texture
      })
      gl.bindTexture(gl.TEXTURE_2D,null)
      this.textures=textures
      session.mirror=()=>{
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,mirror)
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,textures[session.ticks%2],0)
        gl.blitFramebuffer(0,0,2000,1100,0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.COLOR_BUFFER_BIT,gl.LINEAR)
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null)
      }
      session.addEventListener('end',()=>{
        for(const texture of textures)gl.deleteTexture(texture)
        gl.deleteFramebuffer(mirror)
      })
      return {fixedFoveation:0}
    }
    getViewSubImage(layer,view){
      const left=view.eye==='left'
      return {colorTexture:this.textures[this.session.ticks%2],
        viewport:{x:left?0:999,y:0,width:left?999:1001,height:1100}}
    }
  }
  window.XRWebGLLayer=class {
    constructor(session,gl){
      this.framebufferWidth=gl.drawingBufferWidth
      this.framebufferHeight=gl.drawingBufferHeight
      this.framebuffer=gl.createFramebuffer()
      this.color=gl.createRenderbuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.framebuffer)
      gl.bindRenderbuffer(gl.RENDERBUFFER,this.color)
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,this.framebufferWidth,this.framebufferHeight)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,this.color)
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      session.addEventListener('end',()=>{
        gl.deleteRenderbuffer(this.color)
        gl.deleteFramebuffer(this.framebuffer)
      })
      session.mirror=()=>{
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.framebuffer)
        gl.blitFramebuffer(0,0,this.framebufferWidth,this.framebufferHeight,0,0,this.framebufferWidth,this.framebufferHeight,
          gl.COLOR_BUFFER_BIT,gl.NEAREST)
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null)
      }
    }
    getViewport(view){
      const width=this.framebufferWidth/2
      return {x:view.eye==='left'?0:width,y:0,width,height:this.framebufferHeight}
    }
  }
  function transform(x,y,z,pitch=0){
    const matrix=new DOMMatrix().translate(x,y,z).rotate(pitch,0,0).toFloat32Array()
    const angle=pitch*Math.PI/360
    return {position:{x,y,z},orientation:{x:Math.sin(angle),y:0,z:0,w:Math.cos(angle)},matrix}
  }
  function controller(side,x){
    return {handedness:side,gripSpace:transform(x,1.29,-.31),targetRaySpace:transform(x,1.29,-.31,-18),
      gamepad:{axes:[0,0,0,0],buttons:Array.from({length:6},()=>({pressed:false}))}}
  }
  Object.defineProperty(navigator,'xr',{value:{
    isSessionSupported:async mode=>mode==='immersive-vr',
    async requestSession(mode,options){
      if(window.deny)throw new DOMException('Denied','NotAllowedError')
      if(mode!=='immersive-vr'||!options.requiredFeatures.includes('local-floor'))throw Error('session')
      window.left=controller('left',-.24)
      window.right=controller('right',.24)
      window.xr=Object.assign(new EventTarget(),{
        inputSources:[left,right],visibilityState:'visible',ticks:0,x:0,y:1.56,pitch:0,
        requestReferenceSpace:async()=>new EventTarget(),
        updateRenderState({depthNear:n,depthFar:f,layers}){
          this.projection=!!layers
          this.clip=[-(f+n)/(f-n),-2*f*n/(f-n)]
        },
        getViewerPose(){
          const [a,b]=this.clip
          return {transform:transform(this.x,this.y,0,this.pitch),views:[-1,1].map(sign=>({
            eye:sign<0?'left':'right',transform:transform(this.x+.032*sign,this.y,0,this.pitch),
            projectionMatrix:[1,0,0,0,0,1,0,0,.05*sign,0,a,-1,0,0,b,0]
          }))}
        },
        getPose:space=>({transform:space}),
        getJointPose:space=>({transform:space,radius:.012}),
        requestAnimationFrame(callback){
          return requestAnimationFrame(now=>{this.ticks++;callback(now,this);if(!this.ended)this.mirror()})
        },
        cancelAnimationFrame:id=>cancelAnimationFrame(id),
        select(source,type='selectstart'){this.dispatchEvent(Object.assign(new Event(type),{inputSource:source}))},
        async end(){this.ended=true;this.dispatchEvent(new Event('end'))}
      })
      window.transform=transform
      return xr
    }
  }})
}
const lab=await startLab(0,process.argv[2])
const browser=await launchTestBrowser(['--allow-loopback-in-peer-connection','--disable-features=WebRtcHideLocalIpsWithMdns',
  '--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
const errors=[]
async function client(vr){
  const page=await browser.newPage({viewport:{width:960,height:480},isMobile:vr,hasTouch:vr})
  page.setDefaultTimeout(45000)
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  page.on('console',m=>{
    if(/Shader Error|GL_INVALID|WebGLProgram|^WebXR /.test(m.text())){
      errors.push(m.text())
      console.log(m.text())
    }
  })
  await page.addInitScript(()=>{
    for(const platform of ['desktop','mobile'])localStorage.setItem('crypta.graphics.'+platform,'performance')
    if('xr' in navigator)Object.defineProperty(navigator,'xr',{value:null,configurable:true})
  })
  if(vr)await page.addInitScript(headset)
  await page.goto(lab.url+'?multijugador=visor')
  await page.waitForSelector('#join',{timeout:100000})
  await page.click('#join')
  await page.click('#simulate')
  await page.waitForFunction(()=>crypta.state.active&&crypta.multiplayer.loaded)
  await page.evaluate(vr=>{
    window.world=crypta.multiplayer
    const x=vr?4.65:6.75
    crypta.walker.place(['Ensayo',0,[x,25.3,2.92],[vr?6.75:4.65,25.3,2.82]])
    world.flushPose()
    world.game.wake()
  },vr)
  return page
}
try{
  const a=await client(true)
  const b=await client(false)
  await b.waitForFunction(()=>[...world.mesh.peers.values()].some(p=>p.channel?.readyState==='open'))
  assert.equal(await b.locator('#enter-vr').count(),0)
  const id=await a.evaluate(()=>world.identity.session)
  await a.evaluate(()=>{window.deny=true})
  await a.click('#enter-vr')
  await a.waitForSelector('#enter-vr:enabled')
  assert.match(await a.textContent('#enter-vr'),/reintentar/)
  await a.evaluate(()=>{window.deny=false})
  await a.click('#enter-vr')
  await a.waitForFunction(()=>window.xr?.ticks>=4&&crypta.walker.xrPose?.right)
  assert(await a.evaluate(()=>xr.projection))
  await a.waitForFunction(()=>world.game.scene.getObjectByName('Manos de visitante')?.count===1)
  await b.waitForFunction(id=>world.avatars.get(id)?.root.gesture?.right,id)
  console.log('Dos ojos, mandos y visitante conectados')
  await a.addStyleTag({content:'body>:not(#world):not(#enter-vr){visibility:hidden}'})
  await a.screenshot({path:'work/vr-eyes.png'})
  const pixels=await a.evaluate(()=>{
    const gl=crypta.renderer.getContext()
    return new Promise(resolve=>requestAnimationFrame(()=>{
      const values=[0,1].map(i=>{
        const data=new Uint8Array(480*480*4)
        gl.readPixels(i*480,0,480,480,gl.RGBA,gl.UNSIGNED_BYTE,data)
        return data
      })
      resolve([values[0].some(v=>v>0&&v<255),values[1].some(v=>v>0&&v<255),values[0].some((v,i)=>v!==values[1][i])])
    }))
  })
  assert.deepEqual(pixels,[true,true,true])
  await a.evaluate(()=>{xr.pitch=18})
  await b.waitForFunction(id=>{
    const pose=world.avatars.get(id)?.root.gesture
    return pose?.pitch>.3&&Math.abs(pose.roll)<.001
  },id)
  const original=await a.evaluate(()=>{
    right.gripSpace=transform(.33,1.92,-.22)
    left.gripSpace=transform(-.3,1.87,-.31)
    xr.pitch=-25
    xr.x=.1
    return crypta.camera.position.y
  })
  await a.waitForFunction(y=>crypta.camera.position.y<y-.08,original)
  await b.waitForFunction(id=>{
    const pose=world.avatars.get(id)?.root.gesture
    return pose?.right?.[1]>1.86&&pose.left[1]>1.8&&pose.pitch<-.4
  },id)
  await b.screenshot({path:'work/vr-visitor.png'})
  await a.evaluate(()=>{xr.y=1.06;left.gamepad.axes[3]=-1})
  await a.waitForFunction(()=>crypta.walker.xrCrouch>.7&&crypta.camera.position.x>4.85)
  await a.evaluate(()=>{xr.y=1.56;left.gamepad.axes[3]=0;right.gamepad.axes[2]=1;left.gamepad.buttons[5].pressed=true})
  await a.waitForFunction(()=>world.voice.track?.enabled&&Math.abs(crypta.walker.yaw-Math.PI*2/3)<.001)
  await a.evaluate(()=>{right.gamepad.buttons[5].pressed=true})
  await a.waitForFunction(()=>{window.lastTick??=xr.ticks;return xr.ticks>lastTick+3})
  await a.screenshot({path:'work/vr-menu.png'})
  assert(await a.evaluate(()=>Math.abs(crypta.walker.yaw-Math.PI*2/3)<.001))
  // Aim the controller at Lugares, then select the first stop (pool).
  const choose=async(x,y)=>{
    await a.evaluate(([x,y])=>{
      const angle=-.13,dy=(.375-y/1024)
      right.targetRaySpace=transform(x/1024-.5,1.56+dy*Math.cos(angle),-dy*Math.sin(angle),angle*180/Math.PI)
      xr.select(right)
    },[x,y])
    await a.waitForFunction(t=>xr.ticks>t+2,await a.evaluate(()=>xr.ticks))
  }
  await choose(827,401)
  await a.screenshot({path:'work/vr-places.png'})
  await choose(195,215)
  assert(await a.evaluate(()=>{
    const eye=crypta.camera.position.clone().applyMatrix4(crypta.table.inverse)
    return document.getElementById('name').textContent==='Mesa de billar'&&
      eye.distanceTo({x:1.32,y:5.638,z:4.6725})<.5
  }))
  const paused=await a.evaluate(()=>{
    xr.visibilityState='visible-blurred'
    xr.dispatchEvent(new Event('visibilitychange'))
    left.gamepad.axes[3]=-1
    return {ticks:xr.ticks,frames:crypta.frames,gl:crypta.renderer.info.render.frame}
  })
  await a.waitForTimeout(350)
  assert.deepEqual(await a.evaluate(()=>({ticks:xr.ticks,frames:crypta.frames,gl:crypta.renderer.info.render.frame})),paused)
  assert(await a.evaluate(()=>!crypta.walker.walking&&!crypta.walker.xrPose))
  await a.evaluate(()=>{
    xr.visibilityState='visible'
    left.gamepad.axes[3]=0
    xr.dispatchEvent(new Event('visibilitychange'))
  })
  await a.waitForFunction(()=>crypta.walker.xrPose?.right)
  await a.evaluate(()=>xr.end())
  await a.waitForFunction(()=>!crypta.state.active&&!crypta.walker.xrPose)
  await b.waitForFunction(id=>!world.avatars.get(id).root.gesture,id)
  console.log('Movimiento, brazos remotos, giro, micrófono y salida OK')
  await a.evaluate(()=>{window.XRWebGLBinding=undefined})
  await a.click('#enter-vr')
  await a.waitForFunction(()=>xr.ticks>2)
  assert.equal(await a.evaluate(()=>xr.projection),false)
  await a.evaluate(()=>{
    right.hand=new Map([['wrist',transform(.26,1.45,-.25)]])
    right.targetRaySpace=transform(0,1.35,-.2,-24)
    xr.pitch=-23
  })
  await a.waitForFunction(()=>crypta.table.aim.shot)
  await b.waitForFunction(()=>crypta.table.match.preview)
  await a.evaluate(()=>{right.gamepad.axes[3]=-1})
  await b.waitForFunction(()=>crypta.table.match.preview?.power===7)
  await a.screenshot({path:'work/vr-pool.png'})
  await a.evaluate(()=>xr.select(right))
  await b.waitForFunction(()=>crypta.table.moving||[...world.actions.values()].some(action=>action.object==='pool'))
  const before=await a.evaluate(()=>{
    xr.visibilityState='hidden'
    xr.dispatchEvent(new Event('visibilitychange'))
    return {frames:crypta.frames,x:crypta.table.balls[0].x}
  })
  await a.waitForFunction(({frames,x})=>crypta.frames===frames&&crypta.table.balls[0].x!==x,before,{timeout:4000})
  await a.evaluate(()=>xr.end())
  assert.equal(await a.evaluate(()=>world.identity.session),id)
  assert.deepEqual(errors,[])
  console.log('Reingreso, pinza, guía y tiro compartido OK')
}finally{
  await browser.close()
  await lab.close()
}
