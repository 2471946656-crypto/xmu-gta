import { withArrival } from './arrivalBrowser.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
// Production build, normal gameplay cameras. Keep the same snapshots for
// earlier builds by setting ARRIVAL_DIST to the comparison output directory.
const review = process.argv.includes('--review')
const out = '.work/arrival-frames'
mkdirSync(out,{recursive:true})
const snap=async(page,name)=>{
  const res=await page.evaluate(()=>{
     window.renderSample=true
     window.stats={calls:0,tris:0}
     window.advance(1)
     window.renderSample=false
     return {image:document.querySelector('canvas').toDataURL('image/webp',.82).split(',')[1],metrics:window.stats}
  })
  if (!res.metrics.calls || !res.metrics.tris) throw Error('Empty frame: '+name)
  writeFileSync(out+'/'+name+'.webp',Buffer.from(res.image,'base64'))
  console.log(name,res.metrics)
}
await withArrival(async({page,k,tick,save,restore,prompt})=>{
  const base=await save()
  const gate={...base,x:10.25,z:19.95,lx:9.836,lz:20.27,heading:0,yaw:.43}
  await k.press('h')
  await restore(gate)
  await page.evaluate(()=>window.dispatchEvent(new MouseEvent('mousemove',{buttons:1,movementY:59})))
  await tick(58)
  await page.waitForLoadState('networkidle')
  await k.press('e')
  let prev=0
  for(const at of review ? [116] : [86,109,116,130,180]) {
    await tick(at-prev-1);prev=at
    await snap(page,'handoff-'+at)
    console.log((await save()).status,await prompt())
  }
  if(process.argv.includes('--gate-only'))return
  await restore({...gate,yaw:0})
  await tick(60)
  await k.press('e')
  await tick(109)
  if (review) await tick(1)
  else await snap(page,'follow')
  await k.press('t')
  await snap(page,'rain')
  await k.press('t')
  await snap(page,'night')
  if (review) return
  await restore({...gate,x:10.82,z:-71.6,lx:10.4,lz:-71.3,yaw:-1.05,status:2})
  await tick(40)
  await k.press('f')
  if (!(await save()).ride) throw Error('Bike did not mount')
  await k.down('a')
  await page.evaluate(()=>window.dispatchEvent(new MouseEvent('mousemove',{buttons:1,movementX:-350})))
  await tick(45)
  await k.up('a')
  await snap(page,'bike')
},{dist:process.env.ARRIVAL_DIST || 'dist',setup:page=>page.addInitScript(()=>{
  let seed=907; Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const proto=WebGL2RenderingContext.prototype
  for(const key of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
    const draw=proto[key]
    proto[key]=function(...args){
      if(window.renderSample){
        window.stats.calls++
        if(args[0]===4)window.stats.tris+=(key.includes('Elements')?args[1]:args[2])*(key.endsWith('Instanced')?args.at(-1):1)/3
      }
      return draw.apply(this,args)
    }
  }
})})
