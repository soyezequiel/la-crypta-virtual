import {writeFile, rename, unlink} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {inventario, memoria, notas, resumen, filas, cambios} from './estado.mjs'

async function guardar() {
  if (process.env.DIRECTOR_TEST_ROOT) throw Error('Almacén de prueba. Se conserva el inventario personal.')
  const lista = await notas()
  const {texto,ausentes,vigente} = await cambios(lista)
  console.log(texto)
  const bajas=process.argv.slice(2).join(' ')
  if (!lista.length || bajas!==(ausentes.length?'--bajas='+ausentes.join(','):'')) {
    throw Error('Revisá el almacén y las ausencias antes de sustituir el inventario.')
  }
  if (vigente) return
  const contenido = [
    '<!-- crypta-dev v1 -->','# Inventario local del Director','',
    'Generado el '+new Date().toISOString()+'. Consultá el Director para el estado actual.',
    'Este archivo se regenera. Guardá próximos pasos y prioridades en ESTADO.md.','',
    '## Resumen','',resumen(lista).split('\n').map(s=>'- '+s).join('\n'),'',
    '## ID · estado · cantidad de eventos','',filas(lista),''
  ].join('\n')
  const tmp = new URL('.inventario-'+randomUUID()+'.tmp',memoria)
  try {
    await writeFile(tmp,contenido,{flag:'wx'})
    await rename(tmp,inventario)
  } finally { await unlink(tmp).catch(()=>{}) }
  console.log('Inventario local actualizado ·',lista.length)
}
guardar().catch(err=>{ console.error(err.code||err.message); process.exitCode=1 })
