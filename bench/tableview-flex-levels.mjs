// biome-ignore-all lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
// Scenario V of bench/tableview-e2e.mjs: a Ταξιαρχία over two Μονάδες, one of them over two Λόχοι. Offices are made and
// packages travel through files (api calls); what is checked is read from the screen. Fake data only. Dev only.
import fs from 'fs';
import path from 'path';
import { FILES, Office, retag, wait } from './levels-kit.mjs';
import { analyses, colOf, giveViews, grid, start, view, viewNames } from './tableview-kit.mjs';
import { api, clean, done, endLine, esc, flat, menuItem, nums, sameExcel } from './tableview-flex-kit.mjs';

const SPEC = {
  T: { dir: 'fbrig', name: '1η Ταξιαρχία', tier: 50, level: 'brigade', up: null, n: 8, pre: 'Τ' },
  U1: { dir: 'funit1', name: '501 Τάγμα', tier: 40, level: 'unit', up: 'T', n: 10, pre: 'Υ' },
  U2: { dir: 'funit2', name: '502 Τάγμα', tier: 40, level: 'unit', up: 'T', n: 9, pre: 'Φ' },
  K1: { dir: 'fcomp1', name: '1ος Λόχος', tier: 30, level: 'company', up: 'U1', n: 14, pre: 'Κ' },
  K2: { dir: 'fcomp2', name: '2ος Λόχος', tier: 30, level: 'company', up: 'U1', n: 12, pre: 'Ξ' },
};

async function reload(o) {
  await o.page.reload();
  await o.page.waitForSelector('.sidenav .navbtn');
  await wait(900);
}
/** One hop: send up, take, answer down, take the answer. */
async function hop(ch, pa) {
  const d = path.join(FILES, 'f-' + ch.name + '-' + pa.name);
  fs.mkdirSync(path.join(d, 'ans'), { recursive: true });
  await ch.dlg(null, d);
  const s = done(await api(ch, 'orgSend', 'file'), 'send');
  await pa.dlg(null, s.file);
  done(await api(pa, 'orgTake', 'file'), 'take');
  const id = pa.org().children.find((c) => c.name === ch.org().self.name).id;
  await pa.dlg(null, path.join(d, 'ans'));
  const r = done(await api(pa, 'orgAnswer', id, 'file'), 'answer');
  await ch.dlg(null, r.file);
  done(await api(ch, 'orgTake', 'file'), 'take answer');
}
async function offices() {
  const O = Object.fromEntries(Object.entries(SPEC).map(([k, s]) => [k, new Office(s.dir)]));
  for (const [i, [k, s]] of Object.entries(SPEC).entries()) {
    await O[k].seed(s.n, 1, s.pre, 1);
    await retag(O[k].data, String(i + 1));
    // the views are the user's own: an office with offices below also has the one of every office
    await giveViews(
      O[k],
      Object.values(SPEC).some((other) => other.up === k),
    );
  }
  for (const [k, s] of Object.entries(SPEC)) {
    await start(O[k]);
    done(await api(O[k], 'orgSet', { tier: s.tier, name: s.name }), 'orgSet ' + k);
  }
  for (const [k, s] of Object.entries(SPEC)) {
    if (!s.up) continue;
    const file = path.join(FILES, 'Πρόσκληση ' + s.name + '.gil');
    await O[s.up].dlg(file);
    done(await api(O[s.up], 'orgInvite', s.name, s.level, s.tier), 'invite ' + k);
    await O[k].dlg(null, file);
    done(await api(O[k], 'orgOpenInvite'), 'open invite ' + k);
  }
  for (const o of Object.values(O)) await reload(o);
  return O;
}
/** The strength of every office as its own screen counts it: the «Σύνολο» of «Σήμερα ανά θάλαμο». */
async function ownNumbers(o) {
  await analyses(o);
  await view(o, 'Σήμερα ανά θάλαμο');
  const g = await grid(o);
  const at = (name) => nums(endLine(g)[colOf(g, name)])[0];
  return { total: at('Δύναμη'), present: at('Παρόντες') };
}
/** Offices together; `n` = how many, each with one cadre member. */
const add = (list) => ({
  total: list.reduce((a, b) => a + b.total, 0),
  present: list.reduce((a, b) => a + b.present, 0),
  n: list.length,
});

export async function flexLevels(run, a) {
  await run(
    'V',
    'three levels: a line = its whole subtree, ▸ opens it, «Σύνολο» once, percentage, chart, Excel',
    async (ok) => {
      await a.stop();
      const O = await offices();
      const { T, U1, K1, K2, U2 } = O;
      const own = {};
      for (const [k, o] of Object.entries(O)) own[k] = await ownNumbers(o);
      ok(
        true,
        'each office by itself: ' +
          Object.entries(own)
            .map(([k, v]) => `${k} ${v.present}/${v.total}`)
            .join(', '),
      );
      // relay: what is below a Μονάδα reaches the Ταξιαρχία in the second round
      for (let i = 0; i < 2; i++)
        for (const [c, p] of [
          [K1, U1],
          [K2, U1],
          [U1, T],
          [U2, T],
        ])
          await hop(c, p);
      await reload(T);
      await T.switchTo('Όλη η Ταξιαρχία');
      await T.nav('Αναλύσεις');
      await wait(1500);
      const names = await viewNames(T);
      const all = names.find((n) => /^Όλη η .* σήμερα$/.test(n));
      ok(!!all, 'views of the Ταξιαρχία: ' + names.join(', '));
      await view(T, all);
      let g = await grid(T);
      await T.shot('flex-levels-closed');
      const line = (name) => g.rows.find((r) => r.cells[0].includes(name));
      const at = (r, col) => nums(r?.cells[colOf(g, col)] ?? '')[0];
      // the view has no column of the soldiers' strength: it has the ΗΚΑΙ one, which counts the cadre too (1 each office)
      const got = (r) => ({ hk: at(r, 'ΗΚΑΙ: Δύναμη (με στελέχη)'), present: at(r, 'Παρόντες') });
      const same = (r, want, what) =>
        ok(
          !!r && got(r).hk === want.total + want.n && got(r).present === want.present,
          `${what}: present ${got(r).present} (wants ${want.present}), ΗΚΑΙ strength ${got(r).hk} (wants ${want.total + want.n})`,
        );
      const end = () => ({ cells: endLine(g) });
      ok(
        g.rows.length === 2,
        `one line for each office right below, closed: ${g.rows.map((r) => r.cells[0]).join(' | ')}`,
      );
      same(line('501'), add([own.U1, own.K1, own.K2]), '501 = itself and its two Λόχοι');
      same(line('502'), add([own.U2]), '502 = itself');
      same(end(), add([own.U1, own.U2, own.K1, own.K2]), '«Σύνολο» counts each office once');
      const closedEnd = endLine(g).join(' ');
      await T.page.locator('.tv__twist--btn').first().click();
      await wait(900);
      g = await grid(T);
      await T.shot('flex-levels-open');
      ok(g.rows.length > 2, `▸ opens the lines below: ${g.rows.map((r) => r.cells[0]).join(' | ')}`);
      same(line('1ος'), add([own.K1]), '1ος Λόχος');
      same(line('2ος'), add([own.K2]), '2ος Λόχος');
      ok(endLine(g).join(' ') === closedEnd, '«Σύνολο» is the same when the lines are open');
      const id = await T.page.evaluate(
        () =>
          [...document.querySelectorAll('table.tv__t [data-head]')].find((b) => b.innerText.trim() === 'Παρόντες')
            ?.dataset.head,
      );
      await menuItem(T, id, 'Αριθμό και ποσοστό');
      await esc(T);
      g = await grid(T);
      await T.shot('flex-levels-pct');
      const wrong = [...g.rows, end()].flatMap((r) => {
        const [n, p] = nums(r.cells[colOf(g, 'Παρόντες')]);
        // of the soldiers' strength: ΗΚΑΙ strength less one cadre member for each office of the line
        const cadre = r.cells[0].includes('501') && !r.cells[0].includes('Μόνο') ? 3 : r.cells[0] === 'Σύνολο' ? 4 : 1;
        const want = Math.round((n / (at(r, 'ΗΚΑΙ: Δύναμη (με στελέχη)') - cadre)) * 1000) / 10;
        return Math.abs((p ?? 0) - want) < 0.06
          ? []
          : [`${r.cells[0]} «${flat(r.cells[colOf(g, 'Παρόντες')])}» wants ${want}%`];
      });
      ok(
        !wrong.length,
        `percentage made again on each line and «Σύνολο»${wrong.length ? ': ' + wrong.join(' | ') : ''}`,
      );
      await sameExcel(T, ok, 'open tree', 'flex-levels.xlsx');
      await T.clearToasts();
      await T.page.locator('.tv__look button', { hasText: 'Γράφημα' }).click();
      await wait(1200);
      await T.shot('flex-levels-chart');
      const chart = await T.page.evaluate(() => ({
        marks: document.querySelectorAll('.tv__chart .chart__mark').length,
        text: document.querySelector('.tv__chart')?.innerText.replace(/\s+/g, ' ') ?? '',
        svg: [...document.querySelectorAll('.tv__chart svg text')].map((t) => t.textContent),
      }));
      const values = ['501', '502'].map((n) => String(got(line(n)).hk));
      ok(
        values.every((v) => chart.svg.includes(v)) && chart.svg.includes('501 Τάγμα'),
        `chart by office: the two lines with the numbers of the table (${chart.svg.join(' · ').slice(0, 200)})`,
      );
      for (const o of Object.values(O)) clean(o, ok, o.name);
      for (const o of Object.values(O)) await o.stop();
      await start(a);
    },
  );
}
