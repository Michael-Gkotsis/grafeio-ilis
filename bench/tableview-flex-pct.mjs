// biome-ignore-all lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
// Scenario R of bench/tableview-e2e.mjs: percentages. Fake data only. Dev only.
import { wait } from './levels-kit.mjs';
import { analyses, closePanel, colOf, grid, openTool, panel, start, view, xlsx } from './tableview-kit.mjs';
import {
  clean,
  endLine,
  esc,
  excel,
  flat,
  menuItem,
  mine,
  nums,
  row,
  rowsView,
  sameExcel,
  saveView,
} from './tableview-flex-kit.mjs';

const ROOMS = 'Σήμερα ανά θάλαμο';
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
/** The numbers of a cell of the column `name` of a line. */
const at = (g, r, name) => nums((r.cells ?? r)[colOf(g, name)]);

async function addCol(a, name) {
  await openTool(a, 'cols');
  await panel(a).locator('.tv__search').fill(name);
  await wait(300);
  const box = panel(a).locator('label', { hasText: name }).first();
  if (!(await box.locator('input').isChecked())) await box.click();
  await wait(800);
  await closePanel(a);
}
const idOf = (a, name) =>
  a.page.evaluate(
    (n) =>
      [...document.querySelectorAll('table.tv__t [data-head]')].find((b) => b.innerText.trim() === n)?.dataset.head,
    name,
  );

/** Each line and «Σύνολο» of `name`: the percentage is the number divided by `baseOf(line)`. */
function check(ok, g, name, want, baseOf, both, what) {
  const lines = [...g.rows.filter((r) => !r.cls.includes('--group')), endLine(g) && { cells: endLine(g) }].filter(
    Boolean,
  );
  const wrong = lines.flatMap((r) => {
    const n = nums(r.cells[colOf(g, name)]);
    const num = want(r);
    const p = pct(num, baseOf(r));
    const got = both ? n[1] : n[0];
    const fine = Math.abs((got ?? 0) - p) < 0.06 && (!both || n[0] === num);
    return fine ? [] : [`${r.cells[0]}: «${flat(r.cells[colOf(g, name)])}» wants ${both ? num + ' ' : ''}${p}%`];
  });
  ok(
    !wrong.length,
    `${what}: ${lines.length} lines right${wrong.length ? '; wrong: ' + wrong.slice(0, 3).join(' | ') : ''}`,
  );
}

export async function flexPercent(run, a) {
  await run(
    'R',
    'percentages: each «από», «Σύνολο», split, own rows, turned, comparison, Excel, 1024x768',
    async (ok) => {
      await analyses(a);
      await view(a, ROOMS);
      await addCol(a, 'Αποσπασμένοι');
      const base = await grid(a);
      const numberOf = (name) => (r) =>
        nums(
          base.rows.concat([{ cells: endLine(base) }]).find((x) => x.cells[0] === r.cells[0]).cells[colOf(base, name)],
        )[0];
      const dyn = numberOf('Δύναμη');
      const par = numberOf('Παρόντες');
      const pid = await idOf(a, 'Παρόντες');
      ok(!!pid, `column id ${pid}`);
      // «Ποσοστό» of the Δύναμη of the line
      await menuItem(a, pid, 'Ποσοστό');
      await a.shot('flex-pct-menu');
      await esc(a);
      let g = await grid(a);
      check(ok, g, 'Παρόντες', par, dyn, false, '«Ποσοστό» από τη Δύναμη');
      await menuItem(a, pid, 'Αριθμό και ποσοστό');
      await esc(a);
      g = await grid(a);
      check(ok, g, 'Παρόντες', par, dyn, true, '«Αριθμό και ποσοστό» από τη Δύναμη');
      await a.shot('flex-pct-both');
      await menuItem(a, pid, 'Το σύνολο της στήλης');
      await esc(a);
      g = await grid(a);
      const total = nums(endLine(base)[colOf(base, 'Παρόντες')])[0];
      check(ok, g, 'Παρόντες', par, () => total, true, '«από» το σύνολο της στήλης («Σύνολο» = 100%)');
      // «Άλλη στήλη…»: of the «Κωλυόμενοι» / Δύναμη of another column
      await menuItem(a, pid, 'Άλλη στήλη…');
      await a.shot('flex-pct-picker');
      await a.page.locator('[role=menu]').getByText('Δύναμη', { exact: true }).last().click();
      await wait(700);
      await esc(a);
      g = await grid(a);
      check(ok, g, 'Παρόντες', par, dyn, true, '«από» άλλη στήλη (Δύναμη)');
      await sameExcel(a, ok, '«Αριθμό και ποσοστό»', 'pct-both.xlsx');
      const x = await excel(a, 'pct-both2.xlsx');
      const texts = x
        ? xlsx(x)[0]
            .rows.flat()
            .map((t) => flat(t).toUpperCase())
        : [];
      ok(
        texts.includes('ΠΟΣΟΣΤΟ ΠΑΡΟΝΤΩΝ'),
        `Excel has the column «ΠΟΣΟΣΤΟ ΠΑΡΟΝΤΩΝ»: ${texts.filter((t) => t.includes('ΠΑΡΟΝΤ')).join(' | ')}`,
      );
      // with own rows
      await saveView(a, 'Ποσοστά των θαλάμων');
      await rowsView(a, 'Ποσοστά των θαλάμων', 'Ποσοστά με γραμμή', [['Θ1 + Θ2', 'sum', ['Θ1', 'Θ2']]]);
      g = await grid(a);
      const sum = mine(g)[0];
      const [t1, t2] = [row(g, 'Θ1'), row(g, 'Θ2')];
      const n = at(g, sum, 'Παρόντες');
      ok(
        n[0] === at(g, t1, 'Παρόντες')[0] + at(g, t2, 'Παρόντες')[0] &&
          Math.abs(n[1] - pct(n[0], at(g, sum, 'Δύναμη')[0])) < 0.06,
        `own row «${flat(sum.cells[colOf(g, 'Παρόντες')])}»: percentage made again from the counts`,
      );
      await a.shot('flex-pct-own');
      // turned
      await a.page.locator('table.tv__t [data-turn]').click();
      await wait(900);
      const t = await grid(a);
      const line = t.rows.find((r) => r.cells[0].startsWith('Παρόντες'));
      const k = t.heads.indexOf('Θ1');
      ok(
        !!line && flat(line.cells[k]) === flat(t1.cells[colOf(g, 'Παρόντες')]),
        `turned: Θ1 Παρόντες «${flat(line?.cells[k])}» as before «${flat(t1.cells[colOf(g, 'Παρόντες')])}»`,
      );
      await a.shot('flex-pct-turned');
      await sameExcel(a, ok, 'percentage turned', 'pct-turned.xlsx');
      await a.page.locator('table.tv__t [data-turn]').click();
      await wait(900);
      // comparison of Θ1 and Θ2
      await openTool(a, 'compare');
      await wait(200);
      for (const room of ['Θ1', 'Θ2']) {
        await a.page
          .locator('.tv__cmp-list .tv__tick')
          .filter({ has: a.page.getByText(room, { exact: true }) })
          .click();
        await wait(700);
      }
      await a.page.locator('.tv__cmp-diff input').check();
      await wait(900);
      await closePanel(a);
      const c = await grid(a);
      await a.shot('flex-pct-compare');
      const l = c.rows.find((r) => r.cells[0].startsWith('Παρόντες'));
      const [x1, x2, d] = [c.heads.indexOf('Θ1'), c.heads.indexOf('Θ2'), c.heads.indexOf('Διαφορά')];
      ok(!!l && x1 > 0 && d > 0, `comparison: ${c.heads.join(' | ')} / ${l?.cells.map(flat).join(' | ')}`);
      if (l && d > 0) {
        const [p1, p2] = [nums(l.cells[x1])[1], nums(l.cells[x2])[1]];
        const diff = nums(l.cells[d]);
        ok(
          diff.some((v) => Math.abs(v - (p2 - p1)) < 0.06),
          `«Διαφορά» of the percentages ${flat(l.cells[d])} = ${p2} − ${p1}`,
        );
      }
      await sameExcel(a, ok, 'percentage comparison', 'pct-compare.xlsx');
      // a split over time: what the percentage does there
      await view(a, 'Υπηρεσίες του μήνα ανά θάλαμο');
      let s = await grid(a);
      const sid = await idOf(a, 'Υπηρεσίες');
      await menuItem(a, sid, 'Αριθμό και ποσοστό');
      await a.shot('flex-pct-split-menu');
      await esc(a);
      s = await grid(a);
      const tot = nums(endLine(s)[colOf(s, 'Υπηρεσίες')])[0];
      check(
        ok,
        s,
        'Υπηρεσίες',
        (r) => nums(r.cells[colOf(s, 'Υπηρεσίες')])[0],
        () => tot,
        true,
        'a duty count «από» το σύνολο',
      );
      await openTool(a, 'period');
      await panel(a)
        .getByRole('button', { name: 'Ανά εβδομάδα', exact: true })
        .or(panel(a).getByRole('radio', { name: 'Ανά εβδομάδα', exact: true }))
        .click();
      await wait(900);
      await closePanel(a);
      s = await grid(a);
      await a.shot('flex-pct-split');
      ok(
        s.heads.some((h) => /\d\d\/\d\d/.test(h)),
        `split by week with a percentage: ${s.heads.join(' | ')} / ${s.rows[0].cells.map(flat).join(' | ')}`,
      );
      await sameExcel(a, ok, 'percentage and split', 'pct-split.xlsx');
      // 1024x768
      await a.stop();
      await start(a, { width: 1024, height: 768 });
      await analyses(a);
      await view(a, ROOMS);
      await addCol(a, 'Αποσπασμένοι');
      for (const name of ['Παρόντες', 'Κωλυόμενοι', 'Απόντες', 'Σε υπηρεσία']) {
        await menuItem(a, await idOf(a, name), 'Αριθμό και ποσοστό');
        await esc(a);
      }
      await a.shot('flex-pct-1024');
      const box = await a.page.evaluate(() => {
        const b = document.querySelector('.tv__box');
        const cut = [...document.querySelectorAll('table.tv__t th, table.tv__t td')].filter(
          (c) => c.scrollWidth > c.clientWidth + 1,
        ).length;
        return {
          over: b.scrollWidth - b.clientWidth,
          page: document.documentElement.scrollWidth - window.innerWidth,
          cut,
        };
      });
      ok(box.page <= 0 && !box.cut, `1024: no page scroll to the side, no cut cell (${JSON.stringify(box)})`);
      await a.stop();
      await start(a);
      clean(a, ok, 'percentages');
    },
  );
}
