// 3D-сцена панели входа (project/assets/auth/login-scene.webp): трассировка света в Chrome, без установки программ.
// Состав, цвета и камера — scene.js. Черновик (~30 с): node run.mjs d '{"scene":"R","w":1200,"h":736,"spp":50}'
// Чистовик (~5 мин): node run.mjs f '{"scene":"R","w":2000,"h":1227,"spp":460,"espp":300,"raw":1,"exp":1.02}' ff '{"fn":"finish","src":"f","w":2000,"h":1227,"exp":1.02,"q":0.88}'
// Результат — в папке out/ (в git не входит).
import { createRequire } from 'node:module';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const D=path.dirname(fileURLToPath(import.meta.url));const pp=createRequire(import.meta.url)('puppeteer-core');
fs.mkdirSync(path.join(D,'out'),{recursive:true});const srv=http.createServer((q,s)=>{const u=decodeURIComponent(q.url.split('?')[0]);if(q.method==='PUT'){const f=fs.createWriteStream(path.join(D,'out',path.basename(u)));q.pipe(f);f.on('finish',()=>s.end('ok'));return;}const f=path.join(D,u);if(!f.startsWith(D)||!fs.existsSync(f)){s.statusCode=404;return s.end();}s.setHeader('content-type',f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':'application/octet-stream');fs.createReadStream(f).pipe(s);});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const b=await pp.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,protocolTimeout:0,args:['--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu','--use-angle='+(process.env.ANGLE||'d3d11'),'--disable-gpu-watchdog','--js-flags=--max-old-space-size=8192']});
const p=await b.newPage();p.on('console',m=>console.log(m.text()));p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(`http://127.0.0.1:${srv.address().port}/page.html`);const jobs=process.argv.slice(2);
try{for(let i=0;i<jobs.length;i+=2){const t=Date.now();const r=await p.evaluate((n,o)=>(o.fn?window[o.fn](n,o):shoot(n,o)),jobs[i],JSON.parse(jobs[i+1]));console.log(jobs[i],JSON.stringify(r),((Date.now()-t)/1000).toFixed(1)+' c');}}catch(e){console.log('FAIL',e.message.slice(0,3000));}
await b.close();srv.close();process.exit(0);
