import { chromium } from 'playwright-core'
import {writeFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=metal','--enable-gpu']})
try{
 const page=await browser.newPage({viewport:{width:480,height:375}})
 page.on('pageerror',console.error)
 await page.goto('http://127.0.0.1:5213/tests/cast/?pull&wave')
 await page.waitForFunction(()=>document.title==='Ready',null,{timeout:14000})
 const result=await page.evaluate(async()=>{const {audit}=await import('/tests/cast/kinematics.ts');return audit()})
 await writeFile('tests/cast/kinematics.json',JSON.stringify(result,null,2)+'\n')
 console.log(JSON.stringify(result))
 for(const o of result.out){
  assert.ok(o.gripDrift<.006,o.name+' grip target')
  assert.ok(o.soles[0]>-.012&&o.soles[1]<.012,o.name+' floor contact')
  assert.equal(o.lod[0][0],'Near')
  assert.equal(o.lod[1][0],'Middle')
  assert.equal(o.lod[2][0],'Far')
  assert.ok(o.lod[0][1]>o.lod[1][1]&&o.lod[1][1]>o.lod[2][1])
 }
 assert.ok(result.luggage.ground>=-.001&&result.luggage.ground<.003)
 assert.ok(result.luggage.open>.91&&result.luggage.closed<.68)
}finally{await browser.close()}
