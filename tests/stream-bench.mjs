// Run after npm run build via tools/slot. Pass "msedge" to use Edge instead of Chrome.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {preview} from 'vite'

const server=await preview({preview:{host:'127.0.0.1',open:false}})
let browser
try{
 browser=await chromium.launch({channel:process.argv[2]||'chrome',args:['--enable-gpu']})
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{
  if(m.type()==='error'||m.text().includes('Failed to load district'))errors.push(m.text())
 })
 const start=Date.now()
 await page.goto(server.resolvedUrls.local[0])
 await page.waitForFunction(()=>document.querySelector('footer')?.innerText.includes('WASD'))
 const readyMs=Date.now()-start
 await page.waitForTimeout(3500)
 await page.evaluate(()=>{
  performance.setResourceTimingBufferSize(1000)
  window.walk=new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error('Walk did not complete within 90 seconds')),90000)
   const frames=[]
   const aside=document.querySelector('aside')
   requestAnimationFrame(first=>{
    let last=first
    requestAnimationFrame(function tick(now){
     frames.push({dt:now-last,end:now-first,hud:aside.innerText})
     last=now
     if(now-first<60500)return requestAnimationFrame(tick)
     clearTimeout(timeout)
     const west=performance.getEntriesByType('resource').find(e=>e.name.endsWith('/CampusWest.glb'))
     const canvas=document.querySelector('canvas')
     resolve({frames,size:[canvas.width,canvas.height],west:west&&west.startTime-first})
    })
   })
  })
 })
 const k=page.keyboard
 await k.down('w')
 await page.waitForTimeout(4400)
 await k.press('q')
 const {frames,size,west}=await page.evaluate(()=>window.walk)
 await k.up('w')
 assert.deepEqual(errors,[])
 assert.deepEqual(size,[1920,1080])
 const elapsedMs=frames.at(-1).end
 assert.ok(west>0&&west+1000<elapsedMs,'Walk must trigger the west district load during measurement')
 // Include any frame spanning the first second of the west request.
 const crossing=frames.filter(f=>f.end>=west&&f.end-f.dt<west+1000)
 const sorted=frames.toSorted((a,b)=>a.dt-b.dt)
 const slow=sorted.slice(-Math.ceil(frames.length/100))
 console.log(JSON.stringify({
  browser:browser.version(),size,readyMs,elapsedMs,frames:frames.length,
  fps:1000*frames.length/elapsedMs,p95Ms:sorted[Math.ceil(.95*frames.length)-1].dt,
  low1Fps:1000*slow.length/slow.reduce((sum,f)=>sum+f.dt,0),
  over22:frames.filter(f=>f.dt>22).length,worst:sorted.at(-1),
  westRequestMs:west,westWorst:crossing.reduce((a,b)=>a.dt>b.dt?a:b),
 },(_,v)=>typeof v==='number'?Math.round(v*100)/100:v,2))
}finally{
 await browser?.close()
 await server.close()
}
