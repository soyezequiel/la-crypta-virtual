// Only the Director build imports this module. Capture the game after the ink
// pass, never the user's desktop, browser chrome, camera or passthrough.
const fps=12
export function eyeReader(gl,ctx,width,height){
  const target=gl.createFramebuffer(),color=gl.createRenderbuffer()
  const buffer=gl.createBuffer(),image=ctx.createImageData(width,height)
  const pixels=new Uint8Array(image.data.buffer)
  let fence
  function dispose(){
    if(fence)gl.deleteSync(fence)
    gl.deleteBuffer(buffer)
    gl.deleteRenderbuffer(color)
    gl.deleteFramebuffer(target)
  }
  const draw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
  const renderbuffer=gl.getParameter(gl.RENDERBUFFER_BINDING)
  const pack=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)
  try{
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,target)
    gl.bindRenderbuffer(gl.RENDERBUFFER,color)
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,width,height)
    gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,color)
    if(!target||!buffer||gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
      throw Error('Captura VR no disponible')
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buffer)
    gl.bufferData(gl.PIXEL_PACK_BUFFER,pixels.byteLength,gl.STREAM_READ)
  }catch(e){dispose();throw e}
  finally{
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack)
    gl.bindRenderbuffer(gl.RENDERBUFFER,renderbuffer)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw)
  }
  return {dispose,read(x,y,w,h,due){
    // Read a downscaled single eye asynchronously. Never wait on the GPU
    // or sample the opaque headset framebuffer outside the XR frame.
    const available=!!fence
    if(fence){
      const status=gl.clientWaitSync(fence,0,0)
      if(status===gl.TIMEOUT_EXPIRED)return false
      gl.deleteSync(fence)
      fence=null
      if(status===gl.WAIT_FAILED)throw Error('Falló la captura VR')
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buffer)
      try{gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,pixels)}
      finally{gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack)}
      ctx.putImageData(image,0,0)
    }
    if(!due)return available?1:0
    const eye=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
    const scissor=gl.isEnabled(gl.SCISSOR_TEST)
    try{
      if(scissor)gl.disable(gl.SCISSOR_TEST)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,target)
      gl.blitFramebuffer(x,y,x+w,y+h,0,height,width,0,gl.COLOR_BUFFER_BIT,gl.LINEAR)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,target)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buffer)
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,0)
      fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      if(!fence)throw Error('Falló la captura VR')
    }finally{
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack)
      gl.bindFramebuffer(gl.FRAMEBUFFER,eye)
      if(scissor)gl.enable(gl.SCISSOR_TEST)
    }
    return available?3:2
  }}
}

export function gameVideo(limit=800,rate=fps){
  const canvas=document.createElement('canvas')
  const ctx=canvas.getContext('2d',{alpha:false})
  let reader,stream,next=0
  return {canvas,
    start(mic,gl,x,y,w,h,xr){
      const scale=Math.min(1,limit/Math.max(w,h))
      canvas.width=Math.max(2,2*Math.round(w*scale/2))
      canvas.height=Math.max(2,2*Math.round(h*scale/2))
      if(xr)reader=eyeReader(gl,ctx,canvas.width,canvas.height)
      if(!mic)return
      stream=canvas.captureStream(rate)
      return new MediaStream([...stream.getVideoTracks(),...mic.getAudioTracks()])
    },
    frame(gl,x,y,w,h,redraw=true,minInterval=0){
      const now=performance.now()
      if(reader){
        const flags=reader.read(x,y,w,h,now>=next)
        // Throttle only new background reads. Collect an outstanding
        // frame as soon as its fence signals so timestamps stay accurate.
        if(flags&2)next=now+Math.max(minInterval,1000/rate)
        return !!(flags&1)
      }else{
        if(now<next)return
        if(redraw)ctx.drawImage(gl.canvas,0,0,canvas.width,canvas.height)
      }
      next=now+1000/rate
      return true
    },
    dispose(){
      stream?.getTracks().forEach(t=>t.stop())
      reader?.dispose()
    }
  }
}
