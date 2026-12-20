import {preview} from 'vite'
import {WebSocketServer} from 'ws'
import {verifyEvent} from 'nostr-tools/pure'
import {matchFilters} from 'nostr-tools/filter'
import {pathToFileURL} from 'node:url'

// Each endpoint implements just the Nostr operations the isolated tests use.
export async function startLab(port = 0,outDir='work/multiplayer/site') {
  const server = await preview({
    build:{outDir},
    preview:{host:'127.0.0.1',port,strictPort:true}
  })
  const url = server.resolvedUrls.local[0]
  const sockets = new WebSocketServer({noServer:true,maxPayload:512*1024})
  const relays = new Map(['first','second'].map(name => [name,{store:new Map(),online:true,writes:0}]))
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
              for (const e of matches.slice(0,filter.limit ?? matches.length)) client.sendJSON('EVENT',data,e)
            }
            client.sendJSON('EOSE',data)
          }
          if (type !== 'EVENT') return
          if (!verifyEvent(data)) return client.sendJSON('OK',data.id,false,'invalid')
          if (relay.reject===data.kind) return client.sendJSON('OK',data.id,false,'rate-limited: ensayo')
          relay.writes++
          client.sendJSON('OK',data.id,true,'')
          if (data.kind < 20000 || data.kind >= 30000) relay.store.set(data.id,data)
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
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const lab = await startLab(5211)
  console.log('La Crypta · Ensayo local',lab.url+'?multijugador=local')
}
