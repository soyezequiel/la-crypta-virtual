import {chromium} from 'playwright'
import fs from 'node:fs'
const photo=file=>'data:image/jpeg;base64,'+fs.readFileSync(file).toString('base64')
const frames='../Taller/Recorrido/Control'
const pairs=[
 [74.1,5,'El salón y el arco','En el video había un banco y una pantalla. El recorrido web usa el montaje con billar de la escena 10. El arco, la boiserie y el desnivel se conservan.'],
 [104.9,10,'La escalera de madera','El paño de rombos y el pasamanos ubican el giro. El ojo de la cámara web queda a 1,56 m del piso y se adapta a cada peldaño. La toma original mira desde más abajo.'],
 [114.7,12,'La oficina','La luz del balcón se refleja en el parquet entre los escritorios. Se redujo el relleno cálido y el brillo del plafón. Las hojas de la puerta quedan abiertas para salir a la terraza.'],
 [175.9,13,'El jardín desde el balcón','La grava, los asientos, la mesa y el sendero siguen la revisión 15. El perfil del barrio y las copas de los árboles son aproximados.'],
 [220.4,20,'La escalera de servicio','El óculo ilumina el giro hacia la planta baja. Se redujo la iluminación del hueco para recuperar el contraste del video. Se mantuvo suficiente luz para orientarse.'],
 [288.5,27,'El lavadero','La salida al patio se refleja en el damero. Se enfrió la luz de las paredes y se ajustó el brillo del piso junto a las dos piletas.'],
 [295.5,29,'La salida al jardín','La cámara se ubica delante de los escalones. Se conservan el muro, la malla y los bancales de la derecha. El metegol se ve al girar hacia la derecha.']
]
let html=`<!doctype html><meta charset="utf-8"><style>
@page{size:1280px 810px;margin:0}*{box-sizing:border-box}
body{margin:0;background:#161513;font-family:Arial;color:#fdf7ea}
section{width:1280px;height:809px;break-after:page;padding:44px 48px;overflow:hidden}
section:last-child{break-after:auto}
header,small{font:600 15px 'Courier New';letter-spacing:1.6px;color:#e1b67f;text-transform:uppercase}
header{display:flex;justify-content:space-between;align-items:baseline}
h1{font:52px Georgia;margin:22px 0}
p{font:21px/1.4 Arial;color:#efe8d9;max-width:1140px;margin:19px 0 0}
.row{display:grid;grid-template-columns:435px 725px;gap:24px}
img{width:100%;height:435px;display:block;object-fit:cover;margin-bottom:15px}
.wide{grid-template-columns:580px 580px}.wide img{height:350px}
.cover{padding:0;background-size:cover;display:flex;align-items:flex-end}
.cover div{width:100%;background:linear-gradient(transparent,rgba(12,9,5,.94));padding:165px 48px 42px}
.cover h1{font-size:75px;margin:10px 0}
</style>
<section class="cover" style="background-image:url(${photo('review/view4.jpg')})"><div>
<small>Buenos Aires &nbsp; / &nbsp; Recorrido en Three.js</small><h1>La Crypta</h1>
<p>Comparación con el video de Meta Quest 3 &nbsp; · &nbsp; Modelo de Blender, revisión 15</p></div></section>`
for(const [i,[time,v,title,desc]] of pairs.entries()){
 const stamp=Math.floor(time/60)+' min '+Math.floor(time%60)+' s'
 html+=`<section><header>La Crypta &nbsp; / &nbsp; Recorrido real y reconstrucción <span>0${i+2} &nbsp; / &nbsp; 09</span></header>
 <h1>${title}</h1><div class="row"><div><img src="${photo(frames+'/t'+time+'.jpg')}"><small>Meta Quest 3 &nbsp; · &nbsp; ${stamp}</small></div>
 <div><img src="${photo('review/view'+v+'.jpg')}"><small>Chrome &nbsp; · &nbsp; Vista ${v}</small></div></div><p>${desc}</p></section>`
}
html+=`<section><header>La Crypta &nbsp; / &nbsp; Revisión de luz <span>09 &nbsp; / &nbsp; 09</span></header>
<h1>El contrafrente</h1><div class="row wide"><div><img src="${photo('review/initial-garden.jpg')}"><small>Primera prueba en Chrome</small></div>
<div><img src="${photo('review/view46.jpg')}"><small>Versión final en Chrome</small></div></div>
<p>Se redujo la bruma exterior y se recuperaron el césped y las plantas que quedaban bajo la superficie. El sol entra por el frente de la casa y deja el jardín en sombra parcial.</p>
<p>El mapa de luz final se calculó con Cycles y OptiX en una RTX 3080 Ti a 192 muestras. La exposición, la dispersión en el aire y los reflejos responden al movimiento de la cámara.</p></section>`
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 await page.setContent(html)
 await page.pdf({path:'review/Comparacion.pdf',printBackground:true,preferCSSPageSize:true})
}finally{await browser.close()}
