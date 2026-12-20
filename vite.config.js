import {defineConfig} from 'vite'
export default defineConfig({
 plugins: [{
   name: 'isolate-multiplayer-tests',
   apply: (_, env) => env.mode === 'multiplayer-test',
   config() { return {build:{rolldownOptions:{input:{drill:'tools/mp-drill.html'}}}} },
   transformIndexHtml() {
     return [{
       tag: 'meta',
       attrs: {
         'http-equiv': 'Content-Security-Policy',
         content: "connect-src 'self' blob: data: ws://127.0.0.1:*; img-src 'self' data: blob:"
       },
       injectTo: 'head-prepend'
     }]
   }
 }],
 build:{rolldownOptions:{input:{index:'index.html',firma:'firma.html'}}}
})
