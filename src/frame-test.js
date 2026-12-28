import './frame-test.css'
import {paths} from './walk-paths.js'
import {frameProbe,meetsTarget,stages,summarize,worstRoute} from './frame-metrics.js'
import {deviceInfo,makeReport,profiles} from './frame-report.js'

const names=['Billar','Hall','Jardín','Comedor']
const fixed=n=>n.toFixed(1).replace('.',',')
function createPanel(quality){
  const panel=document.createElement('section')
  panel.id='frame-test'
  panel.setAttribute('aria-label','Diagnóstico de rendimiento')
  panel.innerHTML=`
    <div class="ft-title"><img src="./arch.svg" alt="" width="24" height="24">Diagnóstico de FPS<a class="ft-back">Volver al recorrido</a></div>
    <div class="ft-running">
      <div class="ft-reading"><strong role="status"></strong><span></span></div>
      <progress max="5" aria-label="Progreso del tramo"></progress>
      <small></small>
    </div>
    <div class="ft-result" hidden>
      <div class="ft-reading"><div><strong></strong> FPS promedio</div><span>Meta 60 FPS</span></div>
      <small class="ft-setup"></small>
      <table>
        <thead><tr><th>Zona</th><th>FPS</th><th>p95</th><th>Máximo</th><th>Resolución</th></tr></thead>
        <tbody></tbody>
      </table>
      <small>p95 indica cuánto tardó como máximo el 95% de los cuadros. Para 60 FPS, apuntá a 16,7 ms.</small>
      <div class="ft-advice" role="status"><b></b><p></p></div>
      <div class="ft-actions">
        <button type="button" id="ft-copy"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V3H4v13h1"/></svg>Copiar informe</button>
        <a id="ft-wa" target="_blank" rel="noopener noreferrer">WhatsApp <span aria-hidden="true">↗</span></a>
      </div>
      <small class="ft-note" role="status">Incluye navegador, gráfica y tiempos. En WhatsApp elegís el chat antes de enviar.</small>
      <div class="ft-links"><details><summary>Informe técnico</summary>
      <table class="ft-stages">
        <caption></caption>
        <thead><tr><th>Etapa</th><th>Mediana</th><th>p95</th></tr></thead>
        <tbody></tbody>
      </table>
      <small class="ft-gpu"></small>
      <textarea aria-label="Informe para compartir" rows="12" readonly spellcheck="false"></textarea></details>
      <a class="ft-again">Repetir</a></div>
    </div>`
  const find=s=>panel.querySelector(s)
  const url=new URL(location.href)
  find('.ft-again').href=url.href
  url.searchParams.delete('prueba30')
  find('.ft-back').href=url.href
  panel.addEventListener('keydown',e=>e.stopPropagation())
  document.body.append(panel)
  let tick=-1
  return {
    start(route,phase){
      tick=-1
      const label={idle:'Escena en pausa',resolution:'Menor resolución',raw:'Sin efectos finales'}
      find('.ft-running strong').textContent=phase==='idle'?'Navegador':names[route]
      find('.ft-running span').textContent=label[phase]?'Comparación':(route+1)+' / '+paths.length
      find('.ft-running small').textContent=(label[phase]||profiles[quality])+' · Mantené la pestaña activa'
    },
    progress(elapsed){
      const next=Math.floor(elapsed/250)
      if(tick===next)return
      tick=next
      find('progress').value=next/4
    },
    show(report){
      find('.ft-running').hidden=true
      panel.classList.add('ft-done')
      find('.ft-result').hidden=false
      find('.ft-result strong').textContent=fixed(report.mean)
      find('.ft-setup').textContent=report.setup+' · Individual'
      for(const row of report.rows){
        const tr=find('tbody').insertRow()
        if(!meetsTarget(row))tr.className='ft-slow'
        for(const value of [row.name,fixed(row.fps),Math.round(row.p95)+' ms',Math.round(row.max)+' ms',row.size]){
          tr.insertCell().textContent=value
        }
      }
      find('.ft-advice b').textContent=report.headline
      find('.ft-advice p').textContent=[report.gap,report.diagnosis,report.comparison,report.advice].filter(Boolean).join(' ')
      const {name,timings,gpu}=report.worst
      find('.ft-stages caption').textContent=name+' · Tiempo por cuadro'
      function stage(label,t){
        const tr=find('.ft-stages tbody').insertRow()
        for(const value of [label,fixed(t.median)+' ms',fixed(t.p95)+' ms'])tr.insertCell().textContent=value
      }
      stage('Hilo principal',timings.cpu)
      for(const [key,label] of Object.entries(stages))stage(label,timings[key])
      if(gpu){
        stage('GPU · escena',gpu.scene)
        stage('GPU · efectos',gpu.post)
      }
      find('.ft-gpu').textContent=gpu?'CPU y GPU trabajan en paralelo. Los tiempos no se suman.':'No hay tiempos directos de GPU para esta zona.'
      const area=find('textarea'),note=find('.ft-note')
      area.value=report.text
      find('#ft-wa').href='https://wa.me/?text='+encodeURIComponent(report.text)
      find('#ft-copy').onclick=async()=>{
        try{
          await navigator.clipboard.writeText(report.text)
          note.textContent='Informe copiado. Pegalo en el chat de WhatsApp.'
        }catch{
          find('details').open=true
          area.focus()
          area.select()
          area.setSelectionRange(0,area.value.length)
          note.textContent='El navegador bloqueó la copia. Copiá el texto seleccionado con ⌘C, Ctrl+C o el menú Copiar.'
        }
      }
    }
  }
}

// Keep the same rAF loop and camera trajectory as the tour. Attach each interval
// to the preceding draw and exclude the first second after each camera cut.
export function frameTest(app){
  const {camera,viewer,renderer,go}=app
  const gl=renderer.getContext()
  const from=camera.position.clone(),to=from.clone()
  const panel=createPanel(viewer.quality),probe=frameProbe(gl)
  const samples=[],rows=[]
  let route=0,start,previous,phase='base',baseline,raw,replay
  let idleFrames=0
  function restart(){
    start=previous=undefined
    idleFrames=samples.length=0
    probe.clear()
  }
  function resized(){
    // A comparison is only valid if all routes have the same viewport.
    if(phase==='resolution')viewer.setTestScale(1)
    phase='base'
    baseline=raw=replay=undefined
    route=rows.length=0
    restart()
  }
  document.addEventListener('visibilitychange',restart)
  window.addEventListener('resize',resized)
  function reduced(){
    viewer.setTestScale(.5)
    // A narrow screen can already be at the 720p minimum. A repeat at
    // nearly identical resolution can't isolate the cost of shading pixels.
    if(viewer.automatic||viewer.quality==='balanced'){
      const [w,h]=rows[route].size.split('×').map(Number)
      const {x,y}=viewer.u.size.value
      if(x*y>=.95*w*h){
        viewer.setTestScale(1)
        finish()
        return
      }
    }
    phase='resolution'
  }
  function complete(){
    const {width,height}=viewer.u.imageTex.value.image
    const result=summarize(names[route],width+'×'+height,samples)
    restart()
    if(phase==='base'){
      rows.push(result)
      if(++route<paths.length)return
      const worst=worstRoute(rows)
      if(!meetsTarget(worst)){
        route=rows.indexOf(worst)
        phase='idle'
        return
      }
    }else if(phase==='raw'){
      raw=result
      reduced()
      return
    }else{
      replay=result
      viewer.setTestScale(1)
    }
    finish()
  }
  function finish(){
    document.removeEventListener('visibilitychange',restart)
    window.removeEventListener('resize',resized)
    const report=makeReport(rows,{baseline,raw,replay},deviceInfo(gl),viewer.quality,!!viewer.u.night.value)
    app.frameTest=rows
    app.frameReport=report
    phase='done'
    panel.show(report)
  }
  // Allow queued GPU work to drain before timing empty animation callbacks.
  function idle(now){
    if(start===undefined){
      start=now
      panel.start(route,phase)
    }
    const elapsed=now-start
    panel.progress(elapsed*2.5)
    if(elapsed<500)return
    if(previous===undefined)previous=now
    else idleFrames++
    if(now-previous<1500)return
    baseline=1000*idleFrames/(now-previous)
    restart()
    if(rows[route].gpu)reduced()
    else phase='raw'
  }
  function step(now){
    if(phase==='done')return false
    if(document.hidden)return true
    const sample=probe.take()
    probe.poll()
    if(sample&&now>previous){
      sample.interval=now-previous
      samples.push(sample)
      previous=now
      if(now-start>=5000)complete()
      if(phase==='done')return baseline!==undefined // redraw once at the original resolution
    }
    if(phase==='idle'){
      idle(now)
      if(phase==='idle'||phase==='done')return true
    }
    if(start===undefined){
      const [id,a,b]=paths[route]
      go(id)
      from.fromArray(a)
      to.fromArray(b)
      start=now
      panel.start(route,phase)
    }
    const elapsed=now-start
    panel.progress(elapsed)
    const t=Math.min(1,elapsed/5000)
    camera.position.lerpVectors(from,to,t)
    camera.rotation.set(Math.PI/2-.08,0,(1-t)*paths[route][3],'ZXY')
    if(elapsed>=1000)previous??=now
    probe.skipPost=phase==='raw'
    probe.start(previous===undefined?-1:samples.length)
    return true
  }
  return {step,get idle(){return phase==='idle'||document.hidden},
    get probe(){return phase==='done'?undefined:probe}}
}
