import { chromium } from 'playwright-core'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--disable-dev-shm-usage']})
try{
 const page=await browser.newPage({viewport:{width:Number(process.env.W||1000),height:Number(process.env.H||1050)}})
 page.on('console',m=>{if(m.type()!=='debug')console.log(m.type(),m.text().slice(0,195))})
 page.on('pageerror',e=>console.log('pageerror',e.stack?.slice(0,200)))
 for(const [i,query] of process.argv.slice(2).entries()){
  const [key,params]=query.includes('?')?query.split('?'):['draft'+i,query]
  await page.goto('http://127.0.0.1:5213/tests/cast/?'+params,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>document.title==='Ready',null,{timeout:15000})
  await page.screenshot({path:'tests/cast/'+key+'.png'})
 }
}finally{await browser.close()}
