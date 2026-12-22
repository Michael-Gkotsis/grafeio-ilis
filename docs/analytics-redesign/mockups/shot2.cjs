// Takes the pictures of the detailed mockups (detail.html). Usage: node shot2.cjs <outdir> [name ...]
const { chromium } = require('playwright');
const path = require('path');
const W = 1366, N = 1024;
const SHOTS = [
  ['01-main', 'v=month', W], ['01-main', 'v=month', N],
  ['02-views', 'v=month&s=views', W], ['02-views', 'v=month&s=views', N],
  ['03-new-view', 'v=month&s=new', W],
  ['04-changed', 'v=month&s=changed', W],
  ['05-columns', 'v=month&s=cols', W], ['05-columns', 'v=month&s=cols', N],
  ['06-find-column', 'v=month&s=find', W],
  ['07-heading-menu', 'v=month&s=hmenu', W],
  ['08-rows', 'v=people&s=rows', W],
  ['09-people', 'v=people', W], ['09-people', 'v=people', N],
  ['10-own-percent', 'v=people&s=own', W], ['10-own-percent', 'v=people&s=own', N],
  ['11-own-formula', 'v=people&s=own2', W],
  ['12-filters', 'v=people&s=filters', W],
  ['13-period', 'v=month&s=period', W],
  ['14-meaning', 'v=month&s=mean', W],
  ['15-who', 'v=month&s=who', W], ['15-who', 'v=month&s=who', N],
  ['16-rooms', 'v=rooms', W], ['17-rooms-turned', 'v=rooms&s=turn', W],
  ['18-empty', 'v=people&s=empty', W], ['19-loading', 'v=people&s=loading', W], ['20-error', 'v=month&s=error', W],
];
(async () => {
  const out = process.argv[2];
  const only = process.argv.slice(3);
  const b = await chromium.launch();
  for (const [name, q, w] of SHOTS) {
    if (only.length && !only.includes(name)) continue;
    const p = await b.newPage({ viewport: { width: w, height: 768 }, deviceScaleFactor: 2 });
    p.on('console', (m) => m.type() === 'error' && console.log(name, m.text()));
    p.on('pageerror', (e) => console.log(name, String(e)));
    await p.goto('file://' + path.join(__dirname, 'detail.html') + '?' + q);
    await p.screenshot({ path: path.join(out, `${name}-${w}.png`) });
    await p.close();
  }
  await b.close();
})();
