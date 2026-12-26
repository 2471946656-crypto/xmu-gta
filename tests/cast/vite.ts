import {defineConfig} from 'vite'
export default defineConfig({cacheDir:'tests/cast/.vite',server:{port:5213,strictPort:true},optimizeDeps:{entries:['tests/cast/index.html']}})
