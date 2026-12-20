import {chromium} from 'playwright'
import fs from 'node:fs'
const update=process.argv.includes('--changes')
const output=update?'review/Detalles.pdf':'review/Recorrido.pdf'
const shots=update?[
 [14,'La laptop de la mesa de vidrio','Estudio'],
 ['video','Intro de la CC en la pantalla','Estudio · Reproducción'],
 [2,'Los herrajes entre las sillas','Comedor'],
 [19,'Detalle de la tapa y el tomacorriente','Comedor · Parquet'],
 [1,'El vano del pasillo','Anexo del frente'],
 [6,'El portón esmaltado','Cochera'],
 [5,'El césped junto a la escalera','Frente'],
 [11,'El zócalo bajo la ventana','Patio'],
 [12,'El acceso al jardín','Comedor'],
 [13,'El ventanal de la cafetería','Comedor'],
 [8,'La bandera en la terraza','Jardín'],
 [18,'Bandera de Gadsden','Terraza · Detalle'],
 [9,'El neón y la leña','Jardín'],
 [16,'El isotipo entre las hojas','Jardín · Noche'],
 [4,'El brasero','Jardín'],
 [15,'Las brasas al anochecer','Jardín · Noche']
]:[
 [6,'Portón de calle','Vereda'],
 [11,'La fachada','Frente'],
 [10,'El isotipo y el vitral','Frente · Noche'],
 [7,'Escalinata de calle','Acceso principal'],
 [13,'Baranda de hierro','Acceso principal · Noche'],
 [1,'Portal de roble','Piso 1'],
 [8,'Zaguán','Piso 1'],
 [2,'Muro de firmas','Piso 1'],
 [14,'Puerta lateral','Entrada de la cochera'],
 [9,'El paso al anexo','Planta baja'],
 [5,'Lavadero','Planta baja'],
 [4,'Patio bajo','Planta baja'],
 [3,'El mural y el escenario','Jardín'],
 [12,'Las guirnaldas','Jardín · Noche']
]
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 await page.setContent(`<!DOCTYPE html><html lang="es"><meta charset="utf-8"><title>La Crypta · Buenos Aires</title>
 <style>
 @page{size:1440px 948px;margin:0}
 *{box-sizing:border-box}body{margin:0;background:#191715;color:#fff7e7}
 section{break-inside:avoid;height:948px}
 img{display:block;width:1440px;height:810px}
 footer{display:flex;align-items:center;justify-content:space-between;height:138px;padding:0 52px}
 small,b{font:600 16px Consolas,monospace;letter-spacing:2.4px;text-transform:uppercase;color:#ffd18e}
 h1{font:normal 43px Georgia,serif;margin:7px 0 0}aside{text-align:right;font:700 29px Arial,sans-serif}
 b{display:block;margin-top:9px;color:#cfc0ad;font-size:14px}</style>
 ${shots.map(([id,title,place],i)=>`<section><img src="data:image/jpeg;base64,${fs.readFileSync('review/'+(typeof id==='string'?id:(update?'new-':'upper-ref')+id)+'.jpg').toString('base64')}"><footer><div><small>${String(i+1).padStart(2,'0')} / ${shots.length} &nbsp; · &nbsp; ${place}</small><h1>${title}</h1></div><aside>la crypta<b>Buenos Aires &nbsp; · &nbsp; Recorrido 3D</b></aside></footer></section>`).join('')}</html>`)
 await page.pdf({path:output,preferCSSPageSize:true,printBackground:true})
 const bytes=fs.readFileSync(output)
 const pages=bytes.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length
 if(pages!==shots.length)throw Error('Páginas '+pages)
 console.log('PDF',pages,bytes.length)
}finally{await browser.close()}
