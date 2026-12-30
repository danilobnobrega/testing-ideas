import p from 'puppeteer-core'
const b = await p.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
const g = await b.newPage(); g.on('console',e=>console.log(e.text().slice(0,600))); g.on('pageerror',e=>console.log('PAGE',e.message)); g.on('requestfailed',r=>console.log('FAIL',r.url()))
const t=Date.now(); await g.goto('http://localhost:5630/'); try{await g.waitForFunction('window.__t',{timeout:25000,polling:100});await new Promise(r=>setTimeout(r,1500));console.log('ready',Date.now()-t,await g.evaluate(()=>JSON.stringify(__t.info())))}catch(e){console.log('timeout')}
await b.close()
