// biome-ignore-all lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
// Scenario W of bench/tableview-e2e.mjs: a table with an own row, a percentage and months put on a form with «Βάλ' το σε
// έντυπο…»; the paper has the headings and numbers of the screen. Fake data only. Dev only.
import path from 'path';
import { wait } from './levels-kit.mjs';
import { closePanel, grid, view } from './tableview-kit.mjs';
import {
  clean,
  esc,
  flat,
  menuItem,
  missingIn,
  newest,
  range,
  rowsView,
  saveView,
  step,
} from './tableview-flex-kit.mjs';

export async function flexForm(run, a) {
  await run(
    'W',
    'a form from a table with an own row, a percentage and months: same headings and numbers',
    async (ok) => {
      // the view the page opens with may be a chart by now: no wait for a table before the view is chosen
      await a.clearToasts();
      await a.nav('Αναλύσεις');
      await wait(1200);
      await view(a, 'Υπηρεσίες του μήνα ανά θάλαμο');
      const table = a.page.locator('.tv__look button', { hasText: 'Πίνακας' });
      if ((await table.getAttribute('aria-pressed')) !== 'true') await table.click();
      await wait(600);
      await range(a, '01/11/2026', '31/12/2026');
      await step(a, 'Ανά μήνα');
      await closePanel(a);
      await saveView(a, 'Δύο μήνες ανά θάλαμο');
      await rowsView(a, 'Δύο μήνες ανά θάλαμο', 'Μήνες με γραμμή', [['Θ1 + Θ2', 'sum', ['Θ1', 'Θ2']]]);
      let g = await grid(a);
      const pid = await a.page.evaluate(
        () =>
          [...document.querySelectorAll('table.tv__t [data-head]')].find((b) => b.innerText.trim() === 'Στρατιώτες')
            ?.dataset.head,
      );
      await menuItem(a, pid, 'Αριθμό και ποσοστό');
      await esc(a);
      g = await grid(a);
      await a.shot('flex-form-table');
      ok(
        g.rows.some((r) => r.cls.includes('--mine')),
        `own row on the screen: ${g.rows.map((r) => r.cells[0]).join(', ')}`,
      );
      ok(
        g.rows.some((r) => r.cells.some((c) => c.includes('%'))),
        'percentage on the screen; heads: ' + g.heads.join(' · '),
      );
      await a.clearToasts();
      await a.page.locator('.tv__dock').getByRole('button', { name: "Βάλ' το σε έντυπο…" }).click();
      await wait(600);
      await a.page
        .getByText('Σε νέο έντυπο')
        .click()
        .catch(() => {});
      await a.page.fill('#a2f-name', 'Μήνες ανά θάλαμο');
      await a.shot('flex-form-dialog');
      const dialog = flat(await a.page.locator('[role=dialog]').innerText());
      await a.click("Βάλ' το στο έντυπο");
      await wait(1500);
      await a.shot('flex-form-page');
      await a.clearToasts();
      const since = Date.now() - 1000;
      await a.click('Αποθήκευση και Βγάλε');
      await wait(3000);
      const f = newest(a, since);
      const lost = f ? missingIn(f, g) : ['no file'];
      ok(
        !lost.length,
        `the paper (${f && path.basename(f)}) has every line and heading of the screen${lost.length ? '; missing ' + lost.join(' | ') + ' · dialog: ' + dialog.slice(0, 300) : ''}`,
      );
      clean(a, ok, 'form');
    },
  );
}
