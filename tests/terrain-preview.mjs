// Run under tools/slot against a Vite dev server. Only the test page sets
// camera coordinates. All geometry, lighting, shadows and fog come from world.ts.
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const url=new URL('/tests/terrain.html',process.argv[2]??'http://127.0.0.1:5187/')
// Points are in Xiang'an metres (+X north, -Z west). Keep the close-ups
// together so the two Jingxian parcels only need to be decoded once.
const views=[
 {name:'steps',mode:0,datum:'ground',eye:[-24.8,1.65,-54.6],target:[-32.7,1.28,-60.2]},
 {name:'night',mode:2,datum:'ground',eye:[-11.4,2.1,-162],target:[-36,7.4,-199]},
 {name:'overview',mode:0,eye:[70,180,-140],target:[199,-50,-522]},
 {name:'west',mode:0,eye:[312,109,-1590],target:[566,27,-1870]},
 {name:'lake',mode:0,datum:'lake',eye:[-114,3.8,-788],target:[-38,1.4,-883]},
 {name:'north',mode:0,eye:[606,93,-888],target:[967,54,-1434]},
 {name:'bridge',mode:1,datum:'ground',eye:[338.2,2.1,-553],target:[327,-.7,-589]},
]
const browser=await chromium.launch({
 ...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),
 args:['--enable-gpu','--enable-unsafe-swiftshader']
})
try{
 await mkdir('.work',{recursive:true})
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
 const errors=[]
 function report(error){errors.push(error);console.error(error)}
 page.on('pageerror',e=>report(e.message))
 page.on('console',m=>{
  if(m.text().startsWith('Frame '))console.log(m.text())
  if(m.type()==='error'||m.text().startsWith('Campus parcel '))report(m.text())
 })
 await page.goto(url.href,{timeout:90000})
 await page.waitForFunction(()=>typeof window.captureTerrain==='function',null,{timeout:90000})
 for(const view of views){
  const data=await page.evaluate(v=>window.captureTerrain(v),view)
  assert.deepEqual(errors,[])
  const prefix='data:image/png;base64,'
  assert.ok(data.startsWith(prefix),view.name)
  const png=Buffer.from(data.slice(prefix.length),'base64')
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1920,1080])
  const path='.work/terrain-'+view.name+'.png'
  await writeFile(path,png)
  console.log(path,png.length)
 }
}finally{await browser.close()}
