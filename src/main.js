import {flightKey,flightSetup} from './aerial'
import {billiards} from './billiards'
import {poolBoard} from './pool-board.js'
import {poolAim} from './pool-aim.js'
import {playthings} from './playthings'
import {wall} from './wall'
import {meteors} from './meteors'
import {bottleControls} from './bottles'
import {blocks} from './interaction-geometry.js'
import {fixture} from './pieces.js'
import {houseActions} from './house-actions.js'
import {coffeeProps} from './loose-props.js'
import {bathProps} from './bath-props.js'
import {coffee} from './coffee'
import {fluidQuality} from './fluid-physics.js'
import {extinguisher} from './extinguisher.js'
import {postnet} from './postnet'
import {bitcoin} from './coin'
import {obelisk} from './obelisk'
import {portal} from './portals/portal.js'
import {trophy} from './trophy'
import {laundryBottles} from './vessels'
import {appliances} from './appliances'
import {kitchen,kitchenTexture} from './kitchen'
import {powderRoom} from './powder-room'
import {streamingRoom} from './streaming-room'
import {rearBathroom} from './rear-bathroom'
import {frontPassage} from './front-passage'
import {lowerPassage} from './lower-passage'
import {depot,depotArt} from './depot'
import {bedroom} from './bedroom'
import {passage} from './passage'
import {decorationMaps,interiors} from './interiors'
import {upstairs} from './upstairs'
import {terrace} from './terrace'
import {roomPlan,floorChanges} from './room-plan.js'
import {visitEntity} from './world-entity.js'
import {gardenLayout,collectSetup} from './garden-layout'
import {yard,gardenArt,dailyYard} from './yard'
import {lounge} from './lounge'
import {metegol} from './metegol'
import {lowerCourt} from './lower-court'
import {heritage} from './heritage'
import {hardware} from './hardware'
import {laptop} from './laptop'
import {soundscape} from './sound'
import {patio} from './patio'
import {gardenTextures} from './woodpile'
import {workshop} from './fittings'
import {furnish} from './furniture'
import {entrance} from './entrance'
import {garden,gallery} from './artwork'
import {outside,service} from './exteriors'
import * as T from 'three'
import { loadHouse,get,houseProgram } from './house'
import { warmMaterials } from './warm-materials.js'
import { Doors } from './doors'
import {coatCloset,cupboardDepth} from './vestibule.js'
import { Walker } from './walk'
import {fleet,reflection} from './vehicles'
import { streetWalk, removeOldStreet } from './street-layout.js'
import {streetActions} from './street-actions.js'
import { neighborhood } from './neighborhood'
import { optics } from './renderer'
import { graphicsSettings } from './quality'
import './style.css'
import { reception } from './reception'
import {openReceptionAisle} from './reception-layout.js'
import {interactions} from './interactions/index.js'
import {ideaTable} from './ideas/table.js'
import {grill,asadoBoard} from './asados/patio.js'
import { controls,prepareActivities } from './controls'
const $=s=>document.querySelector(s)
// Optional on-device measurement. Count only frames actually drawn and let
// the existing render loop sleep normally when the scene is still.
function frameMeter(){
  const label=document.createElement('div')
  label.id='fps'
  label.hidden=true
  document.body.append(label)
  let start=0,count=0,previous=0,peak=0
  const profiles={performance:'Rendimiento',balanced:'Equilibrada',high:'Alta'}
  return (now,drew,running,viewer)=>{
    if(!running){
      start=0
      label.hidden=true
    }else if(!start){
      start=previous=now
      count=peak=0
    }else{
      if(drew){
        count++
        peak=Math.max(peak,now-previous)
        previous=now
      }
      if(now-start>=1000){
        const {width,height}=viewer.u.imageTex.value.image
        label.textContent=Math.round(1000*count/(now-start))+' FPS · pico '+Math.round(peak)+' ms · '+profiles[viewer.quality]+' '+width+'×'+height
        label.hidden=false
        count=peak=0
        start=now
      }
    }
  }
}
async function start(){
  const travel=portal()
  const params=new URLSearchParams(location.search)
  const testing=params.get('prueba30')==='1'
  const activities=prepareActivities(!testing&&!travel.pending&&!location.hash&&
    !['foto','video','muro'].some(key=>params.has(key)))
  const measure=!testing&&params.get('fps')==='1'?frameMeter():null
  const scene=new T.Scene()
  // The root transform never moves. Children still update their own dirty matrices.
  scene.matrixAutoUpdate=false
  const canvas=$('#world')
  // On Quest, select the XR graphics context before uploading the house.
  // Switching adapters at session start can invalidate uploaded resources.
  const headset=navigator.xr&&/OculusBrowser|Quest/i.test(navigator.userAgent)
  const context=headset?canvas.getContext('webgl2',{xrCompatible:true,antialias:false,powerPreference:'high-performance'}):null
  const renderer=new T.WebGLRenderer({canvas,context,powerPreference:'high-performance'})
  const {initial,recommended,software,automatic}=graphicsSettings(renderer.getContext())
  const camera=new T.PerspectiveCamera(65,innerWidth/innerHeight,.03,120)
  const warm=warmMaterials(renderer,camera,houseProgram)
  const [home,views,spans,sight,clearance,slope,models,woodpileMaps,kitchenArt,paintings,yardArt,bytes,murals]=await Promise.all([
    loadHouse(scene,p=>$('#progress').value=p,initial),
    get('views.json').then(r=>r.json()),get('walk.bin').then(r=>r.arrayBuffer()),
    ...['sight.bin','clearance.bin','slope.bin'].map(name=>get(name).then(r=>r.arrayBuffer())),fleet(),gardenTextures(),kitchenTexture(),decorationMaps(),gardenArt(),floorChanges(),depotArt()
  ])
  // Stand clear of the jamb so both the sunlit hall and the study are visible.
  views[3]=['Salón',null,[3.31,8.42,4.96],[3.41,5.41,4.35],18]
  views.push(['Fachada',null,[4.72,-8.94,1.56],[5.19,.3,5.4],19])
  views[15]=['Sala de streaming',136,[3.53,9.49,7.64],[1.69,11.74,7.03],17]
  views[26][2]=[7.64,12.92,1.56]
  views[32]=['Estudio superior',null,[7.46,3.13,7.64],[8.66,1.28,6.97],18]
  views[36]=['Baño del fondo',null,[5.378,10.334,7.64],[4.572,11.934,6.987],15]
  views[38]=['Dormitorio',null,[7.19,5.91,1.56],[7.53,4.17,.59],18]
  views.push(['Balcón del frente',null,[1.81,4.99,7.64],[1.81,3.12,7.31],18],
    ['Recepción',null,[2.22,9.91,1.56],[1.12,12.4,1.69],18])
  views.push(['Muro de firmas',null,[2.827,9.26,4.956],[.34,10.24,4.742],18],
    ['Escenario del jardín',null,[5.22,29.29,2.92],[5.68,35,2.29],18],
    ['Escalinata de calle',null,[2.84,-4.82,1.56],[6.85,-4.0,1.842],18],
    ['Portón de calle',null,[1.78,-8.18,1.56],[1.76,-5.76,.913],18],
    ['Isotipo del frente',null,[3.46,-2.835,1.56],[4.27,.05,2.79],18])
  views.push(['Laptop del estudio',null,[4.12,1.334,5.24],[4.77,1.334,3.815],18],
    ['Brasero',null,[3.14,25.56,2.92],[2.51,26.57,2.03],18],
    ['Neón del jardín',null,[7.36,29.28,2.92],[9.84,29.03,2.34],18],
    ['Bandera de Gadsden',null,[8.16,22.95,2.92],[8.22,17.76,6.48],18],
    ['Herrajes del comedor',null,[3.1,11.94,4.96],[2.94,10.9,3.39],18],
    ['Café en el jardín',null,[3.44,28.29,2.92],[3.01,30.02,1.93],18],
    ['Rincón del balcón',null,[9.04,15.58,7.65],[7.38,16.62,6.81],18],
    ['Mesa de trabajo',null,[8.165,13.298,7.65],[9.54,13.28,7.07],18],
    ['Depósito',null,[5.418,7.413,1.56],[5.215,5.755,1.141],18],
    ['Cafetería',null,[3.498,12.18,4.96],[3.31,13.743,4.59],18],
    ['Afiches del comedor',null,[1.35,9.643,4.96],[1.049,7.98,4.752],18],
    ['Villanueva desde la entrada',null,[7.9,-1.26,4.76],[1.8,-19,5.42],18],
    ['Barrio desde el jardín',null,[5.1,25.4,2.92],[14,35,8],18],
    ['Vereda de Villanueva',null,[4.05,-9.29,1.56],[3,-20,3.5],18])
  views.push(['Copa LABITCONF',null,[3.27,6.64,4.68],[1.165,7.112,4.21],18],
    // Frame the ball and the blue team's target together on portrait screens.
    ['Metegol',null,[8.55,18.63,1.56],[9.776,19.349,.785],18],
    ['Dispenser',null,[7.71,6.701,7.64],[6.75,6.312,6.94],18],
    ['Cafetera',null,[2.98,12.54,4.96],[2.56,13.40,4.53],18],
    ['Lavarropas',null,[7.8,13.87,1.56],[6.85,13.625,.92],18])
  views.push(['Vitral del hall',null,[6.2,5.1,4.96],[8.65,5.1,4.7],18],
    ['Chimenea',null,[2.95,5.628,4.78],[.81,5.628,4.605],18],
    ['Cristalero',null,[8.62,1.93,4.96],[6.78,1.85,4.62],18])
  views.push(['Obelisco de mesa',null,[1.11,9.46,4.96],[.664,8.784,4.604],18],
    ['Vista del Obelisco',null,[5.14,24.3,2.92],[-3.25,78,29.9],18],
    ['Moneda de Bitcoin',null,[7.5,32.98,2.92],[8.13,34.31,2.04],18])
  views.push(['Postnet',null,[3.414,13.23,4.96],[3.34,13.8,4.61],18],
    ['Top de zaps',null,[3.78,13.33,4.96],[4.818,13.076,4.81],18])
  views.push(['Café caliente',null,[2.60,12.795,4.96],[2.561,13.35,4.516],18])
  views.push(['Cielo de zaps',null,[5.14,24.3,2.92],[5.14,44,16],18])
  views.push(['Pileta de entrada',null,[8.36,13.77,4.96],[6.79,14.15,4.61],18],
    ['Cocina del fondo',null,[8.12,14.82,4.96],[8.01,16.69,4.65],18],
    ['Barra y hornos',null,[7.63,16.18,4.96],[9.64,16.09,4.65],18])
  views[30]=['Baño de cortesía',null,[7.633,7.432,4.94],[9.88,7.359,4.581],15]
  // Frame the full power scale on the near rail even in portrait orientation.
  views.push(['Mesa de billar',null,[1.32,5.638,4.6725],[3.30,5.638,3.885],18])
  views.push(['Zabala',null,[-51,-7.57,1.56],[-71,-16,4.2],18],
    ['Universidad · Villanueva',null,[104,-7.48,1.56],[102,-31,5.12],18],
    ['Teodoro García',null,[127,-7.46,1.56],[148,-17,3.55],18])
  views.push(['Parrilla',null,[3.2,17.37,2.92],[5.78,17.18,2.08],18])
  views.push(['Pasillo de planta baja',null,[3.547,6.255,1.56],[3.6,3.475,.808],17])
  views.push(['Pasillo del frente',null,[6.285,4.153,7.64],[3.52,3.555,7.106],17])
  views.push(['Marcador de pool',null,[5.18,10.43,4.96],[6.16,10.43,4.93],18])
  views.push(['Música del garage',null,[1.754,12.25,1.56],[1.754,11.547,1.134],18])
  removeOldStreet(scene,home)
  // Give the browser a chance to paint between CPU-heavy construction
  // phases, before attaching controls or starting the simulation.
  const advance=async value=>{
    $('#progress').value=value
    // Three polls shader readiness with a timer. A chain of boosted
    // scheduler continuations can starve that poll until the scene is built.
    await new Promise(resolve=>setTimeout(resolve,0))
  }
  home.bottles=[];home.taps=[]
  powderRoom(scene,home,paintings.calcos)
  const spinExtractor=bedroom(scene,home)
  streamingRoom(scene,home)
  rearBathroom(scene,home)
  frontPassage(scene,home)
  lowerPassage(scene,home)
  depot(scene,home,murals)
  passage(scene,home,paintings)
  interiors(scene,home,paintings)
  upstairs(scene,home,paintings)
  terrace(scene,home)
  await advance(89)
  for(const [,,,parts] of home.openings)for(const part of parts)if(part[0]==='cupboard'){
    // Swing away from the console on the east wall.
    part[1]+=part[3]
    part[2]+=cupboardDepth
    part[3]*=-1
    part[5]=101
  }
  const doors=new Doors(home.clusters,home.openings,new Uint8Array(sight))
  doors.handles(scene,home,fixture)
  coatCloset(scene,home,doors)
  doors.party=home.party
  doors.neon=home.neon
  doors.fireHeat=home.fireHeat
  doors.firePoint=home.firePoint
  const kit=workshop(scene,doors,home)
  entrance(kit);const ink=gallery(kit);outside(kit,new Float32Array(slope));service(kit)
  hardware(kit)
  await advance(90)
  yard(scene,home,yardArt,kit)
  lowerCourt(scene,home,kit,woodpileMaps)
  heritage(scene,home,kit,paintings,woodpileMaps)
  await advance(91)
  const walker=new Walker(camera,new Uint8Array(spans),doors,new Uint8Array(clearance))
  openReceptionAisle(walker)
  walker.street=streetWalk(models)
  const sound=soundscape(walker,home.night,x=>{
    if(traffic(state.active?x:null)){
      trafficChanged=true
      wake()
    }
  },()=>{if(state.active)state.prompt()})
  kit.moveWith('glass')
  const pc=laptop(scene,kit,camera,sound)
  kit.moveWith('')
  const eventDoors=Object.assign(Object.create(doors),{barriers:[]})
  const partyKit=workshop(scene,eventDoors,home)
  const smoke=patio(kit,scene,camera,home.night,woodpileMaps,home.shrubTips,partyKit)
  const chulengo=grill(scene,home,doors)
  await advance(92)
  kit.moveWith('pool')
  const table=billiards(scene,home,kit,sound)
  table.aim=poolAim(scene,home,table)
  table.board=poolBoard(scene,home,table,camera,surfaceChanged)
  kit.moveWith('')
  const fittings=kit.finish()
  const furniture=furnish(workshop(scene,doors,home,home.panoramas))
  trophy(scene,home)
  laundryBottles(scene,home)
  appliances(scene,home)
  kitchen(scene,home,kitchenArt)
  await advance(93)
  const stage=collectSetup(scene,doors,'event',()=>{
    garden(partyKit)
    bitcoin(scene,home)
    doors.barriers.push(...eventDoors.barriers)
    lounge(scene,home)
    furniture.push(...furnish(workshop(scene,doors,home,home.panoramas),true))
    return partyKit.finish()
  })
  fittings.push(...stage)
  collectSetup(scene,doors,'normal',()=>dailyYard(scene,home,yardArt,doors))
  if(flightKey())collectSetup(scene,doors,'flight',()=>flightSetup(scene,home))
  const futbol=metegol(scene,home)
  const monument=obelisk(scene,home,camera)
  const simulate=fluidQuality(navigator,software)
  coffeeProps(scene,home)
  bathProps(scene,home)
  home.bottles.push(...home.portables)
  const neonSwitch=fixture(scene,home,'Interruptor del neón',[9.92,28.136,3.045],0,12,[1,.92,.84],[.78,.72,.62])
  neonSwitch.box([.026,0,0],[.05,.105,.144],0x292b31,.009)
  neonSwitch.rod([.002,0,0],[-.009,0,0],.038,0xba9059,0,24)
  neonSwitch.rod([-.009,0,0],[-.018,0,0],.029,0x7fdacc,0,24)
  neonSwitch.build()
  const cafe=coffee(scene,home,walker,sound,wake,furniture)
  const solids=[...home.clusters,...furniture,...fittings]
  const bottles=bottleControls(home,walker,sound,wake,cafe,solids)
  home.resetBurnt=bottles.reset
  for(const {m} of solids)home.indexJobs.push(()=>blocks(m.geometry))
  await advance(94)
  await warm.finish(home.indexJobs)
  const skyShow=meteors(camera,home.night,wake)
  // Live textures are already marked dirty. Only restart the
  // accumulation when the updated surface is in the current view.
  let viewer
  const pendingTextures=new Set()
  function flushTextures(){
    for(const texture of pendingTextures)renderer.initTexture(texture)
    pendingTextures.clear()
  }
  function surfaceChanged(bounds,texture){
    if(!viewer)return
    if(bounds&&!viewer.inView(bounds)){
      // Upload off-screen canvas changes while idle instead of waiting for
      // the first frame that reveals the 2048 x 1200 signature wall.
      if(texture){
        pendingTextures.add(texture)
        if(!scheduled)flushTextures()
      }
      return
    }
    viewer.resetView()
    wake()
  }
  const pay=postnet(scene,home,camera,surfaceChanged,(sats,watching,bill)=>{
    skyShow.zap({sats,payment:bill.payment})
    if(watching&&cafe.state!=='held'&&!state.active)state.coffeeView()
    cafe.paid(sats,bill.payment)
  },item=>{
    if(skyShow.zap(item)&&item.wallCoffee)cafe.paid(item.sats,item.payment)
  },sound)
  const extras=[...fittings,...furniture]
  const plan=roomPlan({home,scene,walker,doors,sound,smoke,table,pc,futbol,pay,monument,extras,bytes,views})
  bottles.seats=plan.seats
  viewer=optics(renderer,scene,camera,home,doors,initial,automatic)
  Object.assign(viewer.u,skyShow.uniforms)
  const environment=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  walker.street.actions=streetActions(camera,sound)
  const traffic=neighborhood(scene,camera,home,environment.texture,models,walker.street,renderer,initial)
  for(const item of extras)viewer.addStatic(item.m,item.bounds,item)
  for(const m of scene.children)if(m.userData.street)viewer.addStatic(m)
  let trafficChanged=false
  for(const mesh of reception(scene).children)viewer.addStatic(mesh)
  let shadowTime=0,refreshPending=false
  let cut=true,last=performance.now()
  const layout=gardenLayout(scene,home,walker,sound,viewer,$('#party'),plan)
  viewer.showFlight=on=>{
    for(const {m} of home.clusters)if(m.userData.garden==='flight')m.userData.stored=!on
    viewer.refreshShadows()
  }
  function go(id){
    const item=plan.destinations.get(id)
    if(!layout.intent&&item?.event)layout.apply(true)
    let view=views[id-1]
    if(item?.hidden||item?.stored)return false
    if(id===89&&table.match?.game.opening&&!table.moving){
      const [cue,apex]=table.balls
      const aim=new T.Vector3().lerpVectors(cue,apex,.5).applyMatrix4(table.inverse.clone().invert())
      view=[...view]
      view[3]=aim.toArray()
    }
    // A different piece can also block an unchanged destination's camera.
    const [x,y,z]=view[2]
    if(item&&(item.pose!==item.origin||walker.height(x,y,Math.round((z-1.16)*25))===null)){
      if(!visitEntity(walker,item,view))return false
    }else walker.place(view,id>=90&&id<=92)
    viewer.u.frame.value=0;cut=true
    if(id===77){
      // The front-on photograph is over the pool table. Face the mantel from the aisle.
      walker.yaw=Math.atan2(.81-camera.position.x,5.628-camera.position.y)
      walker.aim()
    }
  }
  go.available=id=>{
    const item=plan.destinations.get(id)
    return !item?.hidden&&!(item?.stored&&layout.intent)
  }
  // Let the browser sleep after convergence. Input and media events wake a single loop.
  // Hold the first frame until the graphics resources are ready. Network
  // callbacks and the initial camera placement can request a draw sooner.
  let scheduled=true,animationFrame,backgroundTimer
  let immersive
  function nextFrame(){
    if(immersive)return
    if(document.hidden&&!test){
      backgroundTimer=setTimeout(()=>draw(performance.now()),50)
    }else animationFrame=requestAnimationFrame(draw)
  }
  function wake(){
    if(scheduled)return
    scheduled=true
    last=performance.now()
    nextFrame()
  }
  walker.onInput=wake
  const wallBounds=fittings.find(({m})=>m.material.uniforms.art.value===ink)?.bounds
  const mural=wall(ink,walker,sound,()=>surfaceChanged(wallBounds,ink),pay,()=>state.wallView(),()=>state.wallVisible())
  const play=playthings(camera,table,smoke,home,layout,sound,viewer,wake,cafe,futbol)
  const ideas=ideaTable(walker,plan.items.get('rattanTable'),scene)
  const asados=asadoBoard(walker,chulengo,surfaceChanged)
  // Vite emits URL references only. No media is requested until playback.
  home.receptionTracks=import.meta.glob('../Música/*.{[mM][pP]3,[mM]4[aA],[oO][gG][gG],[wW][aA][vV]}',
    {eager:true,query:'?url&no-inline',import:'default'})
  const house=houseActions(scene,home,walker,sound)
  // The rotating grill lid isn't part of the static collision geometry.
  const lidSolids=chulengo.lid.children.map(m=>({m,leaf:true}))
  const powder=extinguisher(scene,home,camera,solids.concat(lidSolids))
  const connect=interactions({house,walker,viewer,pc,sound,monument,travel,pay,cafe,wall:mural,bottles,play,ideas,asados,board:table.board})
  const state=controls(walker,viewer,go,views,sound,connect,recommended,plan.destinations,activities)
  const observer={camera,viewer,walker,state,wake}
  const initialCup=cafe.body.read()
  function resetLocal(){
    const lab=window.crypta.multiplayer
    if(lab?.identity||lab?.mesh||lab?.xrAccess?.pending||lab?.shared)return false
    if(walker.seated)walker.stand()
    bottles.cancel()
    for(const b of bottles.items)bottles.reset(b)
    for(const b of bottles.chairs)bottles.reset(b)
    cafe.body.write(initialCup,false)
    home.resetFixtures?.()
    wake()
    return true
  }
  skyShow.alert.onclick=()=>state.skyView()
  for(const type of ['resize','keydown','keyup','pointerdown','pointerup','pointercancel','click'])
    window.addEventListener(type,wake)
  document.addEventListener('pointerlockchange',wake)
  $('#prefs').addEventListener('input',wake)
  for(const type of ['play','playing','pause','ended','seeked','error'])pc.video.addEventListener(type,wake)
  window.crypta={house,ideas,resetLocal,solids,asados,chulengo,plan,sound,table,play,bottles,mural,skyShow,cafe,pay,monument,doors,walker,go,views,viewer,camera,renderer,state,pc,layout,frames:0}
  if(import.meta.env.MODE==='director'){
    const {selector}=await import('./multiplayer/sky.js')
    play.sky=selector({camera,scene,home},()=>{
      const box=document.getElementById('night')
      box.checked=!box.checked
      box.dispatchEvent(new Event('input',{bubbles:true}))
      wake()
    },false)
    const {mountDirector}=await import('./director/index.js')
    state.director=await mountDirector(window.crypta,scene,wake,home,futbol,smoke)
  }
  const multiplayerTest=import.meta.env.MODE==='multiplayer-test' || import.meta.env.MODE==='multiplayer-local'
  if (import.meta.env.MODE!=='director' && !testing && (!multiplayerTest || params.has('multijugador'))) {
    const {createWorld} = await import('./multiplayer/session.js')
    const world = createWorld({...window.crypta, home, smoke, sound, scene, wake, travel})
    if (world) {
      window.crypta.multiplayer=world
      const {mount} = await import('./multiplayer/visit.js')
      await mount(world)
    }
  }
  if(travel.pending){
    state.arrive()
    travel.finish()
  }
  // Only share the two HUD picks with the prompt in this synchronous draw.
  const sample={coffee:null,pickup:null}
  let test
  function draw(now,xrFrame){
    if(test&&!test.step(now))return
    if(test?.idle){nextFrame();return}
    if(import.meta.env.MODE==='director')state.director.beginFrame()
    if(xrFrame)immersive.metrics.begin(now)
    const background=!xrFrame&&(document.hidden||!!immersive)
    const probe=test?.probe
    const elapsed=(now-last)*.001
    const delta=Math.max(0,Math.min(.08,elapsed))
    last=now
    let doorChanged=false
    if(state.active){
      if(xrFrame)immersive.move()
      // The first rAF timestamp may precede the input that woke us.
      if((import.meta.env.MODE!=='director'||xrFrame||!state.director.active)&&walker.advance(elapsed)){
        doorChanged=true
        refreshPending=true
      }
      if(xrFrame){
        immersive.track(xrFrame,now)
        immersive.metrics.mark('tracking')
      }
      if(!background&&refreshPending && (now-shadowTime>175||doors.list.every(d=>d.blocked||d.t===(d.stop??Number(d.open))))){
        viewer.refreshShadows()
        shadowTime=now
        refreshPending=false
        doorChanged=true
      }
      // A door animation is continuous motion. Keep the cheaper camera
      // pass active until it stops, even when the shadow map is refreshed.
      if(doorChanged&&viewer.quality==='high')cut=true
    }
    sound.update()
    home.breeze.value=sound.breeze
    probe?.mark('audio')
    const physics=simulate(viewer.quality,elapsed,!document.hidden&&!cut&&!viewer.settled)
    const modal=pay.active||mural.active
    const brewing=cafe.update(delta,state.active,modal,physics,sample)
    const bottlesMoving=bottles.update(delta,state.active,modal,sample)
    if(bottles.focused)$('#coffee').toggleAttribute('hidden',true)
    const kicking=futbol.update(now,sound)
    const rolling=table.update()||kicking
    const boardChanging=table.board.update(delta)
    probe?.mark('simulation')
    if(xrFrame)immersive.input(now)
    else if(immersive)play.guide()
    else if(state.active)state.prompt(sample)
    else {
      state.portalPrompt()
      state.activityPrompt(sample)
    }
    sample.pickup=null
    const writing=mural.update(now,state.wallVisible())
    const streak=skyShow.update(now)
    const reflectionChanged=!background&&viewer.mirrors.update(observer,window.crypta.multiplayer,now)
    const visitors = window.crypta.multiplayer?.frame?.(delta)
    const dynamic=pc.update(delta)||rolling||brewing||bottlesMoving||writing||streak||visitors||reflectionChanged
    const before=renderer.info.render.frame
    const changed=smoke.update(now,layout.active)
    const effects=immersive||headset||software?'performance':viewer.quality
    const activity=house.update(now,delta,effects)
    const spray=state.active&&!modal&&(immersive?immersive.spray:bottles.spraying)
    const dust=powder.update(delta,effects,spray)
    const streetMoving=walker.street.actions.update(delta)
    const spinning=!background&&state.active&&spinExtractor(now,camera.position)
    const lidMoving=asados.update(delta)||activity||streetMoving||dust||spinning
    home.fireHeat.value=smoke.heat
    if(xrFrame){
      // An interaction can open a browser dialog and end XR mid-frame.
      if(!state.immersive?.visible||!immersive)return
      immersive.metrics.mark('simulation')
      window.crypta.tris=immersive.render()
      immersive.metrics.finish()
      window.crypta.frames++
      return
    }
    // Keep simulation and multiplayer running while the browser withholds
    // animation frames. The next visible frame redraws the scene.
    if(background){
      nextFrame()
      return
    }
    probe?.mark('world')
    if(import.meta.env.MODE==='director'){
      if(state.director.frame(now))cut=true
    }
    window.crypta.tris=viewer.render(delta,cut,dynamic||trafficChanged||doorChanged||lidMoving,changed,pc.visible||cafe.steaming,probe)
    if(import.meta.env.MODE==='director')state.director.draw()
    probe?.finish(renderer.info.render.frame!==before)
    if(!test)state.trackQuality(state.active&&!document.hidden&&viewer.cameraMoving?elapsed:0)
    trafficChanged=false
    cut=false
    if(++window.crypta.frames===2&&!test){
      activities.showMenu()
      $('#loading').hidden=true;$('#menu').hidden=false;document.body.classList.add('ready')
    }
    const moving=state.active&&(walker.walking||walker.velocity.lengthSq()||
      walker.lift||walker.vz||walker.settling||refreshPending||doors.list.some(d=>!d.blocked&&d.t!==(d.stop??Number(d.open))))
    scheduled=Boolean(test||visitors||kicking||table.moving||boardChanging||streak||writing||brewing||bottlesMoving||moving||!viewer.settled||smoke.animating||pc.visible||lidMoving)
    measure?.(now,renderer.info.render.frame!==before,state.active&&scheduled,viewer)
    if(import.meta.env.MODE==='director'&&state.active&&!document.hidden)scheduled=true
    if(scheduled)nextFrame()
    else if(pendingTextures.size)flushTextures()
  }
  $('#progress').value=95
  $('#status').textContent='Encendiendo las luces'
  try{await viewer.prepare(home.indexJobs)}finally{warm.dispose()}
  $('#status').textContent='Preparando Villanueva'
  $('#progress').value=96
  await new Promise(resolve=>requestAnimationFrame(resolve))
  reflection(renderer,scene,environment,home.clusters,home.daylight)
  traffic.setReflection(environment.texture)
  $('#progress').value=98
  if(testing){
    const {frameTest}=await import('./frame-test.js')
    test=frameTest(window.crypta)
    $('#loading').hidden=true
  }
  document.addEventListener('visibilitychange',()=>{
    if(immersive)return
    cancelAnimationFrame(animationFrame)
    clearTimeout(backgroundTimer)
    if(!document.hidden){
      cut=true
      viewer.resetView()
    }
    if(scheduled)nextFrame()
    else wake()
  })
  scheduled=false
  wake()
  if(!testing&&navigator.xr&&isSecureContext){
    import('./xr/session.js').then(({offerVR})=>offerVR(window.crypta,scene,draw,session=>{
      cancelAnimationFrame(animationFrame)
      clearTimeout(backgroundTimer)
      immersive=session
      scheduled=!!session
      last=performance.now()
      cut=true
      if(!session)wake()
    })).catch(error=>console.warn('WebXR no disponible',error))
  }
}
start().catch(e=>{console.error(e);$('#status').textContent='No se pudo abrir el recorrido. '+e.message;$('#retry').hidden=false;$('#retry').onclick=()=>location.reload()})
