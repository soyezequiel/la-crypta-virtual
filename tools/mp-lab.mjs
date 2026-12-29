import {build,preview} from 'vite'
import {spawn} from 'node:child_process'
import {appendFileSync} from 'node:fs'
import {mkdir,readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {WebSocketServer} from 'ws'
import {verifyEvent} from 'nostr-tools/pure'
import {matchFilters} from 'nostr-tools/filter'
import {pathToFileURL} from 'node:url'
import {kinds} from '../src/multiplayer/identity.js'
import {kinds as ideaKinds,topic as ideaTopic} from '../src/ideas/events.js'

// Opt in only for isolated Chrome tests on hosts without mDNS resolution.
export const loopback=process.argv.includes('--loopback')
  ? ['--allow-loopback-in-peer-connection','--disable-features=WebRtcHideLocalIpsWithMdns'] : []

const site = 'work/multiplayer/site'
const localGame = 'work/multiplayer/local'

function isAvatarAssignment(event) {
  if (event?.kind !== kinds.admin) return false
  try { return JSON.parse(event.content)?.op === 'avatar' }
  catch { return false }
}

function isIdeaEvent(event) {
  return Object.values(ideaKinds).includes(event?.kind) && event.tags?.[0]?.[1]===ideaTopic
}

async function archive(file,store,accept) {
  let saved
  try { saved=await readFile(file,'utf8') }
  catch (error) { if (error.code!=='ENOENT') throw error }
  for (const line of (saved??'').split(/\r?\n/)) {
    if (!line) continue
    try {
      const event=JSON.parse(line)
      if (!accept(event) || !verifyEvent(event)) throw Error('invalid event')
      store.set(event.id,event)
    } catch {
      console.warn('Evento ilegible en '+file)
    }
  }
  return event=>{
    if (!accept(event) || store.has(event.id)) return
    // Flush before acknowledging. Prefix newlines so subsequent writes remain
    // readable even if the previous process left an incomplete last record.
    appendFileSync(file,'\n'+JSON.stringify(event),{encoding:'utf8',flush:true})
  }
}

// Each endpoint implements just the Nostr operations the isolated tests use.
export async function startLab(port = 0,outDir=site,{avatarDir,ideaDir}={}) {
  const relays = new Map(['first','second'].map(name => [name,{store:new Map(),online:true,writes:0}]))
  for(const [dir,accept] of [[avatarDir,isAvatarAssignment],[ideaDir,isIdeaEvent]]){
    if(!dir)continue
    await mkdir(dir,{recursive:true})
    for (const [name,relay] of relays){
      relay.archives??=[]
      relay.archives.push(await archive(join(dir,name+'.ndjson'),relay.store,accept))
    }
  }
  const server = await preview({
    build:{outDir},
    preview:{host:'127.0.0.1',port,strictPort:true}
  })
  const url = server.resolvedUrls.local[0]
  const sockets = new WebSocketServer({noServer:true,maxPayload:512*1024})
  server.httpServer.on('upgrade',(req,socket,head) => {
    const relay = relays.get(req.url.replace(/^\/relay\//,''))
    if (!relay?.online || req.headers.origin !== new URL(url).origin) return socket.destroy()
    sockets.handleUpgrade(req,socket,head,client => {
      client.relay = relay
      client.filters = new Map()
      client.sendJSON = (...args) => {
        if (client.readyState === 1) client.send(JSON.stringify(args))
      }
      client.on('error',()=>client.terminate())
      client.on('message',raw => {
        try {
          const [type, data, ...filters] = JSON.parse(raw)
          if (type === 'CLOSE') client.filters.delete(data)
          if (type === 'REQ') {
            client.filters.set(data,filters)
            const ordered = [...relay.store.values()].sort((a,b)=>b.created_at-a.created_at)
            for (const filter of filters) {
              const matches = ordered.filter(e=>matchFilters([filter],e))
              const limit=Math.min(filter.limit ?? Infinity,relay.historyLimit ?? Infinity)
              for (const e of matches.slice(0,limit)) client.sendJSON('EVENT',data,e)
            }
            client.sendJSON('EOSE',data)
          }
          if (type !== 'EVENT') return
          if (!verifyEvent(data)) return client.sendJSON('OK',data.id,false,'invalid')
          if (relay.reject===data.kind) return client.sendJSON('OK',data.id,false,'rate-limited: ensayo')
          try {
            for(const save of relay.archives??[])save(data)
          } catch (error) {
            console.error('No se pudo guardar el evento.',error)
            return client.sendJSON('OK',data.id,false,'error: no se pudo guardar la asignación')
          }
          relay.writes++
          if (data.kind < 20000 || data.kind >= 30000) relay.store.set(data.id,data)
          client.sendJSON('OK',data.id,true,'')
          for (const peer of sockets.clients) {
            if (peer.relay !== relay) continue
            for (const [sub,filters] of peer.filters) {
              if (matchFilters(filters,data)) peer.sendJSON('EVENT',sub,data)
            }
          }
        } catch { client.close(1008) }
      })
    })
  })
  return {url,relays,sockets,
    online(value) {
      for (const relay of relays.values()) relay.online = value
      if (!value) for (const client of sockets.clients) client.terminate()
    },
    async close() {
      for (const client of sockets.clients) client.terminate()
      sockets.close()
      await server.close()
    }
  }
}
async function labRunning(url) {
  try {
    const res = await fetch(url,{redirect:'error',signal:AbortSignal.timeout(2000)})
    const html = await res.text()
    if (res.ok && html.includes('La Crypta · Buenos Aires') && html.includes('ws://127.0.0.1:*')) return true
  } catch (error) {
    if (error.cause?.code === 'ECONNREFUSED') return false
  }
  throw Error('El puerto de La Crypta está ocupado por otro servicio. Revisá '+url)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = 5211
  const open = process.argv.includes('--open')
  const url = 'http://127.0.0.1:'+port+'/?multijugador=local'
  if (!open || !await labRunning(url)) {
    await build({mode:'multiplayer-local',base:'./',build:{outDir:localGame},logLevel:'error'})
    try {
      await startLab(port,localGame,{avatarDir:'work/multiplayer/avatar-assignments',ideaDir:'work/multiplayer/ideas'})
    } catch (error) {
      // A second double-click can start another launcher during the build.
      if (!open || !await labRunning(url)) throw error
    }
  }
  console.log('La Crypta · Multijugador local',url)
  if (open) spawn('explorer.exe',[url],{windowsHide:true,detached:true,stdio:'ignore'}).unref()
}
