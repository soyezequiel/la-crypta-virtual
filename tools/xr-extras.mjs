import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'

// Keep all audio, Nostr data, permissions and shared actions inside this isolated page.
const host=await createServer({configFile:false,appType:'custom',mode:'multiplayer-test',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
await host.listen()
const browser=await launchTestBrowser(['--autoplay-policy=no-user-gesture-required'])
try{
  const url=host.resolvedUrls.local[0]
  const html=readFileSync('index.html','utf8').match(/<details id="microphone">[\s\S]*?<\/details>/)[0]
  const p=await browser.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.routeWebSocket('**/*',s=>s.close())
  await p.route('**/*',r=>{
    const path=r.request().url()
    if(path===url)return r.fulfill({contentType:'text/html',body:html})
    if(!path.startsWith(url))return r.abort()
    if(path.includes('/wall/info'))return r.fulfill({json:{}})
    if(path.includes('/src/zaps.js'))return r.fulfill({contentType:'text/javascript',body:
      'export function listen(){};export async function invoice(){window.bills++;return {pr:"test",expires:Date.now()/1000+5}}'})
    if(path.includes('/src/ideas/network.js'))return r.fulfill({contentType:'text/javascript',body:
      'export const relays=[];export const notebook=(signal,render)=>{window.receive=render;return window.publish}'})
    return r.continue()
  })
  await p.goto(url)
  await p.evaluate(async()=>{
    const T=window.T=await import('/node_modules/three/build/three.module.js')
    window.check=(value,message)=>{if(!value)throw Error(message)}
    window.pause=ms=>new Promise(done=>setTimeout(done,ms))
    window.pointAt=(panel,x,y,z=.25)=>{
      const origin=panel.localToWorld(new T.Vector3(x,y,z))
      const dir=new T.Vector3(0,0,-1).transformDirection(panel.matrixWorld)
      return {ray:new T.Ray(origin,dir),indexTip:origin}
    }
    window.camera=new T.PerspectiveCamera()
    window.scene=new T.Scene()
  })
  await p.evaluate(async()=>{
    const {poolCue}=await import('/src/xr/cue.js')
    const table={inverse:new T.Matrix4()}
    const cue=poolCue({table,camera},scene)
    for(const side of [1.86,5.11]){
      camera.position.set(side,5.5,3.95)
      const hand={position:new T.Vector3(4.3,4.99,4.01),ray:new T.Ray()}
      cue.update(hand)
      const tool=cue.grab(hand,{},false)
      check(tool,'Práctica sin anotarse')
      tool.release()
      table.match={blocked:true}
      check(!cue.grab(hand,{}),'Respeto de turnos')
      table.match=null
    }
    cue.dispose()
    const {trackedHand}=await import('/src/xr/tracking.js')
    for(const side of ['left','right']){
      const hand=trackedHand(scene,side)
      const frame={getPose:transform=>({transform})}
      const identity=new T.Matrix4()
      const source={targetRaySpace:{matrix:identity.elements}}
      const tick=now=>hand.update(frame,null,identity,source,now,null,[0,0,0,0])
      tick(0)
      const open=hand.thumbTip.distanceTo(hand.indexTip)
      hand.writing=true
      for(let i=1;i<=15;i++)tick(i*16)
      const grip=hand.thumbTip.distanceTo(hand.indexTip)
      check(grip>.031&&grip<.048&&grip<open,'Pinza de escritura para '+side)
      hand.writing=false
      for(let i=16;i<=30;i++)tick(i*16)
      check(Math.abs(open-hand.thumbTip.distanceTo(hand.indexTip))<.001,'Soltar la fibra')
      hand.dispose()
    }
    const {markers}=await import('/src/xr/markers.js')
    const attempts=[]
    const mural={latest:[],async publish(data){attempts.push(structuredClone(data));if(attempts.length===1)throw Error('offline')}}
    const place={origin:[.76,8.5,0,4],pose:[.76,8.5,0,4]}
    camera.position.set(1,8.7,4.97)
    const walker={height:(x,y)=>y<9.14?null:95}
    const kit=markers({mural,camera,walker,plan:{items:new Map([['obelisk',place]])}},scene)
    const tray=scene.getObjectByName('Bandeja de fibras'),ink=scene.children.find(m=>m!==tray)
    check(tray.children.filter(m=>m.name.startsWith('Fibra')).length===6,'Seis fibras')
    place.pose=[.86,8.5,0,4]
    kit.update()
    check(Math.abs(tray.position.x-.86)<.001,'La bandeja sigue a la mesa')
    const hand={position:new T.Vector3(),indexTip:new T.Vector3(),forward:new T.Vector3(-1,0,0),
      quaternion:new T.Quaternion(),ray:new T.Ray(),pulse(){}}
    for(const i of [1,3,5]){
      tray.getObjectByName('Fibra '+i).getWorldPosition(hand.position)
      const pen=kit.grab(hand,false)
      check(pen&&ink.visible&&hand.writing,'Agarrar una fibra activa el dibujo')
      check(ink.position.y>9.14,'La firma queda al alcance de la mano, fuera de la mesa')
      hand.position.copy(ink.position);hand.position.x=.397
      hand.indexTip.copy(hand.position)
      hand.thumbTip=hand.position
      pen.move()
      hand.position.y+=.05
      pen.move()
      pen.release()
      check(!hand.writing,'Recuperar la postura tras soltar')
    }
    await kit.use('undo')
    await kit.use('publish')
    check(attempts.length===0,'Confirmación previa')
    await kit.use('publish')
    check(attempts.length===1&&ink.visible,'El borrador sobrevive a la desconexión')
    mural.latest[attempts[0].slot]={}
    await kit.use('publish')
    await kit.use('publish')
    check(attempts.length===1,'La reserva de otro visitante requiere revisar la posición')
    await kit.use('publish')
    await kit.use('publish')
    check(attempts.length===2&&!ink.visible&&attempts[0].slot!==attempts[1].slot,'Publicación en otro espacio libre')
    check(attempts[1].lines.map(line=>line[0]).join()==='0,2','Dos colores y deshacer')
    kit.dispose()
    check(scene.children.length===0,'Limpieza del muro')
  })
  console.log('OK · taco local, turnos, fibras, trazos, desconexión y cambio de espacio')
  await p.evaluate(async()=>{
    const {microphone}=await import('/src/microphone.js')
    const ctx=new AudioContext(),osc=ctx.createOscillator(),out=ctx.createMediaStreamDestination()
    await ctx.resume()
    osc.connect(out)
    navigator.mediaDevices.getUserMedia=async()=>out.stream
    const mic=microphone({audio:{ctx}})
    await mic.toggleMirror()
    check(!mic.track&&!mic.setLive(true)&&mic.local?.level()===0,'El modo local no transmite')
    osc.start()
    for(let i=0;i<30&&mic.local.level()<=.05;i++)await pause(55)
    check(mic.local.level()>.05,'Voz en el espejo')
    const leave=mic.attach(()=>{})
    check(!mic.local&&!mic.mirror&&out.stream.getTracks()[0].readyState==='ended','Se apaga al entrar en grupo')
    leave()
    navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('','NotAllowedError')}
    await mic.toggleMirror()
    check(!mic.local&&!mic.mirror&&mic.error,'Permiso denegado')
    await ctx.close()
    const {panel}=await import('/src/xr/panel.js')
    let resets=0,global=0,enabled=false
    const multiplayer={admin:{canRestore:()=>enabled,act:async kind=>{if(kind==='objects')global++;return true}},xrAccess:{}}
    const metrics={report:()=>({appFPS:70,hz:72,ms:{cpu:{p95:6}},perEye:[900,900],world:[100,2000],reflections:[],scale:1})}
    const ui=panel({state:{microphone:mic},camera,walker:{yaw:0},multiplayer,bottles:{},xrMetrics:metrics,resetLocal(){resets++}})
    ui.toggle()
    const click=i=>{
      ui.update()
      ui.update(pointAt(ui.overlay.children[0],(195+i%3*316)/1024-.5,.375-(215+Math.floor(i/3)*93)/1024))
      return ui.select()
    }
    const exposure=document.createElement('input')
    exposure.id='exposure'
    exposure.type='range'
    exposure.min=-2;exposure.max=2;exposure.step=.1;exposure.value=0
    document.body.append(exposure)
    let inputs=0
    exposure.oninput=()=>inputs++
    click(6)
    click(5)
    check(inputs===1&&exposure.value==='0.1','Ajuste de exposición con el rayo')
    const frozen=ui.freeze()
    check(frozen.material.map.image!==ui.overlay.children[0].material.map.image,'Copia independiente del menú')
    frozen.material.map.dispose();frozen.material.dispose()
    click(1)
    exposure.remove()
    click(17)
    click(1)
    check(click(0)==='benchmark','Iniciar el recorrido desde rendimiento')
    click(2)
    click(2)
    click(16)
    check(!resets,'Confirmación local')
    click(0)
    check(resets===1,'Restablecer en solitario')
    click(16)
    multiplayer.xrAccess.pending=true
    click(0)
    check(resets===1,'Sin restablecer al entrar')
    multiplayer.xrAccess.pending=false
    multiplayer.identity={account:'visitante'}
    click(15)
    check(!global,'Sin permiso')
    enabled=true
    click(15)
    enabled=false
    click(0)
    check(!global,'Permiso revocado')
    click(2)
    enabled=true
    click(15)
    click(0)
    check(global===1&&resets===1,'Restablecer solo con permiso')
    ui.dispose()
  })
  console.log('OK · voz local privada, denegación, salida y confirmaciones de restauración')
  await p.evaluate(async()=>{
    const {openNotebook}=await import('/src/ideas/notebook-xr.js')
    camera.position.set(0,-.7,2)
    const table={origin:[0,0,0,1],pose:[0,0,0,1]}
    const drafts=new Map(),sent=[]
    window.publish=async(event,signer,account)=>{sent.push({event,signer,account});return 'sent'}
    const lab={ideaMode:'guest'}
    window.crypta={multiplayer:lab}
    const ideas=[{id:'one',author:'visitor',status:'Nueva',score:0,comments:[],votes:new Map(),data:{title:'Título',text:'Texto'}}]
    function open(){
      const ac=new AbortController()
      const book=openNotebook({table,scene,camera,drafts,signal:ac.signal,close(){ac.abort();book.dispose()}})
      receive(ideas,new Map(),'synced')
      const panel=scene.getObjectByName('Ideas · Cuaderno')
      const hand=Object.assign(pointAt(panel,-.3,0),{position:new T.Vector3(0,0,2),side:'left',quaternion:new T.Quaternion()})
      const grip=book.grab(hand)
      check(grip?.tablet&&!book.target(hand),'La mano que sostiene no escribe')
      grip.move()
      const first=panel.position.clone()
      hand.position.x+=.07
      grip.move()
      check(Math.abs(panel.position.x-first.x-.07)<1e-6,'La tablet sigue la mano')
      grip.release()
      const pinned=panel.position.clone()
      hand.position.y+=.2
      book.update()
      check(panel.position.equals(pinned),'La tablet queda flotando')
      return async(x,y)=>{
        const finger=pointAt(panel,(x/1200-.5)*.68,(.5-y/900)*.51)
        check(book.target(finger)&&book.select(finger),'Botón del cuaderno')
        await pause(160)
      }
    }
    const guest=open()
    await guest(690,710)
    await guest(965,840)
    check(!sent.length&&!drafts.size,'El invitado solo lee')
    await guest(1010,52)
    check(!scene.children.length,'Cerrar el cuaderno')
    Object.assign(lab,{ideaMode:'simulate',identity:{account:'account'},signer:{}})
    const click=open()
    await click(700,710)
    check(sent[0]?.event.kind===8752&&sent[0]?.account==='account','Voto con cuenta')
    await click(950,710)
    await click(110,330)
    receive(ideas,new Map(),'offline')
    await click(950,850)
    check(sent.length===1&&drafts.size===1,'Comentario sin conexión')
    await click(1010,52)
    const again=open()
    await again(950,710)
    await again(950,850)
    check(sent.length===2&&sent[1].event.kind===8751&&!drafts.size,'Reabrir, firmar y enviar el borrador')
    await again(950,850)
    await again(110,330)
    await again(447,231)
    await again(111,419)
    await again(950,850)
    check(sent[2]?.event.kind===8750&&!drafts.size,'Nueva idea')
    await again(1010,52)
    check(!document.querySelector('dialog')&&!scene.children.length,'Sin diálogo HTML')
  })
  console.log('OK · Ideas en VR, invitado, votación, borrador, reconexión, comentario y propuesta')
  await p.evaluate(async()=>{
    const {postnet}=await import('/src/postnet.js')
    window.bills=0
    let sounds=0
    const pay=postnet(scene,{clusters:[]},camera,()=>{},()=>{},()=>{},{contact(){sounds++}})
    const [screen]=pay.screens
    const tip=(x,y,z)=>screen.localToWorld(new T.Vector3(x,y,z))
    const hand={visible:true,position:tip(0,0,.12),indexTip:tip(0,-.035,.071)}
    pay.hover(hand)
    check(pay.pointing(hand),'Extender el índice del mando')
    hand.source={hand:{}}
    pay.hover(hand)
    check(!pay.pointing(hand),'Conservar el seguimiento de dedos')
    check(pay.key(tip(0,-.035,.011))===0&&pay.key(tip(0,-.035,-.004))===undefined&&
      pay.key(tip(0,.044,.011))===undefined&&pay.key(tip(.064,-.035,.011))===undefined,'Excluir dorso, título y margen')
    check(pay.press(hand)===undefined,'Esperar el contacto')
    hand.indexTip=tip(0,-.035,-.01)
    check(pay.press(hand)===0&&pay.press(hand)===undefined&&sounds===1,'Cruce rápido sin rebote')
    pay.select(0)
    check(pay.xrStep==='contacts','Abrir sin salir de VR')
    hand.indexTip=tip(0,-.035,.052)
    pay.press(hand)
    await pause(170)
    hand.indexTip=tip(0,-.042,.011)
    const row=pay.press(hand)
    check(row===2&&sounds===2,'Retirar y volver a pulsar')
    pay.select(row)
    check(pay.xrStep==='idle','Cancelar')
    for(const row of [0,1,0])pay.select(row)
    check(pay.xrStep==='confirm'&&pay.key(tip(0,.054,.003))===undefined&&pay.key(tip(0,.016,.003))===1&&!bills,'Sin QR hasta confirmar')
    pay.select(1)
    for(let i=0;i<50&&pay.xrStep==='wait';i++)await pause(50)
    check(bills===1&&pay.xrStep==='qr'&&!pay.active,'Factura simulada en la pantalla')
    pay.reset()
  })
  console.log('OK · postnet, índice, dorso, márgenes, cruce rápido, cancelar y factura simulada')
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  await host.close()
}
