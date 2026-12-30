// real use: lead the yellow one around, hop, hover the door; then continuous scroll, timed with nothing else running
import p from 'puppeteer-core'
const m=process.argv[2]=='mob', look=process.argv[3]!='time'
const b = await p.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
const g = await b.newPage(); await g.setViewport(m?{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true}:{width:1440,height:810}); g.on('pageerror',e=>console.log('ERR',e.message))
const w=t=>new Promise(r=>setTimeout(r,t)), s=n=>g.screenshot({path:`shots/play-${n}.png`})
await g.goto('http://localhost:5640/'); await g.waitForFunction('window.__t')
if(look){ await w(500); await s('intro'); await w(2600)
  await g.mouse.move(900,600,{steps:5}); await w(700); await g.mouse.move(1150,380,{steps:20}); await w(500); await s('lead'); await g.mouse.click(1150,380); await w(420); await s('hop')
  await g.evaluate(()=>scrollTo(0,1e6)); await w(1800); await g.mouse.move(720,740); await w(900); await s('end'); await g.hover('.enter'); await w(700); await s('cheer')
  await g.setViewport({width:1024,height:700}); await w(500); await g.evaluate(()=>{scrollTo(0,0)}); await w(1500); await s('resize'); console.log(JSON.stringify(await g.evaluate(()=>__t.info())))
} else { await w(2800); console.log(m?'mob':'desk',JSON.stringify(await g.evaluate(()=>new Promise(r=>{const d=[];let l=performance.now(),k=0;const t=n=>{d.push(n-l);l=n;scrollBy(0,innerHeight/34);++k<420?requestAnimationFrame(t):(d.sort((a,b)=>a-b),r({median:d[210],p95:d[399],p99:d[415],end:__t.phase(),...__t.info()}))};requestAnimationFrame(t)})))) 
 if(!m)console.log('final',JSON.stringify(await g.evaluate(()=>new Promise(r=>{scrollTo(0,1e6);const d=[];let l=performance.now(),k=0;const t=n=>{d.push(n-l);l=n;++k<200?requestAnimationFrame(t):(d.sort((a,b)=>a-b),r({median:d[100],p95:d[190],...__t.info()}))};requestAnimationFrame(t)})))) }
await b.close()
