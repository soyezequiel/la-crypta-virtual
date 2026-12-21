import {defineConfig} from 'vite'
export default defineConfig(({mode})=>({
 plugins: [{
   name: 'local-multiplayer-network',
   apply: () => ['multiplayer-local','multiplayer-test'].includes(mode),
   config() {
     if (mode === 'multiplayer-test') return {build:{rolldownOptions:{input:{drill:'tools/mp-drill.html'}}}}
   },
   transformIndexHtml(_, {path}) {
     const zaps = mode === 'multiplayer-local' && path === '/index.html' ? [
       'https://lawallet.io/.well-known/lnurlp/naranja',
       'https://livingroomofsatoshi.com/api/v1/lnurl/payreq/',
       'https://primal.net/.well-known/lnurlp/jollygecko9',
       'https://primal.net/lnurlp/jollygecko9/callback',
       'wss://relay.primal.net','wss://nos.lol'
     ] : []
     const connect = ["'self'",'blob:','data:','ws://127.0.0.1:*',...zaps]
     return [{
       tag: 'meta',
       attrs: {
         'http-equiv': 'Content-Security-Policy',
         content: `connect-src ${connect.join(' ')}; img-src 'self' data: blob:`
       },
       injectTo: 'head-prepend'
     }]
   }
 }],
 build:{rolldownOptions:{input:{index:'index.html',firma:'firma.html'}}}
}))
