const { chromium } = require('playwright');
const { spawn } = require('child_process');
const FPS = 25, HOLD = [5.5, 6.5, 7, 7, 7, 7, 7, 7, 5];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto('file://' + __dirname + '/dist3/index_offline.html?video=1');
  await p.addStyleTag({ content: 'body{padding:0!important}' });
  await p.evaluate(async () => { await window.__pres.booted; dispatchEvent(new Event('resize')); window.__pres.start(); });
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'silent3.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
  let base = 0, n = 0;
  for (let i = 0; i < HOLD.length; i++) {
    if (i > 0) await p.evaluate(([i, t]) => window.__pres.go(i, t), [i, base]);
    const frames = Math.round(HOLD[i] * FPS);
    for (let f = 0; f < frames; f++) {
      await p.evaluate(t => window.__pres.at(t), base + f * 1000 / FPS);
      const buf = await p.screenshot({ type: 'jpeg', quality: 93 });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      n++;
    }
    base += HOLD[i] * 1000;
    console.log(`slide ${i + 1} done (${n} frames)`);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); await b.close(); console.log('frames', n);
})();
