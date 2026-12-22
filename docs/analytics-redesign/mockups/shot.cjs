// Takes the pictures of the mockups. Usage: node shot.cjs <outdir> [name ...]
const { chromium } = require('playwright');
const path = require('path');
const SHOTS = [
  ['a', 'a.html', 1366], ['a', 'a.html', 1024], ['a-cols', 'a.html?s=cols', 1366],
  ['b', 'b.html', 1366], ['b', 'b.html', 1024], ['b-rooms', 'b.html?v=rooms', 1366],
  ['c', 'c.html', 1366], ['c', 'c.html', 1024], ['c-menu', 'c.html?s=menu', 1366],
  ['d', 'd.html', 1366], ['d', 'd.html', 1024], ['d-days', 'd.html?v=month', 1366],
];
(async () => {
  const out = process.argv[2];
  const only = process.argv.slice(3);
  const b = await chromium.launch();
  for (const [name, url, w] of SHOTS) {
    if (only.length && !only.includes(name)) continue;
    const p = await b.newPage({ viewport: { width: w, height: 768 }, deviceScaleFactor: 2 });
    p.on('console', (m) => m.type() === 'error' && console.log(name, m.text()));
    p.on('pageerror', (e) => console.log(name, String(e)));
    await p.goto('file://' + path.join(__dirname, url.split('?')[0]) + (url.includes('?') ? '?' + url.split('?')[1] : ''));
    await p.screenshot({ path: path.join(out, `${name}-${w}.png`) });
    await p.close();
  }
  await b.close();
})();
