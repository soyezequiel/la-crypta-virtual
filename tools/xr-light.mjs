import test from 'node:test'
import assert from 'node:assert/strict'
import {BufferGeometry,BufferAttribute} from 'three'
import {bakeSamples,windowTaps} from '../src/xr/static-light.js'
import {spatialIndex,filterIndices} from '../src/visible-indices.js'

test('All sixteen shadow samples follow the original shader spiral',()=>{
  const taps=windowTaps()
  assert.equal(taps.length,32)
  let x=1,y=0
  for(let i=0;i<16;i++){
    const radius=Math.sqrt((i+.1)/16)
    assert.ok(Math.abs(taps[2*i]-x*radius)<1e-6)
    assert.ok(Math.abs(taps[2*i+1]-y*radius)<1e-6)
    ;[x,y]=[-.737*x-.676*y,.676*x-.737*y]
  }
})

test('Packed walls spanning different axes stay separate from fittings at the same corner',()=>{
  const data=new Uint16Array(7*10)
  data[10]=data[21]=1024
  data[30]=data[41]=data[52]=65000
  const index=new Uint16Array(8192*3)
  for(let i=0;i<index.length;i+=12)index.set([0,1,2,0,3,2,0,1,4,0,1,5],i)
  const plan=spatialIndex(data,index,0,index.length,{size:[4,4,4],lo:[0,0,0]})
  assert.equal(plan.cells.length,4)
  const geom=new BufferGeometry().setIndex(new BufferAttribute(index,1))
  assert.ok(filterIndices(plan,geom,{intersectsBox:b=>b.max.length()<1},()=>false,true))
  assert.equal(geom.drawRange.count,2048*3)
  assert.deepEqual([...geom.index.array.slice(0,6)],[0,1,2,0,1,2])
})

test('Vertex radiance preserves the atlas, normals, fabric and parquet',()=>{
  const data=new Uint16Array(60)
  for(let i=0;i<data.length;i+=10)data.set([31,6789,20,15,26000,9600,513,238],i)
  data[13]=2
  data[23]=129
  data[35]=40000
  data[48]=42
  data[54]=65535
  const copy=data.slice()
  const image=new Uint8Array(4*2*4)
  image.set([39,117,202,255],4)
  assert.equal(bakeSamples(data,image,4,1),1)
  assert.deepEqual(data.slice(0,7),copy.slice(0,7))
  assert.deepEqual(data.slice(10),copy.slice(10))
  assert.equal(data[7]&255,238)
  assert.deepEqual([data[8]&255,data[8]>>8,data[9]],[39,117,202])
  assert.equal(bakeSamples(data,image,4,1),0)
})

test('Room grouping preserves all triangles and order through occlusion, dense fallback and return',()=>{
  const pos=new Float32Array(3*3*10000)
  for(let i=0;i<10000;i++){
    const x=(i%32)*.5,y=((i>>5)%8)*.5
    pos.set([x,y,0,x+.1,y,0,x,y+.1,0],9*i)
  }
  const plan=spatialIndex(pos,null,0,pos.length/3)
  assert.ok(plan.regions?.length)
  for(const edge of [4,8,16,12,0,4,4,10]){
    const geom=new BufferGeometry().setAttribute('position',new BufferAttribute(pos,3))
    const frustum={intersectsBox:b=>b.min.x<edge-.1}
    const result=filterIndices(plan,geom,frustum,()=>false,true)
    if(edge===16){assert.equal(result,false);continue}
    assert.ok(result)
    const expected=[]
    for(let i=0;i<10000;i++)if(pos[i*9]<edge)expected.push(3*i,3*i+1,3*i+2)
    assert.equal(geom.drawRange.count,expected.length)
    if(expected.length)assert.deepEqual([...geom.index.array.slice(0,expected.length)],expected)
  }
})
