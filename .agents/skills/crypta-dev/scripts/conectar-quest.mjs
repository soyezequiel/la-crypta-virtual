import {execFileSync, spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as esperar} from 'node:timers/promises'
import {base} from '../../../../tools/director/store.mjs'
import {sesion} from './estado.mjs'

process.chdir(fileURLToPath(new URL('../../../../',import.meta.url)))
const flags=new Set(process.argv.slice(2))
const wifi=flags.has('--wifi')
const reiniciar=flags.has('--reiniciar')
const abrir=flags.has('--abrir')||reiniciar
const habilitar=flags.has('--habilitar-wifi')
const adb=process.env.DIRECTOR_ADB||[join(base,'platform-tools','adb.exe'),
  join(process.env.LOCALAPPDATA||'','Android','Sdk','platform-tools','adb.exe')].find(existsSync)||'adb'
const inicio='tools/director/start.mjs'
const opciones={encoding:'utf8',windowsHide:true,timeout:15000,stdio:['ignore','pipe','pipe']}
function ejecutar(...args) {
  try { return execFileSync(adb,args,opciones).trim() }
  catch { throw Error('Falló ADB. Comprobá la instalación, la autorización y el estado del visor.') }
}
const visor=(id,...args)=>ejecutar('-s',id,...args)
const inalambrico=id=>id.includes(':')||id.includes('_adb-tls-connect')
function dispositivos() {
  return ejecutar('devices','-l').split(/\r?\n/).filter(s=>/^\S+\s+device\s+.*model:\S*Quest/i.test(s)).map(s=>s.split(/\s/)[0])
}
function serie(id) {
  const valor=visor(id,'shell','getprop','ro.serialno')
  if(!valor||valor==='unknown') throw Error('No se pudo identificar el visor.')
  return valor
}
async function seleccionar() {
  const ids=dispositivos()
  if(!ids.length) throw Error('Sin Quest autorizada. Despertá el visor y revisá ADB.')
  if(new Set(ids.map(serie)).size!==1) throw Error('Hay más de una Quest. No se eligió un visor.')
  const cable=ids.find(id=>!inalambrico(id))
  const red=ids.find(inalambrico)
  if(!wifi) return cable||red
  if(red) return red
  if(!cable||!habilitar) throw Error('Sin enlace Wi-Fi activo. Usá el USB autorizado para restablecerlo.')
  const identidad=serie(cable)
  const ip=visor(cable,'shell','ip','-4','addr','show','wlan0').match(/\binet ((?:10|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.[\d.]+)\//)?.[1]
  if(!ip||ip.split('.').length!==4) throw Error('Falta una dirección privada de Wi-Fi en la Quest.')
  visor(cable,'tcpip','5555')
  await esperar(3000)
  const destino=ip+':5555'
  ejecutar('connect',destino)
  if(!dispositivos().includes(destino)||serie(destino)!==identidad) throw Error('No se confirmó la misma Quest por Wi-Fi.')
  return destino
}
async function preparar() {
  const activa=await sesion()
  if(activa&&reiniciar){
    execFileSync(process.execPath,[inicio,'--stop'],opciones)
    for(let n=0;n<40&&existsSync(join(base,'sesion-local'));n++) await esperar(250)
    if(existsSync(join(base,'sesion-local'))) throw Error('La sesión anterior sigue cerrándose.')
  }
  if(!activa||reiniciar) {
    const server=spawn(process.execPath,[inicio],{detached:true,windowsHide:true,stdio:'ignore'})
    server.unref()
    for(let n=0;n<180&&server.exitCode===null;n++) {
      if(await sesion()) return
      await esperar(500)
    }
    throw Error('No se verificó la sesión nueva. Revisá la compilación y el puerto local.')
  }
}
async function main() {
  if([...flags].some(x=>!['--wifi','--abrir','--reiniciar','--habilitar-wifi'].includes(x))||habilitar&&(!wifi||!abrir))
    throw Error('Usá [--wifi] [--abrir o --reiniciar]. --habilitar-wifi requiere apertura por Wi-Fi.')
  const id=await seleccionar()
  const identidad=serie(id)
  console.log('Quest autorizada por '+(inalambrico(id)?'Wi-Fi':'USB'))
  if(abrir) {
    await preparar()
    const disponibles=dispositivos()
    if(!disponibles.includes(id)||disponibles.some(d=>serie(d)!==identidad)) throw Error('Cambió la lista de visores.')
    // El lanzador conserva la clave y abre el enlace privado. Puede priorizar USB.
    execFileSync(process.execPath,[inicio,'--quest','--reuse'],opciones)
    for(let n=0;n<40&&existsSync(join(base,'conectar-quest'));n++) await esperar(250)
    await esperar(1200)
    if(existsSync(join(base,'conectar-quest'))) throw Error('El lanzador no atendió la solicitud.')
    const puerto='tcp:5196'
    const enlaces=visor(id,'reverse','--list').split(/\r?\n/)
    const existe=enlaces.some(s=>s.endsWith(' '+puerto+' '+puerto))
    // Solo hay que trasladar el vínculo si el lanzador pudo elegir otro transporte.
    if(existe&&disponibles.length>1) visor(id,'reverse','--remove',puerto)
    if(!existe||disponibles.length>1) visor(id,'reverse','--no-rebind',puerto,puerto)
    console.log('Se solicitó la apertura en el navegador del visor.')
  }
  if(!await sesion()) throw Error('Sin sesión autenticada en la PC.')
  const respuesta=visor(id,'shell',"(printf 'HEAD / HTTP/1.1\\r\\nHost: 127.0.0.1:5196\\r\\nConnection: close\\r\\n\\r\\n'; sleep 1) | nc -w 4 127.0.0.1 5196")
  if(!respuesta.startsWith('HTTP/1.1 200')) throw Error('La Quest no pudo leer el sitio local.')
  console.log('HTTP 200 desde la Quest. La prueba de red no verifica la entrada a VR.')
}
main().catch(err=>{console.error(err.code||err.message); process.exitCode=1})
