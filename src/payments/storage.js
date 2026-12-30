// Only await IndexedDB requests inside a transaction. Network, signing,
// wallet calls and observers must stay outside its lifetime.
export function indexedStorage(factory,name='crypta.payments'){
  let opening
  function open(){
    if(factory===undefined)factory=globalThis.indexedDB
    if(!factory)throw Error('IndexedDB no disponible. No se inició el cobro.')
    return opening??=new Promise((resolve,reject)=>{
      const request=factory.open(name,2)
      request.onupgradeneeded=()=>{
        const db=request.result
        if(!db.objectStoreNames.contains('ledger'))db.createObjectStore('ledger')
        // Version 2 adds the hash index for version 1 intents.
        const store=request.transaction.objectStore('ledger')
        if(!store.indexNames.contains('hashes'))store.createIndex('hashes','hashes',{multiEntry:true,unique:true})
      }
      request.onsuccess=()=>{
        const db=request.result
        db.onversionchange=()=>{db.close();opening=null}
        resolve(db)
      }
      request.onerror=()=>reject(request.error)
      request.onblocked=()=>reject(Error('Cerrá las otras pestañas para actualizar los pagos.'))
    }).catch(error=>{opening=null;throw error})
  }
  async function run(mode,fn){
    const db=await open()
    const tx=db.transaction('ledger',mode)
    const store=tx.objectStore('ledger')
    const request=req=>new Promise((resolve,reject)=>{
      req.onsuccess=()=>resolve(req.result)
      req.onerror=()=>reject(req.error)
    })
    const end=new Promise((resolve,reject)=>{
      tx.oncomplete=resolve
      tx.onabort=()=>reject(tx.error||Error('No se pudo guardar el pago.'))
    })
    try{
      const result=await fn({
        get:key=>request(store.get(key)),
        put:(key,value)=>request(store.put(value,key)),
        byHash:hash=>request(store.index('hashes').get(hash)),
        list:prefix=>request(store.getAll(IDBKeyRange.bound(prefix,prefix+'\uffff')))
      })
      await end
      return result
    }catch(error){
      try{tx.abort()}catch{}
      await end.catch(()=>{})
      throw error
    }
  }
  return {read:fn=>run('readonly',fn),write:fn=>run('readwrite',fn),
    async close(){(await opening)?.close();opening=null}}
}
