// Local-only comparison. Leave the photographs in the user's folder.
// Run after node tools/villa-views.mjs final. No HTTP server required.
import {existsSync,mkdirSync,readdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {homedir} from 'node:os'
const root=process.argv[2]||join(homedir(),'OneDrive','Documentos','Skydive','La Crypta - referencias')
const out='work/villa30/'
const images=readdirSync(root)
const items=[
  ['1358','Frente de La Crypta','Portones, balcón y encuentro con las dos medianeras. La fachada original conserva su escala.'],
  ['1358','Hacia Teodoro García','Reja del jardín elevado, torre blanca, canteros y adoquines.'],
  ['1385','Cruce con Zabala','Tapia, rejas, acceso a la Torre Universitaria y mástiles.'],
  ['1385','Hacia La Crypta','Balcones, cocheras, conos y portones sobre la vereda par.'],
  ['1318','Cruce con Teodoro García','Ochava roja y blanca, PARE y cambio de eje al otro lado de la bocacalle.'],
  ['1318','Hacia Zabala','Torre de ladrillo sobre columnas, reja negra y jardín.'],
  ['1347','Perfil de las torres','Cuerpos escalonados, ventanas laterales y alturas relativas.'],
  ['1347','Acceso y vereda','Cantero de ladrillo, cochera, pickup blanca y árbol de tronco doble.']
].map(([address,title,note],index)=>{
  const id=String(index+1).padStart(2,'0')
  const file=images.find(f=>f.startsWith(id+'_')&&f.endsWith('.png'))
  if(!file)throw Error('Falta la referencia '+id)
  return {address,title,note,id,src:pathToFileURL(join(root,file)).href}
})
mkdirSync(out,{recursive:true})
// The extra clipboard image is kept in the ignored work directory only.
const detail='referencia-1365.png'
if(existsSync(out+detail)&&existsSync(out+'final/1365.jpg')){
  items.push({id:'09',address:'1356',title:'Frente de Villanueva 1365',
    note:'Vista desde la posición rotulada 1356. El vestíbulo y los detalles ocultos son aproximados.',
    src:detail,render:'1365'})
}
writeFileSync(out+'comparar.html',`<!doctype html>
<html lang="es-AR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Villanueva · Referencias y escena 3D</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#131413;color:#f7f4e9;font:15px/1.5 system-ui,sans-serif}
main{max-width:1660px;margin:auto;padding:20px 3vw}header,nav,footer,section{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
small{letter-spacing:.15em;font-size:11px;font-weight:650;color:#ffb14a}h1{font-size:clamp(22px,2.4vw,40px);line-height:1.2;letter-spacing:-.04em;margin:.15em 0 .43em}
button{background:#272a27;color:#fafafa;border:1px solid #484942;padding:9px 16px;border-radius:7px;font:inherit;cursor:pointer}button[aria-pressed=true]{color:#12120e;background:#ffb14a;border-color:#ffb14a}
button:hover{border-color:#ebdaca}button:focus-visible,input:focus-visible{outline:2px solid white;outline-offset:3px}
figure{position:relative;overflow:hidden;margin:8px 0 12px;aspect-ratio:2.133;background:#242522;--part:50%}
img{width:100%;height:100%;object-fit:cover;display:block}
#ref{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--part)) 0 0)}
#ref.top{height:116%;top:-16%;object-fit:fill}
#handle{position:absolute;top:0;bottom:0;left:var(--part);width:2px;background:#fff;box-shadow:0 0 5px #000}
#handle:after{content:'↔';position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);color:#151515;background:white;border-radius:50%;width:38px;height:38px;text-align:center;line-height:35px;font-size:24px;}
input{margin:0;position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize}
figure:focus-within{outline:2px solid #ffb14a}p{margin:3px 0;color:#c3c4bc}
nav{margin-top:16px;display:grid;grid-template-columns:repeat(${items.length},1fr);gap:9px}
nav button{position:relative;padding:0;overflow:hidden;aspect-ratio:1.7;border:2px solid transparent;opacity:.68}
nav button[aria-pressed=true]{border-color:#ffb14a;opacity:1}
nav span{position:absolute;left:3px;bottom:3px;font-size:11px;color:white;padding:2px 5px;border-radius:4px;background:#000b}
footer{margin-top:15px;font-size:12px;color:#a7a89f}a{color:inherit}
@media(max-width:800px){nav{grid-template-columns:repeat(4,1fr)}main{padding:13px}button{font-size:13px;padding:8px 12px}section{gap:6px}p{font-size:13px}}
</style>
<main>
<header><div><small id="address"></small><h1></h1></div><section><button data-pos="100">Referencia</button><button data-pos="50">Comparar</button><button data-pos="0">Escena 3D</button></section></header>
<figure><img id="model" alt="Render de la cuadra"><img id="ref" alt="Referencia de Google Street View"><div id="handle"></div><input type="range" min="0" max="100" value="50" aria-label="Proporción visible de la referencia"></figure>
<section><p id="note"></p><p>Arrastrá el divisor o usá las teclas 1 a ${items.length}.</p></section>
<nav aria-label="Vistas"></nav>
<footer><span>Google Street View · junio de 2024 · capturas aportadas. Cámara 3D aproximada. Uso local.</span><a id="open" target="_blank" rel="noopener">Abrir referencia completa ↗</a><a id="render" target="_blank" rel="noopener">Abrir render ↗</a></footer>
</main>
<script>
const shots=${JSON.stringify(items).replaceAll('<','\\u003c')},find=s=>document.querySelector(s),slider=find('input')
function position(n){
 slider.value=n
 find('figure').style.setProperty('--part',n+'%')
 find('#handle').hidden=n==0||n==100
 for(const b of document.querySelectorAll('[data-pos]'))b.setAttribute('aria-pressed',b.dataset.pos==n)
}
slider.oninput=()=>position(slider.value)
for(const b of document.querySelectorAll('[data-pos]'))b.onclick=()=>position(b.dataset.pos)
function show(i){
 const s=shots[i]
 if(!s)return
 find('h1').textContent=s.title
 find('#address').textContent='LA CRYPTA    /    VILLANUEVA '+s.address+'    /    '+s.id+' DE 0'+shots.length
 find('#note').textContent=s.note
 find('#model').src=find('#render').href='final/'+(s.render||s.id)+'.jpg'
 find('#ref').src=find('#open').href=s.src
 find('figure').style.aspectRatio=s.render?'1480 / 900':'1536 / 720'
 find('#ref').className=(i===6||i===7)?'top':''
 document.querySelectorAll('nav button').forEach((b,k)=>b.setAttribute('aria-pressed',i===k))
 location.hash=s.id
}
shots.forEach((s,i)=>{
 const b=document.createElement('button')
 b.innerHTML='<img alt="" src="final/'+(s.render||s.id)+'.jpg"><span>'+s.id+'</span>'
 b.setAttribute('aria-label',s.title)
 b.onclick=()=>show(i)
 find('nav').append(b)
})
document.onkeydown=e=>{if(/^[1-9]$/.test(e.key))show(+e.key-1)}
window.onhashchange=()=>show(Number(location.hash.slice(1))-1)
position(50)
show((Number(location.hash.slice(1))||1)-1)
</script></html>`)

