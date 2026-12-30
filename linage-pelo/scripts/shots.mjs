import p from 'puppeteer-core'
const [,, mode='desk', ...pts] = process.argv, m = mode=='mob'
const b = await p.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
const g = await b.newPage(); await g.setViewport(m?{width:390,height:844,deviceScaleFactor:2,hasTouch:true,isMobile:true}:{width:1440,height:810})
g.on('console',e=>['error','warn'].includes(e.type())&&(g.n=(g.n||0)+1)<4&&console.log(e.text().slice(0,900))); g.on('pageerror',e=>console.log('ERR',e.message))
await g.evaluateOnNewDocument(()=>{window.__still=1})
await g.goto('http://localhost:5610/'); await g.waitForFunction('window.__fur',{timeout:20000})
console.log(await g.evaluate(()=>{const c=document.createElement('canvas').getContext('webgl2');const e=c.getExtension('WEBGL_debug_renderer_info');return c.getParameter(e.UNMASKED_RENDERER_WEBGL)}))
const wait=t=>new Promise(r=>setTimeout(r,t))
// a point is section index (centre of it), or n.5 for the passage between two
for(const s of (pts.length?pts.map(Number):[0,.5,1,2,3,4,5])){
  await g.evaluate(s=>{const e=[...document.querySelectorAll('.s')],c=i=>{const r=e[i].getBoundingClientRect();return i==0?0:r.top+scrollY+r.height/2-innerHeight/2},i=Math.floor(s),k=s-i;scrollTo(0,k?c(i)*(1-k)+c(i+1)*k:c(i))},s)
  await wait(150); await g.evaluate('__fur.jump()'); await wait(700)
  if(!m){await g.mouse.move(s%2==1?250:900,300);await g.mouse.move(s%2==1?520:1220,430,{steps:9})}
  await g.screenshot({path:`shots/${mode}-${s}.png`})
  console.log(s,JSON.stringify(await g.evaluate(()=>({...window.__fur.info(),over:document.documentElement.scrollWidth-innerWidth}))))
}
await b.close()
