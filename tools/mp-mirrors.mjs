import {launchTestBrowser} from './test-browser.mjs'
import assert from 'node:assert/strict'
import {generateSecretKey,getPublicKey,finalizeEvent} from 'nostr-tools/pure'
import {startLab} from './mp-lab.mjs'

// Ephemeral Nostr identities and two in-memory relays. No real account signs.
const owner=generateSecretKey(),guest=generateSecretKey()

const server=await startLab()
const browser=await launchTestBrowser(['--enable-unsafe-swiftshader',
  '--disable-background-timer-throttling','--disable-renderer-backgrounding'])
const errors=[]
async function join(secret) {
  const page=await browser.newPage({viewport:{width:1120,height:820}})
  page.setDefaultTimeout(40000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(/Shader Error|GL_INVALID|WebGLProgram/.test(m.text())){errors.push(m.text());console.log(m.text())}})
  await page.exposeFunction('signInLab',event=>finalizeEvent(event,secret))
  await page.addInitScript(()=>localStorage.setItem('crypta.graphics.desktop','balanced'))
  await page.goto(server.url+'?multijugador=espejos')
  await page.waitForSelector('#enter',{timeout:100000})
  await page.evaluate(([owner,key])=>{
    window.lab=crypta.multiplayer
    lab.owner=owner
    window.nostr={getPublicKey:()=>key,signEvent:window.signInLab}
    window.avatarFor=account=>{
      const peer=[...lab.mesh.peers.values()].find(p=>p.account===account)
      return lab.avatars.get(peer?.id)
    }
  },[getPublicKey(owner),getPublicKey(secret)])
  await page.click('#join')
  await page.waitForFunction(()=>lab.loaded && lab.game.state.active)
  return page
}

async function place(p,x,y,z,dx=1) {
  await p.evaluate(([x,y,z,dx])=>{
    crypta.walker.place(['Espejo',null,[x,y,z],[x+dx,y,z]])
    crypta.viewer.resetView()
  },[x,y,z,dx])
}
try {
  const a=await join(owner)
  await a.evaluate(()=>{
    window.localMesh=()=>lab.game.scene.getObjectByName('Reflejo local')?.getObjectByName('Tigre')
  })
  // The oval in the depot is horizontal. Switching back to a vertical pane
  // must restore the virtual camera's up direction.
  await a.evaluate(()=>{
    crypta.walker.place(['Depósito',null,[5.403,7.107,1.56],[5.364,6.329,.573]])
    crypta.viewer.resetView()
  })
  await a.waitForFunction(()=>crypta.viewer.mirrors.active==='Espejo · Depósito'&&localMesh())
  await a.screenshot({path:'work/espejo-Deposito.png'})
  for (const [room,x,y,z,dx] of [
    ['Servicio',9.11,16.374,1.56],['Cortesía',9.04,7.35,4.96],
    ['Fondo',5.18,11.279,7.64,-1],['Frente',5.18,1.42,7.64]
  ]) {
    await place(a,x,y,z,dx)
    await a.waitForFunction(room=>crypta.viewer.mirrors.active==='Espejo · '+room && localMesh(),room)
    await a.waitForTimeout(400)
    console.log(room,await a.evaluate(()=>crypta.camera.position.toArray()))
    assert.equal(await a.evaluate(()=>lab.game.scene.getObjectByName('Reflejo local').visible),false)
    await a.screenshot({path:'work/espejo-'+room+'.png'})
  }
  for(const [id,name] of [['gorila','Gorila'],['pantera','Pantera'],['avestruz','Avestruz'],['oso','Oso']]) {
    assert(await a.evaluate(id=>lab.admin.act('avatar',lab.owner,id),id))
    await a.waitForFunction(name=>lab.game.scene.getObjectByName('Reflejo local')?.getObjectByName(name),name)
    await a.waitForTimeout(500)
    await a.screenshot({path:'work/espejo-'+id+'.png'})
  }
  assert(await a.evaluate(()=>lab.admin.act('avatar',lab.owner,'tigre')))
  await a.waitForFunction(()=>localMesh())
  await a.evaluate(()=>{
    const mesh=localMesh(),before=mesh.onBeforeRender
    window.reflected=0
    mesh.onBeforeRender=function(...args){
      if(args[2]===crypta.camera) throw Error('Avatar local en la cámara principal')
      reflected++
      before.apply(this,args)
    }
  })
  await a.waitForFunction(()=>reflected>0)
  await a.keyboard.down('x')
  await a.waitForFunction(()=>localMesh().skeleton.getBoneByName('Pelvis').position.y<.45)
  await a.keyboard.up('x')
  await a.waitForFunction(()=>localMesh().skeleton.getBoneByName('Pelvis').position.y>.7)
  await a.evaluate(async()=>{
    const context=new AudioContext()
    await context.resume()
    const dest=context.createMediaStreamDestination(),osc=context.createOscillator()
    osc.connect(dest)
    osc.start()
    navigator.mediaDevices.getUserMedia=async()=>dest.stream.clone()
    const mode=document.querySelector('#voice')
    window.jaw=localMesh().skeleton.getBoneByName('Jaw')
    window.rest=jaw.quaternion.clone()
    mode.value='open'
    await mode.onchange()
  })
  await a.waitForFunction(()=>jaw.quaternion.angleTo(rest)>.08)
  await a.evaluate(()=>{const mode=document.querySelector('#voice');mode.value='off';mode.onchange()})
  await a.waitForFunction(()=>jaw.quaternion.angleTo(rest)<.008)
  console.log('OK · micrófono local y silencio')
  const key=getPublicKey(guest),b=await join(guest)
  await place(b,4.28,2.18,7.64)
  await a.waitForFunction(key=>avatarFor(key)?.root.position.z>5,key)
  await a.waitForTimeout(500)
  console.log('reflected batch',await a.evaluate(k=>[avatarFor(k).root.position.toArray(),
    lab.game.scene.getObjectByName('Visitantes')?.count,crypta.viewer.mirrors.active],key))
  await a.screenshot({path:'work/espejo-compartido.png'})
  await a.waitForFunction(key=>avatarFor(key)?.basic && lab.game.scene.getObjectByName('Visitantes')?.count===1,key)
  await place(a,5.18,1.42,7.64,-1)
  await a.waitForFunction(()=>!crypta.viewer.mirrors.active)
  const draws=await a.evaluate(()=>reflected)
  await a.waitForTimeout(350)
  assert.equal(await a.evaluate(()=>reflected),draws)
  await a.evaluate(()=>lab.logout())
  assert.equal(await a.evaluate(()=>!!lab.game.scene.getObjectByName('Reflejo local')),false)
  assert.deepEqual(errors,[])
  console.log('OK · cinco espejos, cámara principal, reflejo compartido y salida')
} finally {
  await browser.close()
  await server.close()
}

