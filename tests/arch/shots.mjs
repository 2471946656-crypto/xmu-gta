import {chromium} from 'playwright-core'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist']})
const page=await browser.newPage({viewport:{width:1600,height:900}})
page.on('pageerror',e=>console.log(e))
page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text())})
page.on('response',r=>{if(r.status()>399)console.log(r.status(),r.url())})
const presets={
 hmc:[-11,1.73,-196,-35,6.45,-196],hmcside:[-18,1.9,-163,-35,6.1,-187],
 hma:[-13,1.7,-233,-35,7,-259], hmajunction:[-9,1.7,-331,-35,6,-286],
 hmafront:[-7,1.7,-278,-35,7,-278],backcourt:[-30,1.9,-154,-70,8,-124],
 southern:[-28,1.74,-16,-80,7,-42],
 hmaeveningnight:[-14,1.7,-233,-35,7,-259],

 overview:[32,2.2,49,-41,13,-37],hip:[56,1.85,-40,-38,11,-40], lobby:[-25,1.8,-57.47,-33,2.18,-58.9],trim:[-31,1.6,-44.2,-33,1.74,-46.4], slope:[-22,1.85,-67,-35,3,-72],
 portal:[-2,1.85,17,-30,9,-35],corner:[-19,1.84,-19,-40,9,-40],
 arch:[-25,1.9,-44.7,-33,4.48,-45],wing:[-13.5,1.7,-31,-35,6,-49],
 front:[-9,1.72,-81,-35,7,-81],street:[10.84,2.7,26,5,3.14,-35],
 back:[-9,2.3,-157,-35,6,-120],stair:[-28,1.9,-58.9,-33,2.72,-58.9],
 wingnight:[-13.5,1.84,-31,-35,6,-49],arcnight:[-26,2,-37,-35,5,-39],
 gate:[3.62,1.82,9.88,-30,10,-32],east:[-29.32,1.82,-12,-43,8,-28],
}
const list=process.argv.slice(2)
try{
 await page.goto('http://127.0.0.1:5211/tests/arch/'+(process.env.RAW?'?raw':''))
 await page.waitForFunction(()=>window.ready,null,{timeout:12000})
 await page.waitForTimeout(350)
 for(const key of (list.length?list:Object.keys(presets))){
  const p=presets[key]
  if(!p)continue
  await page.evaluate(([pos,mode])=>window.place(pos,mode),[p,key.endsWith('night')?2:key.endsWith('rain')?1:0])
  await page.waitForTimeout(280)
  await page.screenshot({path:'tests/arch/'+key+'.png'})
  console.log(key,await page.evaluate(()=>window.info))
 }
}finally{await browser.close()}
