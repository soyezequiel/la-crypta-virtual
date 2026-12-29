import assert from 'node:assert/strict'
import {Box3,Group,Scene,Vector3} from 'three'
import {worldEntity,tourView} from '../src/world-entity.js'
import {furnitureDefaults} from '../src/furniture-defaults.js'
import {scene} from './interaction-scene.mjs'

// A rotated footprint with a nonzero authored yaw and both styles of bounds
// used by the renderer. Old saved layouts omit height and visibility.
{
  const bounds=new Box3(new Vector3(1,2,3),new Vector3(3,6,4))
  const record={m:new Group(),bounds,lo:[],hi:[],min:[],max:[],center:new Vector3()}
  const views=[['Prueba',null,[1,4,4.56],[2,4,3.5],18]]
  const original=views[0]
  let commits=0
  const piece=worldEntity(new Scene(),'fixture','Prueba',[record],{
    footprint:[2,4,Math.PI/2,3,4,2],components:[tourView(views,1),{commit(){commits++}}]
  })
  const old=[6,8,0]
  assert(piece.set(old))
  old[0]=10
  assert.deepEqual(piece.pose,[6,8,0,3,false])
  assert.deepEqual(record.center.toArray(),[6,8,3.5])
  assert.deepEqual(record.min,[4,7,3])
  assert.deepEqual(record.max,[8,9,4])
  assert.deepEqual(record.lo,record.min)
  assert.deepEqual(record.hi,record.max)
  assert.deepEqual(views[0][2],[6,9,4.56])
  assert(!piece.set([6,8,0,3,false]))
  assert(piece.blocks(6,8,3))
  assert(!piece.blocks(6,8,3,{x:6,y:8}))
  piece.display([2,4,0,0,true])
  assert(!record.m.parent.visible)
  assert(piece.blocks(6,8,3))
  assert.deepEqual(record.min,[4,7,3])
  piece.display(piece.pose)
  assert.equal(commits,1)
  piece.set([...piece.origin])
  assert.equal(piece.pose,piece.origin)
  assert.equal(views[0],original)
  assert.deepEqual(record.min,[1,2,3])
  assert.deepEqual(record.max,[3,6,4])
  console.log('Poses anteriores, límites, giro relativo y vista previa sin cambios persistentes OK')
}

await scene({dir:'work/multiplayer/site'},async page=>{
  const initial=await page.evaluate(()=>{
    const {plan,walker,bottles,layout,play,go,camera}=crypta
    const poses=()=>[...plan.items.values()].filter(p=>p.pose!==p.origin).map(p=>[p.id,p.pose])
    const before=poses()
    const seats=bottles.chairs.filter(b=>b.type==='dining'&&b.mode==='stored'&&b.concealed&&!b.group.visible)
    const pool=plan.items.get('pool'),[x,y]=pool.pose
    camera.updateMatrixWorld()
    const playable=play.target()?.precise
    const floor=()=>[walker.height(3.42,5.64,88),walker.height(x,y,95),walker.height(5.66,34.76,44),
      walker.height(5.31,29.04,44),walker.height(2.56,26.57,44)]
    const active=layout.active,levels=floor()
    layout.apply(false)
    const lawn=floor()
    layout.apply(true)
    plan.apply(new Map([['pool',pool.origin],['stage',plan.items.get('stage').origin]]),true)
    const stage=walker.height(5.66,34.76,44)
    plan.apply(new Map(),true)
    return {before,after:poses(),active,seats:seats.length,playable,levels,lawn,stage,reset:floor(),hidden:!go.available(53)}
  })
  assert.deepEqual(new Map(initial.before),furnitureDefaults)
  assert.deepEqual(initial.after,initial.before)
  assert(initial.active&&initial.playable&&initial.hidden)
  assert.equal(initial.seats,3)
  assert.deepEqual(initial.levels,[88,null,44,null,44])
  assert.deepEqual(initial.lawn,[88,null,44,44,44])
  assert.equal(initial.stage,50)
  assert.deepEqual(initial.reset,initial.levels)
  console.log('Distribución inicial, billar en el comedor, sillas ocultas, montaje y restauración OK')
  const seasonal=await page.evaluate(()=>{
    const {go,layout}=crypta
    return [58,62,81].map(id=>{
      layout.apply(false)
      return go(id)!==false&&layout.active
    })
  })
  assert(seasonal.every(Boolean),'Las vistas del jardín deben activar el montaje al recorrer a solas')
  await page.evaluate(()=>{crypta.layout.apply(false);crypta.go(47)})
  const checks=await page.evaluate(()=>{
    const {plan,camera,views,go,pc,pay,monument,play,layout}=crypta
    const cases=[
      ['pool',89,()=>play.target()?.pool&&play.target()?.precise],
      ['glass',57,()=>pc.nearby()],
      ['game',72,()=>play.target()?.label==='Patear en el metegol'],
      ['pos',82,()=>pay.target()==='pos'],
      ['obelisk',79,()=>monument.nearby()]
    ]
    const results=[]
    for(const [id,view,hit] of cases){
      const item=plan.items.get(id),original=views[view-1],initialPose=item.pose
      const visit=()=>{
        if(go(view)===false)return false
        camera.updateMatrixWorld(true)
        return hit()
      }
      const apply=pose=>plan.apply(new Map([[id,pose]]),layout.active)
      const before=visit()
      const moved=[5,23,Math.PI/2,1.35,false]
      item.display(moved)
      item.display(item.pose)
      const preview=item.pose===initialPose&&views[view-1]===original&&visit()
      apply(moved)
      const target=visit()
      const eye=camera.position.toArray()
      const near=Math.hypot(eye[0]-5,eye[1]-23)<2.5&&Math.abs(eye[2]-2.91)<.1
      const blocked=crypta.walker.height(5,23,44)===null
      apply([5,23,Math.PI/2,1.35,true])
      const hidden=!go.available(view)&&go(view)===false&&!hit()&&crypta.walker.height(5,23,44)===44
      apply(moved)
      const shown=visit()
      plan.apply(new Map(),layout.active)
      // The pool table starts in a saved position, so tourView recomputes
      // the original framing instead of reusing the authored array.
      const restored=(id==='pool'
        ?item.pose.every((v,i)=>v===initialPose[i])&&JSON.stringify(views[view-1])===JSON.stringify(original)
        :item.pose===item.origin&&views[view-1]===original)&&visit()
      results.push({id,before,preview,target,near,blocked,hidden,shown,restored})
    }
    return results
  })
  for(const {id,...checksForItem} of checks){
    for(const [key,value] of Object.entries(checksForItem))assert.equal(value,true,id+' '+key)
    console.log(id,'· cámara, interacción, giro, piso, ocultación, vista previa y restauración OK')
  }
  const button=page.locator('#rooms button').filter({hasText:'Obelisco de mesa'})
  await page.evaluate(()=>crypta.plan.apply(new Map([['obelisk',[5,23,0,1.35,false]]]),false))
  await page.click('#places')
  assert.equal(await button.locator('small').textContent(),'Jardín')
  await button.click()
  assert.equal(await page.textContent('#floor'),'Jardín')
  assert(await page.evaluate(()=>{crypta.camera.updateMatrixWorld(true);return crypta.monument.nearby()}))
  await page.evaluate(()=>crypta.plan.apply(new Map([['obelisk',[5,23,0,1.35,true]]]),false))
  await page.click('#places')
  assert(await button.isDisabled())
  await page.click('#places')
  await page.evaluate(()=>crypta.plan.apply(new Map(),false))
  await page.click('#places')
  assert.equal(await button.locator('small').textContent(),'Comedor')
  await button.click()
  await page.click('#enter')
  const audio=await page.evaluate(async()=>{
    const {plan,sound,layout,pc}=crypta
    const apply=(id,pose)=>plan.apply(new Map([[id,pose]]),layout.active)
    const panners=[],proto=AudioContext.prototype,create=proto.createPanner
    proto.createPanner=function(){
      const node=create.call(this)
      panners.push(node)
      return node
    }
    // Web Audio applies position and orientation on the next render quantum.
    async function xyz(p){
      const t=p.context.currentTime
      if(p.context.state!=='running')throw Error(p.context.state)
      for(let i=0;i<20&&p.context.currentTime===t;i++)await new Promise(requestAnimationFrame)
      return [p.positionX.value,p.positionY.value,p.positionZ.value]
    }
    try{
      sound.enable()
      sound.score.align('obelisk',0)
      const speaker=panners.at(-1),origin=await xyz(speaker)
      const item=plan.items.get('obelisk')
      const [x,y,,z]=item.origin
      const pose=[5,23,0,1.35,false]
      item.display(pose)
      item.display(item.pose)
      const preview=await xyz(speaker)
      apply('obelisk',pose)
      const moved=await xyz(speaker)
      const expected=[origin[0]+5-x,origin[1]+23-y,origin[2]+1.35-z]
      plan.apply(new Map(),layout.active)
      const reset=await xyz(speaker)
      sound.score.align(null)
      pc.playLocal()
      const video=panners.at(-1),initial=await xyz(video)
      apply('glass',[5,23,Math.PI/2,1.35,false])
      const screen=await xyz(video),direction=video.orientationY.value
      plan.apply(new Map(),layout.active)
      pc.video.pause()
      return {origin,preview,moved,expected,reset,initial,screen,direction,back:await xyz(video)}
    }finally{proto.createPanner=create}
  })
  assert.deepEqual(audio.origin,audio.preview)
  assert.deepEqual(audio.origin,audio.reset)
  assert(audio.moved.every((v,i)=>Math.abs(v-audio.expected[i])<.001),JSON.stringify(audio))
  assert(Math.hypot(audio.screen[0]-5,audio.screen[1]-23)<1&&audio.direction<-.9,JSON.stringify(audio))
  assert.deepEqual(audio.initial,audio.back)
  console.log('Obelisco y laptop · movimiento de fuentes activas y orientación del video OK')
})
