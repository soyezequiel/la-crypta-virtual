import {rolldown} from 'rolldown'
import {readFile,writeFile} from 'node:fs/promises'
import {visitor} from '../src/multiplayer/avatars/visitor.js'
import tiger from '../src/multiplayer/avatars/characters/tigre.js'
const basic=process.argv.includes('--basic')
const file=basic?'Generico':'Tigre'
const {model:name,asset}=basic?visitor:tiger
const bundle=await rolldown({input:'tools/tiger-viewer.js'})
const {output}=await bundle.generate({format:'es',minify:true})
const glb=await readFile(new URL(asset))
const license=await readFile('node_modules/three/LICENSE','utf8')
await writeFile('../Personajes/'+file+'/Visor-'+file+'.html',`<!doctype html>
<html lang="es-AR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name} · La Crypta</title>
<!-- ${license} -->
<style>
*{box-sizing:border-box}
body{margin:0;background:radial-gradient(ellipse at 51% 42%,#f3ede4 0%,#d9d4cc 55%,#b2afa9);color:#1d1b19;font:500 14px system-ui;overflow:hidden}
canvas{touch-action:none;cursor:grab;display:block}canvas:active{cursor:grabbing}
header{position:fixed;top:5%;left:4%;pointer-events:none}
header small{display:flex;gap:9px;align-items:center;font-size:11px;font-weight:850;letter-spacing:2px}
header small:before{content:"";width:12px;height:12px;background:#ff6600;clip-path:polygon(0 0,100% 0,0 100%)}
h1{font-size:clamp(34px,6vw,96px);letter-spacing:-.075em;margin:.04em 0;line-height:1.1}
footer{position:fixed;bottom:max(16px,3vh);width:100%;text-align:center;pointer-events:none}
nav{display:inline-flex;align-items:center;justify-content:center;gap:4px;pointer-events:auto;flex-wrap:wrap;background:#201f1ded;padding:6px;border-radius:25px;box-shadow:0 4px 14px #22110425}
button{cursor:pointer;border:0;border-radius:23px;padding:12px 17px;color:white;background:transparent;font:650 14px system-ui}
button:hover{background:#ffffff25}button[aria-pressed=true]{background:#ff7827;color:#170c04}
#mic{background:#f4eee6;color:#1d1b19}
#mic[aria-pressed=true]{background:#ff7827}
#hint{font-size:13px;margin-bottom:10px;background:#f4eee6e3;width:fit-content;max-width:95%;margin-inline:auto;padding:4px 10px;border-radius:12px}
.meter{background:#28221e28;height:4px;width:100%;margin-top:12px}
#level{height:100%;background:#f60;transform-origin:left;transform:scaleX(0)}
@media(max-width:650px),(max-height:560px){
header{top:14px;left:16px}header small{font-size:9px}h1{font-size:29px}
nav{max-width:98%;padding:4px;gap:1px}button{font-size:12px;padding:10px 9px}
#hint{font-size:11px;padding:0 8px}footer{bottom:8px}}
</style>
<body><div id="stage"></div>
<header><small>LA CRYPTA</small><h1>${name}</h1><div class="meter"><div id="level"></div></div></header>
<footer><div id="hint" role="status">Arrastrá para girar · Mové el puntero para guiar la mirada</div>
<nav><button id="home">Frente</button><button id="face" aria-pressed="false">Primer plano</button>${basic?'<button id="color">Color</button>':''}<button id="walk" aria-pressed="false">Caminar</button><button id="cloth">Probar tela</button><button id="demo" aria-pressed="false">Simular voz</button><button id="mic" aria-pressed="false">Usar micrófono</button></nav></footer>
<script type="application/octet-stream" id="glb">${glb.toString('base64')}</script>
<script type="module">${output[0].code.replaceAll('</script','<\\/script')}</script></body></html>`)
await bundle.close()
