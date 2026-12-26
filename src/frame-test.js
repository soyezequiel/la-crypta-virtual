import './frame-test.css'
import {paths} from './walk-paths.js'

// Measure the normal animation loop without forcing synchronous GPU reads.
// A route starts with one second of motion to settle exposure and visibility.
export function frameTest(app){
  const {camera,viewer,renderer,go}=app
  const from=camera.position.clone(),to=from.clone()
  const names=['Billar','Hall','Jardín','Comedor']
  const profiles={performance:'Rendimiento',balanced:'Equilibrada',high:'Alta'}
  const panel=document.createElement('section'),label=document.createElement('div')
  const exit=document.createElement('a'),url=new URL(location.href)
  url.searchParams.delete('prueba30')
  exit.href=url.href
  exit.textContent='Volver al recorrido'
  panel.id='frame-test'
  panel.append(label,exit)
  document.body.append(panel)
  let route=0,start,previous,measured,frame
  const intervals=[],rows=[]
  function show(status){
    label.textContent=['Prueba de 30 FPS · '+profiles[viewer.quality],...rows.map(r=>
      r.name+' · '+r.fps.toFixed(1)+' FPS · p95 '+Math.round(r.p95)+' ms · '+r.size),status].join('\n')
  }
  function restart(){
    start=undefined
    intervals.length=0
  }
  document.addEventListener('visibilitychange',restart)
  window.addEventListener('resize',restart)
  function step(now){
    if(document.hidden)return true
    if(start===undefined){
      const [id,a,b]=paths[route]
      go(id)
      from.fromArray(a)
      to.fromArray(b)
      start=now
      previous=undefined
      show('Midiendo '+names[route]+'…')
    }
    const elapsed=now-start
    if(elapsed>=1000&&renderer.info.render.frame!==frame){
      if(previous===undefined)measured=now
      else intervals.push(now-previous)
      previous=now
      if(now-measured>=4000){
        intervals.sort((a,b)=>a-b)
        const {width,height}=viewer.u.imageTex.value.image
        rows.push({name:names[route],fps:intervals.length*1000/(now-measured),
          p95:intervals[Math.ceil(intervals.length*.95)-1],size:width+'×'+height})
        if(++route===paths.length){
          document.removeEventListener('visibilitychange',restart)
          window.removeEventListener('resize',restart)
          app.frameTest=rows
          show(rows.every(r=>r.fps>=30)?'Promedio de 30 FPS o más en cada tramo':'Algún tramo promedió menos de 30 FPS')
          return false
        }
        restart()
        return step(now)
      }
    }
    frame=renderer.info.render.frame
    const t=Math.min(1,elapsed/5000)
    camera.position.lerpVectors(from,to,t)
    camera.rotation.set(Math.PI/2-.08,0,(1-t)*paths[route][3],'ZXY')
    return true
  }
  return {step}
}
