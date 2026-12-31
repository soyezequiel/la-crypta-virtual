import {monitorSamples} from './sample-monitor.mjs'
import {preview} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'

const server=await preview({build:{outDir:process.env.CRYPTA_TEST_DIST||'dist'},
  preview:{host:'127.0.0.1',port:Number(process.env.CRYPTA_CUP_PORT||5192),strictPort:true}})
const browser=await launchTestBrowser()
mkdirSync('work/cup-qa',{recursive:true})
try{
 for(const mobile of [false,true]){
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1120,height:720},hasTouch:mobile,isMobile:mobile})
  // Exercise the lightweight liquid on touch even when the test GPU
  // would automatically select Balanced and enable physical waves.
  if(mobile)await p.addInitScript(()=>localStorage.setItem('crypta.graphics.mobile','performance'))
  p.setDefaultTimeout(6500)
  const errors=[]
  await p.routeWebSocket('wss://**/*',()=>{})
  await p.route('**/*',route=>{
    const u=new URL(route.request().url())
    return u.origin===new URL(server.resolvedUrls.local[0]).origin&&u.pathname!=='/wall/info'?
      route.continue():route.fulfill({json:{}})
  })
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)})
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(-650))}})
  await p.addInitScript(()=>{
    window.positions=[]
    const panner=AudioContext.prototype.createPanner
    AudioContext.prototype.createPanner=function(){
      const node=panner.call(this)
      positions.push(node)
      return node
    }
  })
  await monitorSamples(p,'effects')
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForSelector('#enter',{timeout:60000})
  const go=async id=>p.evaluate(async i=>{crypta.go(i);await new Promise(requestAnimationFrame)},id)
  const snap=async name=>p.screenshot({path:'work/cup-qa/'+name+(mobile?'-mobile':'')+'.jpg',quality:92})
  const state=name=>p.waitForFunction(s=>crypta.cafe.state===s,name)
  const act=async (action,key)=>mobile?p.tap('[data-action='+action+']'):p.keyboard.press(key)
  await p.evaluate(()=>{
    const {renderer}=crypta
    const render=renderer.render
    renderer.render=function(s,c){
      if(!window.cup&&c===crypta.camera&&s.isScene){
        window.cup=s.getObjectByName('Taza de espresso').parent
        window.liquid=cup.children.find(m=>m.material.uniforms.wave)
        window.steam=s.children.find(m=>m.material?.uniforms?.drift)
      }
      return render.call(this,s,c)
    }
  })
  await go(84)
  const physical=await p.evaluate(()=>crypta.cafe.physics)
  console.log(mobile?'Touch':'Keyboard','physical liquids:',physical)
  if(mobile)assert.equal(physical,false)
  if(mobile)await p.tap('#enter')
  else await p.click('#enter')
  await p.waitForFunction(()=>crypta.state.active)
  await act('grab','e')
  await state('held')
  assert.equal(await p.evaluate(()=>crypta.cafe.sips),0)
  if(mobile)await go(73)
  else{
    // Replay the connected 4 cm spans from the machine to the dispenser,
    // including every stair. Do not emit 20 footsteps in one audio buffer.
    const length=await p.evaluate(()=>{
      const {walker:w,cafe,camera}=crypta
      const id=(x,y,z)=>375000*z+y*300+x
      const pt=k=>[k%300,Math.floor(k/300)%1250,Math.floor(k/375000)]
      const p=camera.position
      const start=id(Math.round((p.x+1)*25),Math.round((p.y+11)*25),w.level)
      const links=new Map([[start,null]])
      let end
      for(const key of links.keys()){
        const [x,y,z]=pt(key)
        if(z===162&&Math.hypot(x/25-8.71,y/25-17.701)<.08){end=key;break}
        for(const [i,j] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){
          const next=w.height(i/25-1,j/25-11,z)
          if(next!==null&&!links.has(id(i,j,next)))links.set(id(i,j,next),key)
        }
      }
      if(end===undefined)throw Error('No route to upper floor')
      const route=[]
      for(let k=end;k!==null;k=links.get(k))route.push(pt(k))
      route.reverse()
      const steps=w.onFootfall
      w.onFootfall=null
      w.keys.add('KeyW')
      p.x=route[0][0]/25-1;p.y=route[0][1]/25-11
      for(let j=1;j<route.length;j++){
        const [x,y,z]=route[j],dx=x-route[j-1][0],dy=y-route[j-1][1]
        w.yaw=Math.atan2(dx,dy);w.velocity.set(dx*1.78,dy*1.78)
        w.tick(.04/1.78)
        cafe.update(.04/1.78,true,false)
        if(w.level!==z||cafe.state!=='held'||cup.position.distanceTo(p)>.55)throw Error('Cup lost on stairs')
      }
      w.stop();w.onFootfall=steps
      w.yaw=Math.atan2(6.75-p.x,6.312-p.y);w.pitch=-.59;w.aim()
      return (route.length-1)*.04
    })
    console.log('Walked from coffee machine to dispenser',length,'m')
  }
  await p.waitForSelector('[data-action=fill]')
  await act('fill','e')
  await state('fill')
  await p.waitForTimeout(1550)
  await snap('fill')
  await state('rest')
  assert.deepEqual(await p.evaluate(()=>[crypta.cafe.sips,crypta.cafe.steaming,liquid.material.uniforms.cold.value]),[3,false,true])
  assert(await p.evaluate(()=>samplesPlayed.includes('cupMetal')&&samplesPlayed.includes('water')&&positions.some(p=>Math.abs(p.positionZ.value-6.701)<.0001)))
  await act('grab','e')
  await state('held')
  await snap('water')
  assert(await p.evaluate(()=>{
    const hud=document.querySelector('#interaction').getBoundingClientRect()
    const toast=document.querySelector('#reward').getBoundingClientRect()
    return hud.left>=0&&hud.right<=innerWidth&&(toast.bottom<=hud.top||toast.top>=hud.bottom)
  }),'Water notice must leave the controls clear')
  if(physical){
    const check=await p.evaluate(async()=>{
      const {viewer,cafe,walker}=crypta
      const result=[]
      for(const quality of ['performance','balanced','high']){
        await viewer.setQuality(quality)
        walker.onInput()
        await new Promise(requestAnimationFrame)
        result.push([cafe.physics,liquid.geometry.type,cafe.sips,liquid.visible])
      }
      return result
    })
    assert.deepEqual(check,[[false,'RingGeometry',3,true],[true,'BufferGeometry',3,true],[true,'BufferGeometry',3,true]])
  }
  await act('put','g')
  await state('rest')
  assert.equal(await p.evaluate(()=>crypta.cafe.sips),3)
  await act('grab','e')
  await state('held')
  if(!mobile){
    const motion=await p.evaluate(async()=>{
      const {walker}=crypta,measure=async ms=>{
        let maximum=0,start=performance.now()
        do{
          await new Promise(requestAnimationFrame)
          maximum=Math.max(maximum,liquid.material.uniforms.wave.value.length())
        }while(performance.now()-start<ms)
        return maximum
      }
      walker.bodycam=false
      walker.jump()
      const jump=await measure(950)
      walker.look(320,0)
      const turn=await measure(700)
      walker.keys.add('KeyS');walker.onInput()
      const walk=await measure(430)
      walker.keys.clear()
      await measure(2300)
      return [jump,turn,walk,liquid.material.uniforms.wave.value.length()]
    })
    console.log('Displacement in metres, jump / turn / walk / rest',motion)
    assert(motion.slice(0,3).every(n=>n>.0006&&n<=.008501))
    assert.equal(motion[3],0)
    for(const [id,clip,kind] of [[62,'cupGlass','glass'],[84,'cupWood','wood']]){
      await go(id)
      // Follow the table's saved pose and aim at clear glass beside the press.
      if(id===62)await p.evaluate(()=>{
        const {walker:w,camera:c,plan}=crypta
        const [x,y,yaw,z]=plan.items.get('rattanTable').pose
        const d=c.position.clone().set(x+.07*Math.cos(yaw)+.40*Math.sin(yaw),
          y+.07*Math.sin(yaw)-.40*Math.cos(yaw),z+.405).sub(c.position)
        w.yaw=Math.atan2(d.x,d.y);w.pitch=Math.atan2(d.z,Math.hypot(d.x,d.y));w.aim()
      })
      await p.evaluate(()=>{samplesPlayed.length=0;positions.length=0})
      await act('put','g')
      await p.waitForTimeout(590)
      await snap(kind)
      const data=await p.evaluate(()=>({
        state:crypta.cafe.state,pos:cup.position.toArray(),
        audio:positions.map(n=>[n.positionX.value,n.positionY.value,n.positionZ.value]),
        samplesPlayed
      }))
      console.log(kind,data)
      assert.equal(data.state,'rest')
      assert(data.audio.some(coords=>coords.every((x,i)=>Math.abs(x-data.pos[i])<.00001)))
      assert(data.samplesPlayed.includes(clip))
      if(id===84)await go(66)
      await p.evaluate(()=>{
        const {walker:w,camera:c}=crypta
        const d=cup.position.clone().sub(c.position)
        w.yaw=Math.atan2(d.x,d.y);w.pitch=Math.atan2(d.z+.04,Math.hypot(d.x,d.y));w.aim()
      })
      await act('grab','e');await state('held')
    }
  }
  for(const remaining of [2,1,0]){
    await act('sip','f')
    if(remaining===0&&physical){
      await p.waitForTimeout(570)
      await snap('last-sip')
    }
    await p.waitForFunction(n=>crypta.cafe.sips===n,remaining)
  }
  await go(73)
  await p.waitForSelector('[data-action=fill]')
  await act('fill','e')
  await state('rest')
  assert.equal(await p.evaluate(()=>crypta.cafe.sips),3)
  if(physical){
    await act('grab','e')
    await state('held')
    for(const remaining of [2,1,0]){
      await act('sip','f')
      await p.waitForFunction(n=>crypta.cafe.sips===n,remaining)
    }
    await act('put','g')
    await state('rest')
    await go(84)
    // Exercise the local serving callback without contacting a payment service.
    await p.evaluate(()=>crypta.cafe.paid(21))
    await state('brew')
    await p.waitForFunction(()=>cup.parent.children.filter(m=>m.name==='Chorro'&&m.visible).length===2)
    await p.waitForTimeout(1150)
    await snap('espresso-jets')
    await state('rest')
    await act('grab','e')
    await state('held')
    await snap('espresso')
    assert.deepEqual(await p.evaluate(()=>[crypta.cafe.physics,crypta.cafe.sips,crypta.cafe.steaming,liquid.material.uniforms.cold.value]),[true,3,true,false])
  }
  if(!physical)await act('grab','e')
  await state('held')
  await p.evaluate(()=>crypta.walker.place(['Prueba',null,[7.85,14.28,4.96],[7.82,14.98,3.4]]))
  await p.waitForFunction(()=>cup.position.y>14&&cup.position.y<15&&crypta.cafe.body.velocity.length()<.03)
  if(mobile)await p.tap('#bottles [data-action=throw]')
  else await p.mouse.click(460,360)
  await state('loose')
  await state('rest')
  assert(await p.evaluate(()=>cup.position.z<3.55&&cup.position.z>3.35))
  await snap('lanzada')
  await p.evaluate(()=>{
    const {walker:w,camera}=crypta,d=crypta.cafe.body.group.position.clone().sub(camera.position)
    w.yaw=Math.atan2(d.x,d.y);w.pitch=Math.atan2(d.z,Math.hypot(d.x,d.y));w.aim()
  })
  await act('grab','e')
  await state('held')
  // Replay the final hand pose 3 cm above the same kitchen worktop used
  // by the jar test. Both cups must settle via the ordinary XR release path.
  if(!mobile){
    await p.evaluate(()=>{
      const {walker:w,cafe,bottles}=crypta
      w.place(['Mesa',null,[8.76,16.4,4.96],[8.63,15.81,4.402]])
      const b=cafe.body
      b.group.position.set(8.63,15.81,4.432+b.h/2)
      b.group.quaternion.identity()
      b.begin()
      bottles.release('release',0,{velocity:b.velocity.clone(),spin:b.spin.clone()})
      if(b.mode!=='held')throw Error('Main cup did not enter soft placement')
    })
    await state('rest')
    assert(await p.evaluate(()=>{
      const b=crypta.cafe.body
      return b.mode==='rest'&&Math.abs(b.group.position.z-b.h/2-4.402)<.005
    }))
    const original=await p.evaluate(()=>{
      const {bottles}=crypta
      const b=bottles.items.find(x=>x.mug),volume=b.liquid.volume
      // The edge cannot support the whole base. It must fall there.
      b.group.position.set(8.44,15.81,4.432+b.h/2)
      b.group.quaternion.identity()
      if(!bottles.take(b))throw Error('Cup not available')
      bottles.release('release',0,{velocity:b.velocity.clone(),spin:b.spin.clone()})
      if(b.mode!=='free')throw Error('Cup snapped to unsupported ledge')
      bottles.reset(b)
      b.group.position.set(8.63,15.60,4.432+b.h/2)
      b.group.quaternion.identity()
      b.liquid.volume=volume*.4
      if(!bottles.take(b))throw Error('Cup not available')
      bottles.release('release',0,{velocity:b.velocity.clone(),spin:b.spin.clone()})
      if(b.mode!=='held')throw Error('Mug did not enter soft placement')
      return volume
    })
    await p.waitForFunction(()=>crypta.bottles.items.find(b=>b.mug).mode==='rest')
    const reset=await p.evaluate(()=>{
      const {bottles,cafe,resetLocal}=crypta
      const b=bottles.items.find(x=>x.mug)
      const settled=Math.abs(b.group.position.z-b.h/2-4.402)<.005
      const ok=resetLocal()
      return [settled,ok,b.liquid.volume,b.mode,b.group.position.equals(b.home),cafe.state,cafe.sips]
    })
    assert.deepEqual(reset,[true,true,original,'home',true,'empty',0])
    console.log('Gentle XR coffee placement and local reset OK')
  }
  assert.deepEqual(errors,[])
  console.log(mobile?'Touch':'Keyboard','water and refill OK')
  await p.close()
 }
}finally{await browser.close();await server.close()}
