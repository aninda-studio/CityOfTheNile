import { chromium, devices } from 'playwright';
import { preview } from 'vite';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const { defaultBrowserType, ...how } = devices['Pixel 7'];
let port = 5263;
for (const d of process.env.DISTS.split(',')) {
const server = await preview({ root: '/home/user/CityOfTheNile', build:{outDir:process.env.S+'/'+d}, logLevel:'error', preview: { port: ++port, strictPort: true, host: '127.0.0.1' } });
const cx = await b.newContext({...how, serviceWorkers:'block'}); const p = await cx.newPage();
await p.goto(`http://127.0.0.1:${port}/?hooks=1`);
await p.waitForSelector('[data-screen="title"]');
const t0 = Date.now();
await p.evaluate(() => { const R=WebGL2RenderingContext.prototype, rp=R.readPixels; window.__rp=0; R.readPixels=function(...a){const t=performance.now(); rp.apply(this,a); window.__rp+=performance.now()-t; (window.__rps??=[]).push(Math.round(performance.now()-t));}; window.__nileApp.start('dev','standard'); });
await p.waitForFunction(() => /is-lifted/.test(document.querySelector('.map-veil')?.className||''), null, {timeout:60000});
console.log(d, 'lifted', Date.now()-t0, await p.evaluate(()=>[window.__rp, window.__rps?.join(), window.__nileApp.map().renderer().stats.scene?.painted].join(' ')));
const seq=[]; for(let i=0;i<14;i++){ await p.waitForTimeout(900); seq.push(await p.evaluate(()=>{const s=window.__nileApp.map().renderer().stats; const r=window.__nileApp.map().renderer(); const sc=r.scene; return s.chunksPending+(sc? '('+[sc.photos.pending, sc.land.settled, sc.living?.waiting, sc.figures.painted, sc.living?.figures?.figures].join('/')+')':'')}));} console.log(seq.join(' ')); await cx.close();
}
await b.close(); process.exit(0);
