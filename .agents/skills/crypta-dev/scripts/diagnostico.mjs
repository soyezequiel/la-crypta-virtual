import {execFileSync} from 'node:child_process'
import {notas, resumen, cambios, sesion} from './estado.mjs'

function git(...args) {
  return execFileSync('git',['--no-optional-locks',...args],{encoding:'utf8',windowsHide:true,cwd:new URL('../../../../',import.meta.url)}).trimEnd()
}
try {
  console.log('Git ·',git('branch','--show-current')||'HEAD separado',git('rev-parse','--short','HEAD'))
  console.log('Entradas de git status ·',git('status','--porcelain').split('\n').filter(Boolean).length)
} catch { console.log('Git no disponible.') }
console.log('Director local ·',await sesion()?'sesión autenticada':'sin sesión verificada')
try {
  const lista = await notas()
  console.log(resumen(lista,process.argv.includes('--todos')))
  console.log((await cambios(lista)).texto)
} catch (err) {
  console.error('Inventario no disponible.',err.code||err.message)
  process.exitCode=1
}
