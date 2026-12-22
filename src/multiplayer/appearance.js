import {visitor} from './avatars/visitor.js'
import {characters} from './characters.js'
import {baseSkin,colorsFor} from './colors.js'

const shades={
  cloth:[['#439b8c','Verde agua'],['#819ad7','Azul'],['#b28ad4','Lila'],['#dc5267','Rojo'],
    ['#ed884d','Naranja'],['#f1c45f','Amarillo'],['#31313c','Carbón']],
  skin:[[baseSkin,'Marfil'],['#f2caa6','Arena'],['#e6aa7c','Durazno'],['#c7865f','Canela'],
    ['#a36447','Cobre'],['#794531','Castaño'],['#4c2d25','Café']]
}

export function appearance(lab) {
  const {dialog,identity,admin}=lab
  const open=document.createElement('button')
  open.id='open-appearance'
  open.textContent='Mi avatar'
  const form=document.createElement('form')
  form.id='appearance'
  form.hidden=true
  form.innerHTML=`
    <div class="appearance-nav">
      <button type="button" id="appearance-back">‹ &nbsp; En la casa</button>
      <button type="button" id="appearance-reset">Restablecer</button>
    </div>
    <h2>Mi avatar</h2>
    <div class="appearance-stage">
      <div id="appearance-preview"></div>
      <span id="appearance-model"></span>
      <button type="button" id="try-cloth" disabled>Probar tela</button>
      <span class="turn" aria-hidden="true">↔ Girar</span>
    </div>
    <div id="appearance-options"></div>
    <button type="submit" class="primary">Guardar colores</button>
    <div role="status"></div>`
  dialog.querySelector('#open-models,#members').before(open,form)
  const find=s=>form.querySelector(s)
  const save=find('[type=submit]'),stage=find('#appearance-preview'),notice=find('[role=status]')
  const fields={}
  for (const key of ['cloth','skin']) {
    const name=key==='cloth'?'Ropa':'Piel'
    const field=document.createElement('fieldset')
    field.id='appearance-'+key
    field.innerHTML=`<legend>${name}</legend>
      <div class="swatches"></div>`
    const row=field.querySelector('.swatches')
    for (const [hex,label] of shades[key]) {
      const button=document.createElement('button')
      button.type='button'
      button.value=hex
      button.style.setProperty('--swatch',hex)
      button.title=label
      button.setAttribute('aria-label',label)
      button.onclick=()=>change(key,hex)
      row.append(button)
    }
    const custom=document.createElement('input')
    custom.type='color'
    custom.id=key+'-color'
    custom.title='Otro color de '+name.toLowerCase()
    custom.setAttribute('aria-label',custom.title)
    custom.oninput=()=>change(key,custom.value)
    row.append(custom)
    fields[key]={field,custom,buttons:[...row.querySelectorAll('button')]}
    find('#appearance-options').append(field)
  }
  let model,saved,draft,controller,draw
  const localKey=()=>lab.topic+':colors:'+identity.account+':'+(model||'basic')
  function load() {
    model=admin.modelFor(identity.account)
    let data
    try {data=JSON.parse(localStorage.getItem(localKey()))} catch {}
    saved=colorsFor(model,data)
  }
  function change(key,value) {
    if (model && key==='skin') return
    draft[key]=value
    notice.textContent=''
    render()
  }
  function render() {
    const fallback=model?'#252127':'#'+lab.defaultColor.toString(16).padStart(6,'0')
    for (const [key,{field,buttons,custom}] of Object.entries(fields)) {
      if (field.hidden) continue
      const color=draft[key] || (key==='skin'?baseSkin:fallback)
      custom.value=color
      for (const button of buttons) button.setAttribute('aria-pressed',String(button.value===color))
      custom.classList.toggle('selected',!buttons.some(b=>b.value===color))
      custom.style.setProperty('--swatch',color)
    }
    save.disabled=draft.cloth===saved.cloth && draft.skin===saved.skin
    find('#appearance-reset').disabled=!draft.cloth && !draft.skin
    draw?.(model?draft.cloth:draft.cloth || fallback,draft.skin)
  }
  async function show() {
    controller?.abort()
    controller=new AbortController()
    const {signal}=controller
    draw=null
    draft={...saved}
    const animal=characters.get(model)
    const skin=fields.skin.field
    skin.hidden=skin.disabled=!!model
    find('#appearance-model').textContent=(animal??visitor).name
    notice.textContent=''
    stage.textContent='Cargando avatar…'
    find('#try-cloth').disabled=true
    render()
    try {
      const {preview}=await import('./appearance-preview.js')
      if (signal.aborted) return
      const update=await preview(stage,animal,signal,find('#try-cloth'))
      if (signal.aborted) return
      draw=update
      render()
    } catch {
      if (!signal.aborted) {
        controller.abort()
        stage.textContent='Vista previa no disponible'
      }
    }
  }
  function close() {
    controller?.abort()
    controller=draw=null
    stage.replaceChildren()
    form.hidden=true
    dialog.classList.remove('appearance-open')
  }
  open.onclick=()=>{
    dialog.classList.add('appearance-open')
    form.hidden=false
    show()
    dialog.scrollTop=0
    find('#appearance-back').focus({preventScroll:true})
  }
  find('#appearance-back').onclick=()=>{close();open.focus()}
  find('#appearance-reset').onclick=()=>{
    draft=colorsFor(model)
    notice.textContent=''
    render()
  }
  form.onsubmit=e=>{
    e.preventDefault()
    if (save.disabled || form.hidden || admin.modelFor(identity.account)!==model) return
    saved=colorsFor(model,draft)
    try {
      if (saved.cloth || saved.skin) localStorage.setItem(localKey(),JSON.stringify(saved))
      else localStorage.removeItem(localKey())
      notice.textContent='Colores guardados. La sala ya puede verlos.'
    } catch {notice.textContent='Colores aplicados solo por esta sesión.'}
    lab.mesh.broadcast(lab.appearance.packet)
    render()
  }
  dialog.addEventListener('close',close)
  load()
  lab.appearance={
    get packet(){return {type:'colors',...saved}},
    refresh(){
      if (model===admin.modelFor(identity.account)) return
      load()
      lab.mesh.broadcast(this.packet)
      if (!form.hidden) show()
    },
    updateDefault(){if (!form.hidden && !model && !draft.cloth) render()}
  }
  const disconnect=lab.disconnect
  lab.disconnect=()=>{
    close()
    dialog.removeEventListener('close',close)
    open.remove()
    form.remove()
    lab.appearance=null
    disconnect()
  }
}
