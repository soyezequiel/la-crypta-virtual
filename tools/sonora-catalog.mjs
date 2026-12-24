// Standalone audition sheet. Never loaded by the game.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const doc='docs/sonora/'
const json=p=>JSON.parse(readFileSync(p+'.json','utf8'))
const cuts=json(doc+'cortes')
const names={
 effects:'Casa y objetos',outdoors:'Ambientes continuos',barrio:'Villanueva',machines:'Lavadero y metegol',music:'Música',ensemble:'Tarima por capas',instrument:'Casa · instrumento'
}
const labels={
 woodVoice:'Madera · impulso',glassVoice:'Cristal · hallazgo',bronzeVoice:'Bronce · activación',windVoice:'Aire · paso abierto',stairVoice:'Arco · escalera',
 wood:'Parquet',timber:'Escalera de madera',tile:'Cerámica',concrete:'Cemento',rug:'Alfombra',grass:'Césped',stone:'Lajas',land:'Caída',creak:'Peldaño',relief:'Descarga del peldaño',frame:'Resonancia del marco',cabinet:'Cristalero',
 close:'Puerta de madera',pane:'Vibración del vidrio',iron:'Hierro',gateClose:'Portón',hinge:'Bisagra',handle:'Picaporte',latch:'Pestillo',cupWood:'Porcelana sobre madera',cupMetal:'Porcelana sobre metal',cupGlass:'Porcelana sobre vidrio',slosh:'Líquido en movimiento',sip:'Sorbo',drop:'Goteo',water:'Llenado',relay:'Relé',steam:'Vapor',valve:'Válvula',bubble:'Burbuja',chairScrape:'Roce de silla',jarWood:'Frasco sobre madera',switch:'Interruptor',neon:'Neón',device:'Dispositivo',log:'Leña',spark:'Chispa',key:'Cerradura',stop:'Tope',caster:'Ruedas',candleLid:'Tapa de vela',chairMetal:'Silla de metal',cloth:'Paño de billar',glassClose:'Puerta de vidrio',chairSlide:'Deslizamiento de silla',chairWood:'Silla de madera',wax:'Cera',candleGlass:'Vela de vidrio',jarGlass:'Frasco sobre vidrio',jarSoft:'Frasco sobre tela',jarMetal:'Frasco sobre metal',shard:'Fragmento',shatter:'Rotura',cue:'Taco de billar',resin:'Choque de bolas',rail:'Banda',pocket:'Tronera',porcelain:'Porcelana',impact:'Impacto',brew:'Cafetera',ready:'Café listo',paid:'Pago',marker:'Marcador',embers:'Brasas',
 air:'Aire',street:'Tránsito lejano',fire:'Fuego',flame:'Llama',car:'Auto de paso',motor:'Arranque',canopy:'Aves',insect:'Insectos',neighbor:'Vecinos',leaves:'Hojas',flag:'Bandera',bar:'Barra de metegol',buffer:'Tope de goma',kick:'Patada',return:'Retorno de pelota',lock:'Bloqueo del tambor',wash:'Lavado',spin:'Centrifugado',floor:'Transmisión al piso',brake:'Frenado',stage:'Tarima · base',night:'Jardín nocturno',obelisk:'Obelisco',coin:'Moneda',discover:'Descubrimiento',still:'Quietud',transition:'Cambio de luz',mallets:'Tarima · madera',bow:'Tarima · arco'
}
const data={},prompts={}
for(const file of ['barrio','casa','musica','juegos','detalles','instrumento'])Object.assign(prompts,json(doc+file))
for(const [bank,entries] of Object.entries(cuts)){
 const index=json('src/audio/'+bank)
 for(const [key,items] of Object.entries(entries)){
   assert(labels[key]&&index[key].length===items.length)
 }
 data[bank]={index,mp3:readFileSync('src/audio/'+bank+'.mp3').toString('base64')}
}
writeFileSync(doc+'Catalogo.html',`<!doctype html><html lang="es-AR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Archivo sonoro · La Crypta</title>
<style>
*{box-sizing:border-box}body{max-width:970px;margin:auto;padding:4vh 5% 20vh;color:#fbf3df;background:#15120e;font:16px/1.5 system-ui}h1{font:42px Georgia;margin:10px 0}small,code{color:#d5bda2}b{color:#ffce93}header{position:sticky;top:0;background:#15120efa;padding:12px 0;border-bottom:1px solid #654831}input,select,button{border:1px solid #73573d;border-radius:6px;background:#242019;color:inherit;cursor:pointer;min-height:42px;padding:6px 12px;font:inherit}button:hover,button.active{background:#ffce93;color:#171310}input,select{max-width:100%;margin:3px 0}section{border-bottom:1px solid #392f26;padding:14px 0;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px}div{display:flex;gap:6px;flex-wrap:wrap}summary{cursor:pointer;color:#ffce93}details{max-height:22vh;overflow:auto}p{margin:8px 0}#status{font-size:14px}#count{float:right}button{min-width:43px}
</style><b>LA CRYPTA　/　BUENOS AIRES</b><h1>Archivo sonoro</h1><p>Cada botón reproduce una toma aislada del juego. Empezá con volumen moderado. Para escuchar la respuesta de las salas, abrí Escucha.html.</p>
<header><select aria-label="Banco"><option value="">Todos los bancos</option></select> <input type="search" placeholder="Buscar un sonido" aria-label="Buscar"> <button id="stop">Detener</button><p id="status" role="status">Elegí una toma.</p><details hidden><summary>Dirección de la toma</summary><p id="prompt"></p></details></header>
<p><small id="count"></small><b>Variantes</b></p><main></main>
<script>
const {names,data,prompts,cuts,labels}=${JSON.stringify({names,data,prompts,cuts,labels}).replaceAll('<','\\u003c')}
const $=s=>document.querySelector(s),decoded={}
let ctx,output,voice,request=0
function stop(){
 request++
 voice?.stop()
 document.querySelector('.active')?.classList.remove('active')
}
async function play(bank,key,i,button){
 stop()
 const id=request
 const [src,a,b]=cuts[bank][key][i],prompt=prompts[src]
 const [offset,duration]=data[bank].index[key][i]
 $('#status').textContent=labels[key]+' · '+(i+1)+' / '+cuts[bank][key].length+' · '+duration.toFixed(2)+' s · '+src+' ('+a.toFixed(2)+'–'+b.toFixed(2)+' s)'
 $('details').hidden=false
 $('#prompt').textContent=prompt?[prompt.caption.description,...prompt.sections.filter(s=>s.end>a&&s.start<b).map(s=>s.description),'Seed '+prompt.seed].join(' '):'Grabación de Sound de la biblioteca anterior.'
 try{
  if(!ctx){ctx=new AudioContext();output=ctx.createGain();output.gain.value=.35;output.connect(ctx.destination)}
  await ctx.resume()
  decoded[bank]??=ctx.decodeAudioData(Uint8Array.from(atob(data[bank].mp3),c=>c.charCodeAt(0)).buffer)
  const buffer=await decoded[bank]
  if(id!==request)return
  button.classList.add('active')
  voice=ctx.createBufferSource();voice.buffer=buffer;voice.connect(output)
  voice.onended=e=>{e.target.disconnect();if(request===id)button.classList.remove('active')}
  voice.start(0,offset,duration)
 }catch{delete decoded[bank];$('#status').textContent='Este navegador no pudo decodificar el audio.'}
}
const simple=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
function list(){
 $('main').replaceChildren()
 let count=0
 for(const [bank,items] of Object.entries(cuts)){
  if($('select').value&&$('select').value!==bank)continue
  for(const [key,choices] of Object.entries(items)){
   if(!simple(labels[key]+' '+key+' '+names[bank]).includes(simple($('input').value.trim())))continue
   const row=document.createElement('section'),group=document.createElement('div')
   row.innerHTML='<span>'+labels[key]+'<br><small>'+names[bank]+' · '+key+'</small></span>'
   choices.forEach((_,i)=>{
    const b=document.createElement('button')
    b.textContent='▶ '+(i+1);b.ariaLabel=labels[key]+' '+(i+1)
    b.onclick=()=>play(bank,key,i,b);group.append(b);count++
   })
   row.append(group);$('main').append(row)
  }
 }
 $('#count').textContent=count+' tomas'
}
for(const [key,name] of Object.entries(names))$('select').add(new Option(name,key))
$('input').oninput=$('select').onchange=list
$('#stop').onclick=stop
list()
</script></html>`)
