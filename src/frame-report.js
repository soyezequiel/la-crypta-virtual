import {diagnose,meetsTarget,stages,worstRoute} from './frame-metrics.js'

export const profiles={performance:'Rendimiento',balanced:'Equilibrada',high:'Alta'}
const fixed=n=>n.toFixed(1).replace('.',',')
const pair=t=>fixed(t.median)+'/'+fixed(t.p95)
export function deviceInfo(gl){
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const gpu=info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
  const ua=navigator.userAgent
  const match=ua.match(/(Edg|Firefox|FxiOS|CriOS|Chrome|Version)\/(\d+)/)
  const browser=match?({Version:'Safari',Edg:'Edge',FxiOS:'Firefox',CriOS:'Chrome'}[match[1]]||match[1])+' '+match[2]:'Navegador desconocido'
  const system=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)?'iOS/iPadOS':
    /Android/.test(ua)?'Android':/Macintosh/.test(ua)?'macOS':/Windows/.test(ua)?'Windows':/Linux/.test(ua)?'Linux':'SO desconocido'
  return {system,browser,gpu:gpu?gpu.replace(/[\r\n]/g,' ').slice(0,140):'modelo no informado',
    threads:navigator.hardwareConcurrency||'?',viewport:innerWidth+'×'+innerHeight,dpr:devicePixelRatio}
}

export function makeReport(rows,tests,device,quality,night){
  const {baseline,raw,replay}=tests
  const worst=worstRoute(rows)
  const ok=rows.every(meetsTarget)
  const mean=rows.reduce((n,r)=>n+r.count,0)*1000/rows.reduce((n,r)=>n+r.duration,0)
  const extra=Math.max(0,1000/worst.fps-1000/60)
  const diagnosis=diagnose(worst,tests)
  const compare=(r,label)=>label+' '+fixed(r.fps)+' FPS (p95 '+fixed(r.p95)+' ms)'
  const comparison=baseline!==undefined?['Escena en pausa '+fixed(baseline)+' FPS',
    raw&&compare(raw,'sin efectos finales'),replay?compare(replay,'a '+replay.size):'Ya está cerca del mínimo de 720p'].filter(Boolean).join(' · ')+'.':''
  const headline=ok?'Objetivo alcanzado':worst.name+' · '+fixed(worst.fps)+' FPS'
  const gap=ok?'':worst.fps<59?'Hay que ahorrar '+fixed(extra)+' ms por cuadro para llegar a 60 FPS.':
    'El 5% más lento tarda al menos '+fixed(worst.p95)+' ms por cuadro.'
  const advice=!ok&&quality==='high'&&!(baseline<56)?'Probá Equilibrada para mantener al menos 720p.':''
  const hardware=device.system+' · '+device.browser+' · '+device.threads+' hilos lógicos'
  const setup=profiles[quality]+' · '+(night?'Noche':'Día')+' · '+device.viewport+' @'+device.dpr+'x'
  const gpuRows=rows.filter(r=>r.gpu)
  const text=['La Crypta | Diagnóstico 60 FPS · individual',setup,hardware,'WebGL 2 · '+device.gpu,
    'Promedio '+fixed(mean)+' FPS · meta 16,7 ms/cuadro',headline,...[gap,diagnosis,comparison,advice].filter(Boolean),
    '', 'Zona · FPS | ms mediana/p95/máx | cuadros >20/>50 ms | resolución',
    ...rows.map(r=>r.name+' '+fixed(r.fps)+' | '+pair(r)+'/'+fixed(r.max)+' | '+r.slow+'/'+r.stalls+' de '+r.count+' | '+r.size),
    '', 'Hilo principal en ms (mediana/p95)',
    rows.map(r=>r.name).join(' | '),
    ...Object.entries({cpu:'Total',...stages}).map(([key,label])=>label+' · '+rows.map(r=>pair(r.timings[key])).join(' | ')),
    '', 'Escena · llamadas/triángulos por cuadro'+(gpuRows.length?' | GPU ms mediana/p95 suma, escena y efectos':''),
    ...rows.map(r=>r.name+' '+r.calls+'/'+r.triangles+(r.gpu?' | '+
      [r.gpu.total,r.gpu.scene,r.gpu.post].map(pair).join(' ')+' ('+r.gpu.count+' muestras)':gpuRows.length?' | GPU sin medición':'')),
    gpuRows.length?'El envío incluye posibles esperas. CPU y GPU se superponen.':'Sin tiempos directos de GPU. El envío puede incluir esperas.'
  ].join('\n')
  return {rows,replay,raw,baseline,device,quality,night,mean,ok,worst,setup,headline,gap,diagnosis,comparison,advice,text}
}
