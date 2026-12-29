import {samples,voiceBudget} from '../samples.js'
import cues from '../audio/avisos.json'
import {characters} from './characters.js'

const key='crypta.audio.visit'
// The short cue identifies the action. Keep the animal near its recorded
// pitch, and let the full call play on entry or exit.
const events={
  join:['Entrada',1],
  leave:['Salida',.975],
  mute:['Silenciar micrófono'],
  unmute:['Activar micrófono'],
  chat:['Mensaje cercano']
}

// The big cats and primates were much louder than the bird calls.
const callLevel={tigre:.75,gorila:.8,pantera:.8,oso:.82,avestruz:.9,vaca:.88,
  aguila:1.08,colibri:1.06,escorpion:1.19}

function animalCue(rate,duration) {
  const length=duration/rate
  return {rate,length,delay:.045,fadeIn:.006,fadeOut:Math.min(.11,length*.17)}
}

// A signed animal role can exist without a custom 3D avatar.
export function soundModel(admin,account) {
  return admin.modelFor(account) || admin.animal(account)?.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
}

// Mounted once with the settings panel, independently of microphone access.
export function visitSounds(sound) {
  const panel=document.createElement('details')
  panel.id='visitSounds'
  panel.innerHTML=`<summary>Sonidos multijugador</summary>
    <label><input type="checkbox" name="enabled" checked> Activar avisos</label>
    <fieldset>
      <label>Volumen <output for="visitVolume"></output>
        <input id="visitVolume" type="range" min="0" max="100" value="35">
      </label>
      <label>Probar con
        <select><option value="">Visitante</option></select>
      </label>
      <small>El animal solo suena al entrar y salir de la casa.</small>
    </fieldset>`
  document.querySelector('#microphone').after(panel)
  const enabled=panel.querySelector('[name=enabled]'), group=panel.querySelector('fieldset')
  const volume=panel.querySelector('input[type=range]'), output=panel.querySelector('output')
  const preview=panel.querySelector('select')
  for (const {id,name} of characters.values()) preview.add(new Option(name,id))
  const options={enabled}
  for (const [event,[label]] of Object.entries(events)) {
    const row=document.createElement('div')
    row.innerHTML=`<label><input type="checkbox" name="${event}" checked> ${label}</label>
      <button type="button" aria-label="Probar sonido de ${label.toLowerCase()}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>
      </button>`
    options[event]=row.querySelector('input')
    row.querySelector('button').onclick=()=>{
      sound.enable()
      stop()
      play(event,preview.value,true)
    }
    group.append(row)
  }
  let bank,bus
  const active=new Set()
  function stop() {
    for (const cancel of active) cancel()
    active.clear()
  }
  function prepare() {
    const audio=sound.audio
    if (!audio || bank || !enabled.checked || !+volume.value) return
    bus=audio.ctx.createGain()
    bus.connect(audio.master)
    bus.gain.value=+volume.value/100
    bank=samples(audio.ctx,new URL('../audio/avisos.mp3',import.meta.url),cues,
      {budget:voiceBudget(6),maxLate:1.5})
  }
  function play(event,model,testing=false) {
    if (document.hidden || !enabled.checked || !+volume.value || !testing && !options[event].checked) return
    prepare()
    if (!bank) return
    function emit(id,level,opts) {
      const cancel=bank.play(id,bus,level,{...opts,end:()=>active.delete(cancel)})
      active.add(cancel)
    }
    const rate=events[event][1]
    const animal=rate && characters.has(model) && Object.hasOwn(cues,model)
    emit(event,animal ? .23 : .8)
    if (animal) {
      const duration=cues[model][0][1]
      emit(model,callLevel[model]??1,animalCue(rate,duration))
    }
  }
  function apply() {
    group.disabled=!enabled.checked
    output.value=volume.value+'%'
    volume.setAttribute('aria-valuetext',output.value)
    prepare()
    if (bus) bus.gain.setTargetAtTime(+volume.value/100,bus.context.currentTime,.01)
    if (!enabled.checked || !+volume.value) stop()
  }
  function save() {
    apply()
    const settings={volume:+volume.value}
    for (const [id,input] of Object.entries(options)) settings[id]=input.checked
    try {localStorage.setItem(key,JSON.stringify(settings))} catch {}
  }
  try {
    const saved=JSON.parse(localStorage.getItem(key))
    if (Number.isFinite(saved?.volume)) volume.value=saved.volume
    for (const [id,input] of Object.entries(options)) {
      if (typeof saved?.[id]==='boolean') input.checked=saved[id]
    }
  } catch {}
  apply()
  panel.oninput=e=>{if (e.target!==preview) save()}
  document.querySelector('#reset').addEventListener('click',()=>{
    for (const input of Object.values(options)) input.checked=input.defaultChecked
    preview.value=''
    save()
  })
  return {play,stop}
}
