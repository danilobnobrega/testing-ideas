import p from 'puppeteer-core'
const [,, mode='desk', ...pts] = process.argv, m = mode=='mob'
const b = await p.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
const g = await b.newPage(); await g.setViewport(m?{width:390,height:844,deviceScaleFactor:2,hasTouch:true,isMobile:true}:{width:1440,height:810}); let n=0
g.on('console',e=>e.type()=='error'&&n++<4&&console.log(e.text().slice(0,700))); g.on('pageerror',e=>console.log('ERR',e.stack.slice(0,500)))
await g.goto('http://localhost:5640/'); await g.waitForFunction('window.__t',{timeout:15000}); const w=t=>new Promise(r=>setTimeout(r,t))
for(const s of (pts.length?pts.map(Number):[0,.5,1,1.5,2,2.5,3,3.5,4,4.5,5])){
  await g.evaluate(t=>{let a=0,z=document.documentElement.scrollHeight;if(t){for(let i=0;i<26;i++){const m=(a+z)/2;scrollTo(0,m);__t.phase()<t-1e-3?a=m:z=m}}else scrollTo(0,0);__t.settle()},s)
  await w(250); await g.screenshot({path:`shots/${mode}-${s}.png`}); console.log(s,JSON.stringify(await g.evaluate(()=>__t.info())))
}
await b.close()
