import { chromium, devices } from 'playwright';
import { preview } from 'vite';
const server = await preview({ root: '/home/user/CityOfTheNile', build:{outDir:process.env.DIST||'dist'}, logLevel:'error', preview: { port: 5263, strictPort: true, host: '127.0.0.1' } });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const off of (process.env.MODES||'on,off').split(',')) {
  const { defaultBrowserType, ...how } = devices['Pixel 7'];
  const p = await (await b.newContext({...how, serviceWorkers:'block'})).newPage();
  p.on('console', (m) => { if (!/ReadPixels/.test(m.text())) console.log('  ', Date.now()%100000, m.type(), m.text().slice(0, 300)); });
  if (off==='off') await p.route('**/live/*.bin', (r) => r.fulfill({status:404}));
  await p.addInitScript(() => { Error.stackTraceLimit=60; addEventListener('webglcontextlost', () => console.log('LOST'), true); const w=console.warn; console.warn=(...a)=>{ if(String(a).includes('BindGroup')) a.push(new Error().stack.split('\n').slice(7,20).map(l=>l.trim().split(' ')[1]).join(' < ')); w(...a); }; });
  p.on('pageerror',e=>console.log('PE',e.message)); await p.goto('http://127.0.0.1:5263/?hooks=1');
  await p.waitForSelector('[data-screen="title"]');
  const t0 = Date.now();
  await p.evaluate(() => window.__nileApp.start('dev','standard'));
  let lifted = 0, settled = 0, st;
  while (Date.now() - t0 < 45000) {
    st = await p.evaluate(() => ({ l: document.querySelector('.map-veil')?.className, s: window.__nileApp.map()?.renderer()?.stats }));
    if (!lifted && /is-lifted/.test(st.l||'')) lifted = Date.now() - t0;
    if (lifted && !settled && st.s?.chunksPending === 0) { settled = Date.now() - t0; break; }
    await p.waitForTimeout(200);
  }
  await p.waitForTimeout(4000);
  const n0 = await p.evaluate(() => window.__nileApp.map().renderer().stats.scene?.painted);
  await p.waitForTimeout(6000);
  st = await p.evaluate(() => window.__nileApp.map().renderer().stats);
  console.log(Date.now()%100000, off, 'lifted', lifted, 'settled', settled, 'painted in 6 s', st.scene.painted - n0, JSON.stringify(st));
  await p.screenshot({ path: process.env.S + '/game-' + off + '.png' });
  await p.context().close();
}
await b.close(); await server.close?.(); process.exit(0);
