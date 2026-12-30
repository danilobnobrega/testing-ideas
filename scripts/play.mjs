// real use: a slow comb, then continuous scroll, timed with nothing else running
import p from 'puppeteer-core'
const m=process.argv[2]=='mob'
const b = await p.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
const g = await b.newPage(); await g.setViewport(m?{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true}:{width:1440,height:810}); g.on('pageerror',e=>console.log('ERR',e.message))
await g.goto('http://localhost:5630/'); await g.waitForFunction('window.__t'); const w=t=>new Promise(r=>setTimeout(r,t)); await w(400)
if(!m){ await g.mouse.move(1430,700); await g.mouse.move(1330,560,{steps:8}); await g.mouse.move(1265,430,{steps:14}); await g.screenshot({path:'shots/play-comb.png'}); await g.mouse.move(900,400,{steps:6}); await w(90); await g.screenshot({path:'shots/play-release.png'}); await g.mouse.click(1080,560); await w(260); await g.screenshot({path:'shots/play-punch.png'}) }
console.log(m?'mob':'desk',JSON.stringify(await g.evaluate(()=>new Promise(r=>{const d=[];let l=performance.now(),k=0;const t=n=>{d.push(n-l);l=n;scrollBy(0,26);++k<300?requestAnimationFrame(t):(d.sort((a,b)=>a-b),r({median:d[150],p95:d[285],...__t.info()}))};requestAnimationFrame(t)}))))
await b.close()
