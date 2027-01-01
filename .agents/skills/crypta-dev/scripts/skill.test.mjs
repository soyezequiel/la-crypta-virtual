import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, mkdir, copyFile, readFile, writeFile, rm} from 'node:fs/promises'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'

// Ejecutar copias sin acceso al Director, al inventario o al ADB del usuario.
async function entorno(t) {
  const raiz=await mkdtemp(join(tmpdir(),'crypta-skill-'))
  t.after(()=>rm(raiz,{recursive:true,force:true,maxRetries:3}))
  const scripts=join(raiz,'.agents/skills/crypta-dev/scripts')
  const memoria=join(raiz,'.agents/memoria')
  const datos=join(raiz,'CryptaWeb/Director')
  for(const dir of [scripts,memoria,datos,join(raiz,'tools/director')]) await mkdir(dir,{recursive:true})
  for(const nombre of ['estado.mjs','actualizar-estado.mjs','conectar-quest.mjs'])
    await copyFile(new URL(nombre,import.meta.url),join(scripts,nombre))
  await copyFile(new URL('../../../../tools/director/store.mjs',import.meta.url),join(raiz,'tools/director/store.mjs'))
  const ejecutar=(args,ok=true)=>{
    const r=spawnSync(process.execPath,args,{cwd:raiz,windowsHide:true,timeout:12000,encoding:'utf8',
      env:{...process.env,LOCALAPPDATA:raiz,DIRECTOR_TEST_ROOT:'',DIRECTOR_ADB:'adb-simulado'}})
    assert.equal(r.status,ok?0:1,r.stderr+r.stdout)
    return r.stdout+r.stderr
  }
  return {scripts,memoria,datos,ejecutar,raiz}
}

test('inventario privado, cambios en notas viejas, faltantes y datos incompletos',async t=>{
  const {scripts,memoria,datos,ejecutar}=await entorno(t)
  const archivo=join(memoria,'PENDIENTES.md')
  const actualizar=(ok=true,...args)=>ejecutar([join(scripts,'actualizar-estado.mjs'),...args],ok)
  const nota=async(id,cantidad)=>{
    const dir=join(datos,'feedback',id)
    await mkdir(dir,{recursive:true})
    await writeFile(join(dir,'contexto.json'),JSON.stringify({id,status:'Pendiente',
      events:Array(cantidad).fill({text:'Mensaje reservado',transcript:'Voz privada'})}))
  }
  await nota('001',1)
  actualizar()
  const inicial=await readFile(archivo,'utf8')
  assert.doesNotMatch(inicial,/reservado|privada/)
  assert.match(actualizar(),/al día/)
  assert.equal(await readFile(archivo,'utf8'),inicial)
  await nota('001',2)
  await nota('003',1)
  const delta=actualizar()
  assert.match(delta,/Nuevas · #003/)
  assert.match(delta,/Con cambios · #001/)
  const valido=await readFile(archivo,'utf8')
  await rm(join(datos,'feedback','001'),{recursive:true})
  assert.match(actualizar(false),/Ausentes · #001/)
  assert.equal(await readFile(archivo,'utf8'),valido)
  actualizar(true,'--bajas=001')
  const nuevo=await readFile(archivo,'utf8')
  await writeFile(join(datos,'feedback/003/contexto.json'),'{')
  assert.match(actualizar(false),/#003/)
  assert.equal(await readFile(archivo,'utf8'),nuevo)
})

test('Quest simulada con cable y Wi-Fi, comprobación, apertura, ambigüedad y desconexión',async t=>{
  const {raiz,scripts,datos,ejecutar}=await entorno(t)
  const mock=join(raiz,'mock.mjs')
  await writeFile(join(datos,'sesion-local'),'http://127.0.0.1:5196/#director='+'a'.repeat(48))
  await writeFile(mock,`
    import cp from 'node:child_process'
    import {syncBuiltinESMExports} from 'node:module'
    globalThis.fetch=async()=>new Response(null,{headers:{'content-type':'application/json'}})
    cp.spawn=()=>{throw Error('Arranque inesperado')}
    cp.execFileSync=(file,args)=>{
      if(file===process.execPath && args.includes('--quest')) return ''
      if(file!=='adb-simulado') throw Error('No se admite ADB real')
      const [a,id,cmd,op]=args
      if(a==='devices') return 'usb device model:Quest_3\\nwifi:5555 device model:Quest_3'
      if(cmd==='shell'&&op==='getprop') return process.env.DOS?id:'mismo-visor'
      if(cmd==='shell'&&op.includes('HEAD /')&&id==='wifi:5555') return 'HTTP/1.1 200 OK'
      if(cmd==='reverse'&&id==='wifi:5555'){
        if(op==='--list')return 'host tcp:5196 tcp:5196'
        console.log('reverse',op)
        return ''
      }
      throw Error('Comando inesperado')
    }
    syncBuiltinESMExports()
    if(process.argv.includes('--prueba-dos')){
      process.env.DOS='1'
      process.argv=process.argv.filter(s=>s!=='--prueba-dos')
    }
  `)
  const comando=['--import',pathToFileURL(mock).href,join(scripts,'conectar-quest.mjs'),'--wifi']
  const lectura=ejecutar(comando)
  assert.match(lectura,/HTTP 200/)
  assert.doesNotMatch(lectura,/reverse|#director=/)
  assert.match(ejecutar([...comando,'--abrir','--prueba-dos'],false),/más de una Quest/)
  const apertura=ejecutar([...comando,'--abrir'])
  assert.match(apertura,/reverse --remove[\s\S]*reverse --no-rebind[\s\S]*HTTP 200/)
  assert.doesNotMatch(apertura,/#director=/)
  await rm(join(datos,'sesion-local'))
  assert.match(ejecutar(comando,false),/Sin sesión autenticada/)
})
