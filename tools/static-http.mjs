import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

const server=spawn(process.execPath,['launch.mjs'],{
  env:{...process.env,CRYPTA_PORT:'0',CRYPTA_PRIVATE:'1'},stdio:['ignore','pipe','inherit']
})
try{
  const [message]=await once(server.stdout,'data')
  const url=message.toString().match(/http:\/\/127\.0\.0\.1:\d+\//)[0]
  const get=(file,headers,method='GET')=>fetch(url+file,{headers,method})
  const raw=readFileSync('dist/walk.bin')
  const zipped=await get('walk.bin',{'accept-encoding':'gzip'})
  assert.equal(zipped.headers.get('content-encoding'),'gzip')
  assert.equal(zipped.headers.get('vary'),'Accept-Encoding')
  assert.equal(zipped.headers.get('cache-control'),'no-cache')
  assert(Number(zipped.headers.get('content-length'))<raw.length/10)
  assert(raw.equals(Buffer.from(await zipped.arrayBuffer())))
  const identity=await get('walk.bin',{'accept-encoding':'gzip;q=0, identity'})
  assert.equal(identity.headers.get('content-encoding'),null)
  assert(raw.equals(Buffer.from(await identity.arrayBuffer())))
  const tag=zipped.headers.get('etag')
  assert(tag)
  assert.equal((await get('walk.bin',{'if-none-match':tag})).status,304)
  assert.equal((await get('walk.bin',{'if-none-match':'"stale"'},'HEAD')).status,200)
  const {streams}=await (await get('house.json')).json()
  for(const file of streams){
    const part=await get(file,{},'HEAD')
    assert.equal(part.status,200)
    assert.match(part.headers.get('cache-control'),/immutable/)
    assert.equal(part.headers.get('content-encoding'),null)
  }
  const video=await get('intro-cc.mp4',{range:'bytes=2-16'})
  assert.equal(video.status,206)
  assert.equal((await video.arrayBuffer()).byteLength,15)
  assert.equal((await get('intro-cc.mp4',{range:'bytes=999999999-'})).status,416)
  console.log('gzip, identity, validation, immutable streams and video ranges OK')
}finally{server.kill()}
