import {execFileSync} from 'node:child_process'
import {mkdtemp, readFile, readdir, rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {build} from 'vite'
import assert from 'node:assert/strict'

process.chdir(fileURLToPath(new URL('../../../../',import.meta.url)))
const flags = new Set(process.argv.slice(2))
for(const flag of flags) assert.ok(['--navegador','--estatico'].includes(flag),'Opción desconocida '+flag)
function node(args,env={}) {
  execFileSync(process.execPath,args,{windowsHide:true,stdio:'inherit',env:{...process.env,...env}})
}
const tests=(await readdir('tools/director')).filter(f=>f.endsWith('.test.mjs')).map(f=>'tools/director/'+f)
node(['--test',...tests,...['interaction-core','interaction-priorities','xr-physics','xr-props',
  'xr-fixtures','xr-round2','xr-multiview','xr-light'].map(name=>'tools/'+name+'.mjs')])

async function verificarSitio(outDir) {
  const archivos=await readdir(outDir,{recursive:true})
  assert.ok(archivos.includes('index.html'))
  for (const file of archivos) {
    assert.doesNotMatch(file,/(^|[/\\])(\.agents|feedback|sesion-local|contexto\.json|AGENTS\.md|director-[\w-]+\.js)($|[/\\])/i)
    if (/\.(?:js|html|css|json)$/i.test(file)) {
      const body=await readFile(join(outDir,file),'utf8')
      if (/#director=|Entrar en VR · Director local|Lateral agarra · Gatillo/.test(body))
        throw Error('Posible rastro del Director en '+file)
    }
  }
  console.log('Sitio estático sin las marcas privadas conocidas.')
}
for (const modo of ['production','director']) {
  if (!flags.has(modo==='production'?'--estatico':'--navegador')) continue
  const outDir=await mkdtemp(join(tmpdir(),'crypta-dev-'))
  try {
    const result=await build({mode:modo,base:'./',logLevel:'error',build:{outDir,emptyOutDir:false}})
    // La ruta del portal también conoce el puerto local. Verificar módulos reales.
    const chunks=[result].flat().flatMap(r=>r.output).filter(item=>item.type==='chunk')
    const incluyeDirector=chunks.some(chunk=>Object.keys(chunk.modules).some(id=>/[/\\]src[/\\]director[/\\]/.test(id)))
    assert.equal(incluyeDirector,modo==='director','Separación de módulos del Director en '+modo)
    if (modo==='production') await verificarSitio(outDir)
    else node(['tools/director/browser.mjs'],{DIRECTOR_BROWSER_SITE:outDir})
  } finally {
    await rm(outDir,{recursive:true,force:true,maxRetries:3})
  }
}
