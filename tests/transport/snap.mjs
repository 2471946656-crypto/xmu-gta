import {chromium} from 'playwright-core'
import {vite} from './server.mjs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
try{
const page=await browser.newPage({viewport:{width:1600,height:960}})
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
page.on('console',m=>{if(['error','warning'].includes(m.type()))console.error(m.text().slice(0,1800))})
const arg=process.argv.slice(2)
const model=arg.shift()??'cycle'
await page.goto('http://127.0.0.1:5212/tests/transport/view.html?model='+model,{waitUntil:'networkidle'})
await page.waitForFunction(()=>window.ready,null,{timeout:3000})
await page.waitForTimeout(240)
const checks=await page.evaluate(()=>window.checks)
assert.deepEqual(checks[0].pedals,[[-.17,.157,-.055],[.17,.477,-.055]])
assert.deepEqual(checks[0].seat,[0,.93,-.18])
assert.deepEqual(checks[0].rack,[0,.737,-.585])
console.log('Contact anchors and crank checks passed')
for (const argItem of arg.length?arg:[model]){
  const [name,...opt]=argItem.split('-')
  const stats=await page.evaluate(([name,opt])=>window.shot(name,{night:opt.includes('night'),brake:opt.includes('brake'),signal:opt.includes('blink')?2:0,steer:opt.includes('turn')?.44:0,crank:opt.includes('turn')?1.3:0,mounted:!opt.includes('stand')}),[name,opt])
  console.log(argItem,stats)
  await page.waitForTimeout(160)
  await page.screenshot({path:'tests/transport/'+argItem+'.png'})
}
assert.deepEqual(errors,[])
}finally{await browser.close();await vite.close()}
