import {createServer} from 'vite'
const vite=await createServer({configFile:false,cacheDir:'tests/arch/.vite',server:{host:'127.0.0.1',port:5211,strictPort:true,hmr:false}})
await vite.listen();vite.printUrls()
