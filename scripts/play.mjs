// combing, tapping and mid-morph frames, plus frame rate with nothing else running
import p from 'puppeteer-core'
const b = await p.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
const g = await b.newPage(); await g.setViewport({width:1440,height:810}); g.on('pageerror',e=>console.log('ERR',e.message))
await g.goto('http://localhost:5610/'); await g.waitForFunction('window.__fur'); const w=t=>new Promise(r=>setTimeout(r,t))
const s=n=>g.screenshot({path:`shots/play-${n}.png`})
await w(600); await g.mouse.move(800,250); await g.mouse.move(1250,480,{steps:14}); await s(0)
await w(900); await g.mouse.click(1080,400); await w(180); await s(1)
let n=2; for(const t of [.5,1.5,2.5,3.5,4.5]){ await g.evaluate(t=>{let a=0,z=document.documentElement.scrollHeight;for(let i=0;i<24;i++){const m=(a+z)/2;scrollTo(0,m);__fur.phase()<t?a=m:z=m}__fur.jump()},t); await w(350); await s(n++) }
await g.evaluate(()=>scrollTo(0,0)); await w(1200)
console.log(await g.evaluate(()=>new Promise(r=>{const d=[];let l=performance.now(),k=0;const t=n=>{d.push(n-l);l=n;scrollBy(0,18);++k<260?requestAnimationFrame(t):(d.sort((a,b)=>a-b),r({median:d[130],p95:d[247],...__fur.info()}))};requestAnimationFrame(t)})))
await g.focus('.hero .btn'); await b.close()
