// Stand in only for the XR runtime. Use the game's real WebGL2 renderer,
// browser media tracks, two separate clients, WebRTC and isolated relays.
export function headset(){
  Object.defineProperty(navigator,'userAgent',{value:navigator.userAgent+' OculusBrowser Quest 3'})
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
        space:new EventTarget(),requestReferenceSpace:async function(){return this.space},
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
        getPose:space=>({transform:space,linearVelocity:space.speed,angularVelocity:space.spin}),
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
