import {readFileSync,writeFileSync} from 'node:fs'
import {rolldown} from 'rolldown'
import {Doors} from '../src/doors.js'

const build=await rolldown({input:'tools/sonora-listen.js'})
const {output}=await build.generate({format:'iife',minify:true})
await build.close()
const {openings}=JSON.parse(readFileSync('public/house.json'))
const points=new Doors([],openings).list.map(({parts:[p],floor,t})=>[p.id,p.x,p.y,floor,t])
const bank=readFileSync('src/audio/effects.mp3').toString('base64')
const logo=readFileSync('public/arch.svg','utf8').replace(/^[^<]*/,'')
writeFileSync('docs/sonora/Escucha.html',`<!doctype html><html lang="es-AR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>La Crypta · Escucha a ciegas</title>
<style>
*{box-sizing:border-box}body{background:#14120e;color:#fff7e9;font:17px/1.55 Arial,sans-serif;margin:6vh auto;padding:0 6%;max-width:850px}header{display:flex;align-items:center;gap:12px;font-size:24px;border-bottom:1px solid #57493d;padding-bottom:20px}svg{width:29px}h1{font:normal 40px Georgia;margin:30px 0 10px}p{color:#e5d8c9;min-height:54px}button,select{font:inherit;background:#211d17;border:1px solid #72604b;border-radius:8px;color:inherit;padding:11px 18px;cursor:pointer;margin:5px 6px 5px 0}select{margin-right:22px}button:hover:not(:disabled),select:hover{border-color:#ffd49f}#play,button.correct{background:#ffcd90;color:#21190e}button:disabled{cursor:default}button:focus-visible,select:focus-visible{outline:3px solid #e6bc82;outline-offset:3px}#answers{margin-top:20px}footer{margin:38px 0 22px;border-top:1px solid #57493d;padding-top:20px;font-size:14px;color:#dbcfbe}#counter{font-size:15px;color:#ffd49f}
</style>
<header>${logo}<b>la crypta</b></header><h1>Escucha a ciegas</h1>
<select aria-label="Serie"><option>Pisos</option><option>Salas</option><option>Dirección</option></select><span id="counter"></span>
<p id="feedback" role="status"></p><button id="play"></button><button hidden id="next"></button><div id="answers" hidden></div>
<footer>Probá las tres series con auriculares a volumen moderado. Cada serie tiene diez intentos. Podés repetir el sonido antes de elegir. La prueba usa muestras reales del recorrido y la acústica de la aplicación. Funciona sin conexión y el puntaje queda en esta página.</footer>
<script>const OPENINGS=${JSON.stringify(points)},BANK='${bank}';${output[0].code}</script></html>`)