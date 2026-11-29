const { chromium } = require('playwright');
// usage: node shot.js prefix "slide:ms,..."  (slides visited in order; each slide starts 20 s after the previous one)
(async () => {
  const [pre, list] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + __dirname + '/dist3/index_offline.html?video=1');
  await p.addStyleTag({ content: 'body{padding:0!important}' });
  await p.evaluate(async () => { await window.__pres.booted; dispatchEvent(new Event('resize')); window.__pres.start(); });
  let cur = 0, base = 0, k = 0;
  for (const it of list.split(',')) {
    const [s, ms] = it.split(':').map(Number);
    while (cur < s) { cur++; base += 20000; await p.evaluate(([i, t]) => window.__pres.go(i, t), [cur, base]); }
    const t0 = Date.now();
    await p.evaluate(t => window.__pres.at(t), base + ms);
    await p.screenshot({ path: `${pre}_${String(k++).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 82 });
    if (k === 1) console.log('frame ms', Date.now() - t0);
  }
  console.log('errors:', errs.slice(0, 6));
  await b.close();
})();
