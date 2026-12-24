import {roomAudio} from '../src/room-audio.js'
import trims from '../src/sample-levels.json' with {type:'json'}
import cues from '../src/audio/effects.json' with {type:'json'}

const $=s=>document.querySelector(s)
const sets={
  Pisos:{wood:'Parquet',timber:'Escalera',tile:'Cerámica',concrete:'Cemento',stone:'Laja',grass:'Césped',rug:'Alfombra'},
  Salas:{garage:'Cochera',garden:'Jardín',bathA:'Baño',hall:'Hall',studio:'Estudio'},
  Dirección:{left:'Izquierda',right:'Derecha'}
}
const coords={garage:[1.4,8,0],garden:[4,28,1.36],bathA:[4,2.1,6.12],hall:[7,6,3.4],studio:[2,2,3.4]}
let ctx,decoded,voice,mode='Pisos',answer,selection,locked,score,tries,room,bus,pan,revision=0
function change(){
  mode=$('select').value
  score=tries=0
  next()
}
function next(){
  voice?.stop()
  revision++
  locked=false
  const keys=Object.keys(sets[mode])
  answer=keys[Math.floor(Math.random()*keys.length)]
  const key=mode==='Pisos'?answer:mode==='Salas'?'cupMetal':'resin'
  const variants=cues[key],index=mode==='Pisos'?Math.floor(Math.random()*variants.length):0
  selection={cue:variants[index],gain:10**((trims[key]?.[index]??0)/20)}
  $('#answers').replaceChildren()
  for(const [k,label] of Object.entries(sets[mode])){
    const button=document.createElement('button')
    button.textContent=label
    button.onclick=()=>{
      if(locked)return
      locked=true
      if(k===answer)score++
      tries++
      for(const option of $('#answers').children){
        option.disabled=true
        if(option.textContent===sets[mode][answer])option.classList.add('correct')
      }
      $('#feedback').textContent=(k===answer?'Acertaste. ':'Era '+sets[mode][answer]+'. ')+score+' de '+tries+' aciertos.'
      $('#next').hidden=false
      $('#next').textContent=tries===10?'Otra serie':'Siguiente'
    }
    $('#answers').append(button)
  }
  $('#answers').hidden=true
  $('#feedback').textContent={Pisos:'Reconocé el piso por el contacto de la suela.',Salas:'La misma taza en cinco habitaciones. Prestá atención a la cola del golpe.',Dirección:'Con auriculares, ubicá desde qué lado llegó el choque de billar.'}[mode]
  $('#play').textContent='▶  Escuchar'
  $('#next').hidden=true
  $('#counter').textContent='Prueba '+(tries+1)+' de 10'
}
async function play(){
  const current=++revision
  $('#play').disabled=true
  try{
    if(!ctx){
      ctx=new AudioContext()
      const output=ctx.createGain()
      output.gain.value=.32;output.connect(ctx.destination)
      const walker={camera:{position:{}},doors:{list:OPENINGS.map(([id,x,y,z,t])=>({parts:[{id,x,y,dx:0,dy:0}],floor:z,t})),revision:0}}
      const rooms=roomAudio(ctx,walker,output)
      room=key=>{
        const [x,y,z]=coords[key]
        Object.assign(walker.camera.position,{x,y})
        walker.level=(z+.4)*25
        rooms.update(ctx.currentTime)
      }
      room('garden')
      bus=output
      pan=ctx.createPanner();pan.panningModel='HRTF';pan.connect(bus)
    }
    await ctx.resume()
    decoded??=await ctx.decodeAudioData(Uint8Array.from(atob(BANK),c=>c.charCodeAt(0)).buffer)
    if(current!==revision)return
    voice?.stop()
    voice=ctx.createBufferSource()
    voice.buffer=decoded
    room(mode==='Salas'?answer:'garden')
    pan.positionX.value=answer==='left'?-.9:.9
    pan.positionZ.value=-.34
    const trim=ctx.createGain()
    trim.gain.value=selection.gain
    voice.connect(trim);trim.connect(mode==='Dirección'?pan:bus)
    voice.onended=event=>{event.target.disconnect();trim.disconnect()}
    voice.start(ctx.currentTime+.29,...selection.cue)
    $('#answers').hidden=false
    $('#play').textContent='▶  Repetir'
  }catch(e){$('#feedback').textContent='No se pudo reproducir. Abrí este archivo en Chrome o Edge.'}
  finally{$('#play').disabled=false}
}
$('#play').onclick=play
$('#next').onclick=()=>tries===10?change():next()
$('select').onchange=change
change()