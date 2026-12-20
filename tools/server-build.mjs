import {rolldown} from 'rolldown'
const build=await rolldown({input:'wall-server.mjs',platform:'node'})
await build.write({file:'wall-bundle.mjs',format:'esm',minify:true})
await build.close()
