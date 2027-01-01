import {defineConfig} from 'vite'
import {publicRelays,zapProfileRelay} from './src/local-relays.js'
import {packHouse} from './tools/pack-house.mjs'
export default defineConfig(({mode})=>({
 plugins: [{
   name:'pack-house',
   apply:'build',
   writeBundle({dir}){return packHouse(dir)}
 },{
   name: 'local-multiplayer-network',
   apply: () => ['multiplayer-local','multiplayer-test'].includes(mode),
   config() {
     if (mode === 'multiplayer-test') return {build:{rolldownOptions:{input:{drill:'tools/mp-drill.html'}}}}
   },
   transformIndexHtml(_, {path}) {
     const local = mode === 'multiplayer-local'
     const main = local && path === '/index.html'
     const zaps = main ? [
       zapProfileRelay,
       'https://lawallet.io/.well-known/lnurlp/naranja',
       'https://livingroomofsatoshi.com/api/v1/lnurl/payreq/',
       'https://primal.net/.well-known/lnurlp/jollygecko9',
       'https://primal.net/lnurlp/jollygecko9/callback'
     ] : []
     const commercial=local&&path==='/cobros.html'?['https://rizful.com']:[]
     const connect = ["'self'",'blob:','data:','ws://127.0.0.1:*',...(local ? publicRelays : []),...zaps,...commercial]
     return [{
       tag: 'meta',
       attrs: {
         'http-equiv': 'Content-Security-Policy',
         content: `connect-src ${connect.join(' ')}; img-src 'self' data: blob:${main ? ' https:' : ''}`
       },
       injectTo: 'head-prepend'
     }]
   }
 }],
 build:{rolldownOptions:{
   output:{assetFileNames:asset=>asset.originalFileNames.some(path=>path.startsWith('Música/'))
     ?'assets/garage/track-[hash][extname]':'assets/[name]-[hash][extname]'},
   input:{index:'index.html',firma:'firma.html',ideas:'ideas.html',
   asados:'asados.html',entradas:'entradas.html',cobros:'cobros.html'}}}
}))
