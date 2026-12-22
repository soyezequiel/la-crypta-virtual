import assert from 'node:assert/strict'
import test from 'node:test'
import {registry} from '../src/interactions/registry.js'
import {resolver} from '../src/interactions/resolver.js'
import {context} from '../src/interactions/context.js'
import {prompt} from '../src/interactions/prompt.js'

const input=context('interact','keyboard',true,false)
function hud(){
 const label={},key={},classes=new Set()
 const button={hidden:true,querySelector:s=>s==='span'?label:key,
  classList:{toggle(name,on){if(on)classes.add(name);else classes.delete(name)}}}
 const tip={}
 return {label,key,button,classes,tip,show:prompt(button,tip)}
}

test('Lámpara temporal con HUD, baja, cancelación y liberación',()=>{
 const list=registry(),actions=resolver(list),screen=hud()
 let on=false,near=true,cancelled=0,disposed=0
 const remove=list.register({
  id:'lamp',priority:45,
  detect:()=>near,
  describe:()=>on?'Apagar lámpara':'Encender lámpara',
  execute(){on=!on},
  cancel(){cancelled++},
  dispose(){disposed++}
 })
 const display=()=>screen.show(actions.resolve(input),false)
 display()
 assert.equal(screen.label.textContent,'Encender lámpara')
 assert.equal(on,false)
 assert.equal(actions.dispatch(input),'executed')
 display()
 assert.equal(screen.label.textContent,'Apagar lámpara')
 assert.equal(on,true)
 near=false
 assert.equal(actions.dispatch(input),'none')
 assert.equal(on,true)
 near=true
 list.enable('lamp',false)
 assert.equal(cancelled,1)
 display()
 assert(screen.button.hidden)
 list.enable('lamp',true)
 assert.equal(actions.dispatch(input),'executed')
 assert.equal(on,false)
 remove()
 remove()
 assert.equal(disposed,1)
 assert.equal(actions.resolve(input).status,'none')
})

test('Orden estable, duplicados, grupos, reuso de ID y limpieza',()=>{
 const list=registry(),actions=resolver(list)
 const log=[]
 const rule=(id,priority)=>({id,priority,execute(){log.push(id)},dispose(){log.push('-'+id)}})
 const remove=list.group([rule('a',2),rule('b',2)])
 assert.throws(()=>list.register(rule('a',1)))
 assert.throws(()=>list.group([rule('c',0),rule('b',0)]))
 assert.equal(actions.resolve(input).definition.id,'a')
 list.enable('a',false)
 assert.equal(actions.resolve(input).definition.id,'b')
 list.register(rule('c',1))
 actions.dispatch(input)
 remove()
 list.register(rule('a',0))
 remove()
 actions.dispatch(input)
 assert.deepEqual(log,['c','-b','-a','a'])
 list.clear()
 assert.equal(actions.dispatch(input),'none')
})

test('Bloqueos, consumo y rechazo no disparan el siguiente candidato',()=>{
 const list=registry(),actions=resolver(list)
 let available=false,result=false,count=0
 list.register({id:'first',available:()=>available,execute(){count++;return result}})
 list.register({id:'second',execute(){assert.fail('entrada duplicada')}})
 assert.equal(actions.resolve(input).status,'blocked')
 assert.equal(actions.dispatch(input),'blocked')
 assert.equal(actions.dispatch(context('interact','mouse',true,true)),'blocked')
 assert.equal(count,0)
 available=true
 assert.equal(actions.resolve(input).status,'available')
 assert.equal(actions.dispatch(input),'rejected')
 result='consumed'
 assert.equal(actions.dispatch(input),'consumed')
 assert.equal(count,2)
})

test('Revalidación de objetivo, autorización, fuente e intención',()=>{
 const list=registry(),actions=resolver(list)
 const tap={clientX:32,clientY:41}
 const touch=context('interact','touch',true,false,tap)
 const target={owner:true},seen=[]
 let current=target
 list.register({id:'point',detect:c=>c.pointer===tap&&current,
  execute(c,t){seen.push(t);return t.owner}})
 assert.equal(actions.resolve(touch).target,target)
 assert.equal(actions.dispatch(input),'none')
 current=null
 assert.equal(actions.dispatch(touch),'none')
 current={owner:false}
 assert.equal(actions.dispatch(touch),'rejected')
 assert.deepEqual(seen,[current])
 assert.equal(actions.dispatch(context('rotate','mouse',true,false)),'none')
})

test('Un fallo de limpieza no deja otros miembros registrados',()=>{
 const list=registry()
 let count=0
 const remove=list.group([
  {id:'lamp',execute(){},dispose(){count++}},
  {id:'broken',execute(){},cancel(){throw Error('cancel')},dispose(){count++}}
 ])
 assert.throws(remove,AggregateError)
 remove()
 assert.equal(count,2)
 assert.equal(resolver(list).dispatch(input),'none')
})

test('La ejecución descarta incluso una muestra de HUD recibida por error',()=>{
 const list=registry(),actions=resolver(list)
 const ctx={...input,sample:{pickup:'old'}}
 list.register({id:'sample',detect:c=>c.sample?.pickup,execute(){assert.fail('stale')}})
 assert.equal(actions.resolve(ctx).target,'old')
 assert.equal(actions.dispatch(ctx),'none')
})

test('Billar y bloqueo de giro conservan estilos y aviso',()=>{
 const screen=hud()
 const selected={definition:{describe:(_,target)=>target},target:{label:'Tirar con la blanca',pool:true,precise:true}}
 screen.show(selected,true)
 assert.deepEqual([...screen.classes],['pool','aiming'])
 assert.equal(screen.key.hidden,true)
 selected.target='Dejá espacio para girar'
 screen.show(selected,false)
 assert.equal(screen.classes.size,0)
 assert.equal(screen.label.textContent,selected.target)
 assert.equal(screen.key.hidden,false)
})
