// biome-ignore-all lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
// Scenario Q of bench/tableview-e2e.mjs: own rows. Fake data only. Dev only.
import { wait } from './levels-kit.mjs';
import {
  analyses,
  closePanel,
  colOf,
  grid,
  openTool,
  panel,
  rowKind,
  start,
  view,
  viewNames,
} from './tableview-kit.mjs';
import {
  clean,
  endLine,
  menuItem,
  mine,
  newCalc,
  nums,
  editRow,
  plain,
  row,
  rowsView,
  sameExcel,
  saveRow,
  saveView,
} from './tableview-flex-kit.mjs';

const ROOMS = 'Σήμερα ανά θάλαμο';
const COUNTS = ['Δύναμη', 'Παρόντες', 'Κωλυόμενοι', 'Απόντες', 'Σε υπηρεσία'];
const val = (g, r, name) => nums(r.cells[colOf(g, name)])[0];

export async function flexOwnRows(run, a) {
  await run(
    'Q',
    'own rows: sum, difference, with an own column, turned, days, soldiers, cadre, saved, Excel, undo',
    async (ok) => {
      await analyses(a);
      await view(a, ROOMS);
      const before = await grid(a);
      const [t1, t2] = [row(before, 'Θ1'), row(before, 'Θ2')];
      // no screen makes a new own row any more: the rows come in a saved view, as an older version stored them
      await rowsView(a, ROOMS, 'Παλιές γραμμές', [
        ['Θ1 + Θ2', 'sum', ['Θ1', 'Θ2']],
        ['Διαφορά Θ1 Θ2', 'diff', ['Θ1', 'Θ2']],
      ]);
      let g = await grid(a);
      ok(
        mine(g).length === 2,
        `the saved view shows its own rows (${mine(g)
          .map((r) => r.cells[0])
          .join()})`,
      );
      const sumRow = mine(g)[0];
      for (const c of COUNTS)
        ok(
          val(g, sumRow, c) === val(g, t1, c) + val(g, t2, c),
          `«Θ1 + Θ2» ${c}: ${sumRow?.cells[colOf(g, c)]} = ${val(g, t1, c)} + ${val(g, t2, c)}`,
        );
      ok(JSON.stringify(endLine(g)) === JSON.stringify(endLine(before)), '«Σύνολο» does not count the own row');
      const diff = mine(g)[1];
      for (const c of COUNTS)
        ok(
          val(g, diff, c) === val(g, t1, c) - val(g, t2, c),
          `«Διαφορά» ${c}: ${diff?.cells[colOf(g, c)]} = ${val(g, t1, c) - val(g, t2, c)}`,
        );
      // edit from the tab «Ποιους»: the table shows the change while it is made, «Άκυρο» takes it out
      const t3 = row(before, 'Θ3');
      await editRow(a, 'Θ1 + Θ2');
      await a.shot('flex-own-panel');
      const tickRoom = (name) =>
        panel(a)
          .locator('.tv__rowticks label')
          .filter({ has: a.page.getByText(name, { exact: true }) })
          .click();
      await tickRoom('Θ3');
      await wait(900);
      const live = await grid(a);
      ok(
        val(live, mine(live)[0], 'Δύναμη') === val(g, t1, 'Δύναμη') + val(g, t2, 'Δύναμη') + val(g, t3, 'Δύναμη'),
        `the row shows while it is changed: Δύναμη ${mine(live)[0]?.cells[colOf(live, 'Δύναμη')]}`,
      );
      await panel(a).getByRole('button', { name: 'Άκυρο' }).click();
      await wait(900);
      await closePanel(a);
      ok(JSON.stringify(await grid(a)) === JSON.stringify(g), '«Άκυρο» takes the change out');
      await editRow(a, 'Θ1 + Θ2');
      await tickRoom('Θ3');
      await saveRow(a);
      const edited = await grid(a);
      ok(
        val(edited, mine(edited)[0], 'Δύναμη') === val(g, t1, 'Δύναμη') + val(g, t2, 'Δύναμη') + val(g, t3, 'Δύναμη'),
        'the change is kept after «Αποθήκευση γραμμής»',
      );
      await a.page.locator('.tv__link', { hasText: "Πάρ' το πίσω" }).click();
      await wait(900);
      ok(JSON.stringify(await grid(a)) === JSON.stringify(g), "«Πάρ' το πίσω» takes the saved change back");
      // Michael's example: an own percentage column and an own row together
      const share = () => newCalc(a, 'Ποσοστό αποσπάσεων', 'Αποσπασμένοι', 'Δύναμη', { op: '÷', pct: true });
      await share().catch(async () => {
        await panel(a).getByRole('button', { name: 'Άκυρο' }).click();
        await openTool(a, 'cols');
        await panel(a).locator('.tv__search').fill('Αποσπασμένοι');
        await panel(a).locator('label', { hasText: 'Αποσπασμένοι' }).first().click();
        await share();
      });
      await closePanel(a);
      g = await grid(a);
      const pc = colOf(g, 'Ποσοστό αποσπάσεων');
      ok(pc > 0, `the own column is there: ${g.heads.join(', ')}`);
      await a.shot('flex-own-example');
      const aps = await (async () => {
        await openTool(a, 'cols');
        await panel(a).locator('.tv__search').fill('Αποσπασμένοι');
        await wait(300);
        const box = panel(a).locator('label', { hasText: 'Αποσπασμένοι' }).first();
        if (!(await box.locator('input').isChecked())) await box.click();
        await wait(900);
        await closePanel(a);
        return grid(a);
      })();
      const sr = mine(aps)[0];
      const pct = (r) => (val(aps, r, 'Αποσπασμένοι') / val(aps, r, 'Δύναμη')) * 100;
      ok(
        Math.abs(nums(sr.cells[colOf(aps, 'Ποσοστό αποσπάσεων')])[0] - pct(sr)) < 0.06,
        `own row «${sr.cells[0]}» percentage ${sr.cells[colOf(aps, 'Ποσοστό αποσπάσεων')]} = ${val(aps, sr, 'Αποσπασμένοι')}/${val(aps, sr, 'Δύναμη')}`,
      );
      ok(
        val(aps, sr, 'Αποσπασμένοι') ===
          val(aps, row(aps, 'Θ1'), 'Αποσπασμένοι') + val(aps, row(aps, 'Θ2'), 'Αποσπασμένοι') &&
          val(aps, sr, 'Αποσπασμένοι') > 0,
        'the own row has the αποσπάσεις of both rooms',
      );
      ok(
        Math.abs(
          nums(endLine(aps)[colOf(aps, 'Ποσοστό αποσπάσεων')])[0] -
            (val(aps, endLine(aps) && { cells: endLine(aps) }, 'Αποσπασμένοι') /
              val(aps, { cells: endLine(aps) }, 'Δύναμη')) *
              100,
        ) < 0.06,
        '«Σύνολο» percentage is made again, not added',
      );
      await a.shot('flex-own-rooms');
      await saveView(a, 'Δικές μου γραμμές');
      const saved = await grid(a);
      await sameExcel(a, ok, 'own rows', 'own-rows.xlsx');
      // turned: the own row is a column
      await a.page.locator('table.tv__t [data-turn]').click();
      await wait(900);
      const t = await grid(a);
      ok(
        t.turned && t.heads.includes('Θ1 + Θ2') && t.heads.includes('Διαφορά Θ1 Θ2'),
        `turned: the own rows are columns: ${t.heads.join(' | ')}`,
      );
      const k = t.heads.indexOf('Θ1 + Θ2');
      for (const r of t.rows) {
        const name = r.cells[0].split('\n')[0];
        const c = saved.heads.find((h) => name.startsWith(h));
        if (c)
          ok(
            r.cells[k] === mine(saved)[0].cells[colOf(saved, c)],
            `turned «${c}»: ${r.cells[k]} = ${mine(saved)[0].cells[colOf(saved, c)]}`,
          );
      }
      await a.shot('flex-own-turned');
      await sameExcel(a, ok, 'own rows turned', 'own-rows-turned.xlsx');
      await a.page.locator('table.tv__t [data-turn]').click();
      await wait(900);
      // restart
      await a.stop();
      await start(a);
      await analyses(a);
      await view(a, 'Δικές μου γραμμές');
      ok(JSON.stringify(await grid(a)) === JSON.stringify(saved), 'after a restart: the same table with the own rows');
      // delete one from its menu; «Πάρ' το πίσω», then save and Ctrl+Z
      await menuItem(a, (await grid(a)).rows.find((r) => r.cells[0] === 'Διαφορά Θ1 Θ2').key, 'Σβήσε τη γραμμή', true);
      ok(mine(await grid(a)).length === 1, 'an own row is deleted from its menu');
      await a.page.locator('.tv__link', { hasText: "Πάρ' το πίσω" }).click();
      await wait(900);
      ok(mine(await grid(a)).length === 2, "«Πάρ' το πίσω» brings it back");
      // days, soldiers, cadre
      await view(a, 'Ο μήνας μέρα με τη μέρα');
      let d = await grid(a);
      const [d1, d2] = plain(d);
      const dn = (r) => r.cells[0].replace(/\s*(σήμερα|αργία)$/, '').replace(/^([^\d\s]+)(\d)/, '$1 $2');
      await rowsView(a, 'Ο μήνας μέρα με τη μέρα', 'Μέρες με γραμμή', [['Δύο μέρες', 'sum', [dn(d1), dn(d2)]]]);
      d = await grid(a);
      const two = mine(d)[0];
      const bad = d.heads
        .slice(1)
        .filter((h) => val(d, two, h) !== undefined && val(d, two, h) !== val(d, d1, h) + val(d, d2, h));
      ok(
        !!two && !bad.length,
        `days: «Δύο μέρες» = the two days added${bad.length ? '; not for ' + bad.join(', ') : ''}`,
      );
      await a.shot('flex-own-days');
      await view(a, 'Υπηρεσίες του μήνα ανά στρατιώτη');
      let s = await grid(a);
      const [p1, p2] = plain(s);
      await rowsView(a, 'Υπηρεσίες του μήνα ανά στρατιώτη', 'Στρατιώτες με γραμμή', [
        ['Δύο άνδρες', 'sum', [p1.cells[0].split(' Στρατ')[0], p2.cells[0]]],
      ]);
      s = await grid(a);
      const men = mine(s)[0];
      for (const c of ['Υπηρεσίες', 'ΣΚ και αργίες'])
        ok(
          val(s, men, c) === val(s, p1, c) + val(s, p2, c),
          `soldiers «${c}»: ${men?.cells[colOf(s, c)]} = ${val(s, p1, c)}+${val(s, p2, c)}`,
        );
      await a.shot('flex-own-soldiers');
      // a long table: after its own row is changed and saved, the row is in sight
      await editRow(a, 'Δύο άνδρες');
      await panel(a).locator('.tv__own-name').fill('Δύο άνδρες μαζί');
      await saveRow(a);
      const covered = await a.page.evaluate(() => {
        const row = document.querySelector('.tv__r--mine').getBoundingClientRect();
        const foot = document.querySelector('table.tv__t tfoot tr th').getBoundingClientRect();
        return Math.round(row.bottom - foot.top);
      });
      ok(covered <= 1, `a long table: the saved own row is in sight, not under «Σύνολο» (${covered}px under it)`);
      await view(a, ROOMS);
      await rowKind(a, 'cadre');
      await closePanel(a);
      await saveView(a, 'Στελέχη ανά έναν');
      let c = await grid(a);
      const [c1, c2] = plain(c);
      await rowsView(a, 'Στελέχη ανά έναν', 'Στελέχη με γραμμή', [['Δύο στελέχη', 'sum', [c1.cells[0], c2.cells[0]]]]);
      c = await grid(a);
      const cm = mine(c)[0];
      const num = c.heads
        .slice(1)
        .filter((h) => nums(c1.cells[colOf(c, h)]).length === 1 && /^\d/.test(c1.cells[colOf(c, h)]));
      ok(
        !!cm && num.every((h) => val(c, cm, h) === val(c, c1, h) + val(c, c2, h)),
        `cadre: ${cm?.cells.join(' | ')} (number columns ${num.join(', ')})`,
      );
      await a.shot('flex-own-cadre');
      await sameExcel(a, ok, 'own row of cadre', 'own-rows-cadre.xlsx');
      // Ctrl+Z takes the last saved view back
      await a.page.locator('.tv__view').focus();
      await a.page.keyboard.press('Control+z');
      await wait(1200);
      await a.clearToasts();
      const names = await viewNames(a);
      ok(!names.includes('Στελέχη με γραμμή'), `Ctrl+Z takes the saved view back (${names.length} views)`);
      await a.page.keyboard.press('Control+y');
      await wait(900);
      clean(a, ok, 'own rows');
    },
  );
}
