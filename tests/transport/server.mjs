import {createServer} from 'vite'
export const vite=await createServer({configFile:false,cacheDir:'tests/transport/.cache',server:{host:'127.0.0.1',port:5212,strictPort:true,hmr:false},optimizeDeps:{entries:['tests/transport/view.html']}})
await vite.listen()
vite.printUrls()
