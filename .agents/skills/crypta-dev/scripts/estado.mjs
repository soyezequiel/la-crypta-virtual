import {readFile, readdir} from 'node:fs/promises'
import {join} from 'node:path'
import {base, openStore, statuses} from '../../../../tools/director/store.mjs'

export const memoria = new URL('../../../memoria/', import.meta.url)
export const inventario = new URL('PENDIENTES.md', memoria)
export const origen = 'http://127.0.0.1:5196'

export async function sesion() {
  try {
    const url = (await readFile(join(base, 'sesion-local'), 'utf8')).trim()
    if (!/^http:\/\/127\.0\.0\.1:5196\/#director=[a-f0-9]{48}$/.test(url)) return false
    const res = await fetch(origen+'/notes', {method:'HEAD', redirect:'error',
      headers:{Authorization:'Bearer '+url.split('=')[1]}, signal:AbortSignal.timeout(3000)})
    return res.ok && res.headers.get('content-type')?.startsWith('application/json')
  } catch { return false }
}

// Solo lectura. openStore.all() crea la carpeta cuando falta.
export async function notas() {
  const store = openStore(process.env.DIRECTOR_TEST_ROOT || undefined)
  const ids = (await readdir(store.root)).filter(s=>/^\d{3,10}$/.test(s)).sort((a,b)=>a-b)
  const lista = []
  for (const id of ids) {
    try {
      const n = await store.get(id)
      if (n.id !== id || !statuses.includes(n.status) || !Array.isArray(n.events) || !n.events.length) throw Error()
      lista.push({id, estado:n.status, eventos:n.events.length})
    } catch { throw Error('No se pudo validar #'+id+'. Revisá su contexto local.') }
  }
  return lista
}

export function resumen(lista, todos=false) {
  const lineas = ['Total de notas · '+lista.length]
  for (const estado of statuses) {
    const ids = lista.filter(n=>n.estado===estado).map(n=>'#'+n.id)
    if (!ids.length) continue
    const detalle = todos || !['Aprobado','Para revisar'].includes(estado)
    lineas.push(estado+' ('+ids.length+')'+(detalle?' · '+ids.join(', '):''))
  }
  return lineas.join('\n')
}

export function filas(lista) {
  return lista.map(n=>'- #'+n.id+' · '+n.estado+' · '+n.eventos).join('\n')
}

export async function cambios(lista) {
  let anterior
  try { anterior = await readFile(inventario,'utf8') }
  catch (err) { if (err.code==='ENOENT') return {texto:'Sin inventario anterior.',ausentes:[]}; throw err }
  if (!anterior.startsWith('<!-- crypta-dev v1 -->')) throw Error('PENDIENTES.md tiene otro formato. Conservado.')
  const indice = texto=>new Map(Array.from(texto.matchAll(/^- #(\d+) · .+$/gm), m=>[m[1],m[0]]))
  const antes = indice(anterior), ahora = indice(filas(lista))
  const ausentes = [...antes.keys()].filter(id=>!ahora.has(id))
  const grupos = [
    ['Nuevas', [...ahora.keys()].filter(id=>!antes.has(id))],
    ['Con cambios', [...ahora.keys()].filter(id=>antes.has(id)&&antes.get(id)!==ahora.get(id))],
    ['Ausentes', ausentes]
  ]
  const texto=grupos.filter(([,ids])=>ids.length).map(([titulo,ids])=>titulo+' · #'+ids.join(', #')).join('\n')
  return {texto:texto||'Inventario al día.',ausentes,vigente:!texto}
}
