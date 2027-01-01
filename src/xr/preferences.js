// Share the desktop controls so validation, device permissions, persistence
// and session restrictions all stay with their respective owners.
const pages=[
  [['Calidad','quality'],['Exposición','exposure',.1],['Noche','night'],['Evento','party'],['Restablecer','reset']],
  [['Ambiente','ambience',5],['Pasos','steps',5],['Objetos y juegos','objects',5],['Máquinas','machines',5],['Exterior','outside',5]],
  [['Música','music',5],['Pasos musicales','musicalSteps'],['Modo de voz','micMode'],['Entrada','micDevice'],['Ganancia','micGain',5]],
  [['Prueba de voz','micTest'],['Campo visual PC','fov',2],['Sensibilidad PC','speed',.1],['Cámara PC','bodycam']]
]
const control=id=>document.getElementById(id)??document.querySelector('[data-bus="'+id+'"]')
export function preferences(){
  let page=0
  function buttons(){
    const list=[['‹ Anterior','pref:prev'],['Menú','back'],['Siguiente ›','pref:next']]
    for(const [name,id] of pages[page]){
      const el=control(id)
      if(!el)continue
      const select=el.options,range=el.type==='range'
      const value=el.disabled?'Bloqueado':select?select[el.selectedIndex]?.textContent:
        range?el.value:el.type==='checkbox'?el.checked?'Sí':'No':el.textContent
      const cmd='pref:'+id
      if(el.disabled)list.push([name,''],[value,''],['',''])
      else if(select||range)list.push(['−  '+name,cmd+':-1'],[value||'—',''],['+  '+name,cmd+':1'])
      else list.push([name,cmd+':1'],[value||'—',cmd+':1'],[el.type==='checkbox'?'Cambiar':'Aplicar',cmd+':1'])
    }
    if(page===3)list.push(['',''],['Saludar','wave'])
    return list
  }
  function act(action){
    const [,id,dir]=action.split(':')
    if(id==='next'||id==='prev')page=(page+pages.length+(id==='next'?1:-1))%pages.length
    else{
      const el=control(id)
      if(!el||el.disabled)return
      if(el.options){
        const n=el.options.length
        if(n)el.selectedIndex=(el.selectedIndex+n+Number(dir))%n
        el.dispatchEvent(new Event('change',{bubbles:true}))
      }else if(el.type==='range'){
        el.value=String(+el.value+dir*pages[page].find(row=>row[1]===id)[2])
        el.dispatchEvent(new Event('input',{bubbles:true}))
      }else el.click()
    }
  }
  return {buttons,act,get title(){return ['Imagen y mundo','Sonido','Música y voz','Micrófono y PC'][page]+'  ·  '+(page+1)+' / 4'}}
}
