// biome-ignore-all lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
// Scenario U of bench/tableview-e2e.mjs: how a view opens, and the area «Από τις Αναλύσεις» of «Σήμερα». Fake data only.
import { wait } from './levels-kit.mjs';
import { analyses, grid, setPrefs, start, view } from './tableview-kit.mjs';
import { clean, flat, saveView } from './tableview-flex-kit.mjs';

const chartOn = async (a) =>
  (await a.page.locator('.tv__chart .chart__svg').count()) > 0 && (await a.page.locator('table.tv__t').count()) === 0;
const menuRow = async (a, button, text) => {
  await a.page.getByRole('button', { name: button, exact: true }).click();
  await wait(400);
  await a.page.locator('[role=menu]').getByText(text, { exact: true }).first().click();
  await wait(900);
};
const openAs = (a, how) => menuRow(a, 'Περισσότερα για την προβολή', how);
const card = (a, name) => a.page.locator('.tvt__card', { has: a.page.locator('.tvt__name', { hasText: name }) });
const cards = (a) =>
  a.page.evaluate(() =>
    [...document.querySelectorAll('.tvt__card')].map(
      (c) => c.querySelector('.tvt__name').innerText.trim() + (c.classList.contains('tvt__card--wide') ? ' [όλο]' : ''),
    ),
  );
/** The geometry of «Σήμερα»: nothing wider than its card, no scroll of the page to the side. */
const shape = (a) =>
  a.page.evaluate(() => ({
    page: document.documentElement.scrollWidth - window.innerWidth,
    over: [...document.querySelectorAll('.tvt__card')].filter((c) => c.scrollWidth > c.clientWidth + 1).length,
    cut: [...document.querySelectorAll('.tvt__card th, .tvt__card td, .tvt__name button')]
      .filter((c) => c.scrollWidth > c.clientWidth + 1)
      .map((c) => c.innerText),
  }));

async function openToday(a) {
  await a.nav('Σήμερα');
  await a.page.locator('.tvt').waitFor({ timeout: 8000 });
  await wait(2500);
}

export async function flexToday(run, a) {
  await run(
    'U',
    'a view opens as a chart; «Σήμερα»: 3 cards, order, width, remove, undo, numbers of the page, two sizes, light and dark',
    async (ok) => {
      await openToday(a);
      const fresh = flat(await a.page.locator('.tvt').innerText());
      ok(
        (await a.page.locator('.tvt__card').count()) === 0 && /^Από τις Αναλύσεις \+ Πρόσθεσε προβολή$/.test(fresh),
        `no stored field: one line only: «${fresh}»`,
      );
      await a.shot('flex-today-empty');
      // an own view saved as a chart
      await analyses(a);
      await view(a, 'Σήμερα ανά θάλαμο');
      // a change, so «Αποθήκευση ως…» is there; the switch of the chart alone does not change a view
      await a.page.locator('table.tv__t [data-head]', { hasText: 'Δύναμη' }).first().click();
      await a.page.locator('[role=menu]').getByText('Από το μεγαλύτερο', { exact: true }).click();
      await wait(900);
      await a.page.locator('.tv__look button', { hasText: 'Γράφημα' }).click();
      await wait(900);
      await saveView(a, 'Θάλαμοι με γράφημα');
      await openAs(a, 'Γράφημα');
      // a ready view too: kept on this PC
      await view(a, 'Ο μήνας μέρα με τη μέρα');
      await openAs(a, 'Γράφημα');
      const prefs = await a.page.evaluate(() => JSON.parse(localStorage.getItem('grafeio.prefs') || '{}'));
      ok(
        !!prefs.tvLook && Object.keys(prefs.tvLook).length === 1,
        `the ready view is kept in grafeio.prefs: ${JSON.stringify(prefs.tvLook).slice(0, 120)}`,
      );
      await a.stop();
      await start(a);
      // the first view opens as a chart now, so there is no table to wait for
      await a.nav('Αναλύσεις');
      await a.page.locator('.tv__chart .chart__svg').waitFor({ timeout: 8000 });
      ok(true, 'after a restart the first view (ready) opens as a chart');
      await view(a, 'Θάλαμοι με γράφημα');
      ok(await chartOn(a), 'after a restart the own view opens as a chart');
      await view(a, 'Ο μήνας μέρα με τη μέρα');
      ok(await chartOn(a), 'after a restart the ready view opens as a chart');
      await view(a, 'Υπηρεσίες του μήνα ανά θάλαμο');
      ok(!(await chartOn(a)), 'another view still opens as a table');
      const page = await grid(a);
      // «Σήμερα»: chart, table, wide
      await openToday(a);
      await a.page.getByRole('button', { name: '+ Πρόσθεσε προβολή' }).click();
      await wait(1000);
      const dlg = a.page.locator('[role=dialog]');
      await a.shot('flex-today-pick');
      for (const name of ['Θάλαμοι με γράφημα', 'Υπηρεσίες του μήνα ανά θάλαμο', 'Σήμερα ανά θάλαμο']) {
        await dlg.locator('.tvt__tick', { has: a.page.getByText(name, { exact: true }) }).click();
        await wait(300);
      }
      await dlg.getByRole('button', { name: 'Αποθήκευση' }).click();
      await wait(2500);
      const first = await cards(a);
      ok(first.length === 3, `three cards: ${first.join(' | ')}`);
      ok((await card(a, 'Θάλαμοι με γράφημα').locator('.chart__svg').count()) > 0, 'the chart view is a chart card');
      ok(
        (await card(a, 'Υπηρεσίες του μήνα ανά θάλαμο').locator('table').count()) > 0,
        'the table view is a table card',
      );
      await menuRow(a, 'Περισσότερα: Υπηρεσίες του μήνα ανά θάλαμο', 'Όλο');
      await wait(1200);
      ok((await cards(a)).includes('Υπηρεσίες του μήνα ανά θάλαμο [όλο]'), 'width «Όλο»');
      // the numbers of the card are the numbers of the page
      const shown = await card(a, 'Υπηρεσίες του μήνα ανά θάλαμο')
        .locator('tbody tr, tfoot tr')
        .evaluateAll((rows) => rows.map((r) => [...r.children].map((c) => c.innerText.trim())));
      const want = [...page.rows.map((r) => r.cells), ...page.end];
      const diff = shown.filter((r, i) => r.join('|') !== want[i]?.slice(0, r.length).join('|'));
      ok(
        shown.length === want.length && !diff.length,
        `the numbers of the card = the page: ${shown.length} lines; first ${shown[0]?.join(' ')}${diff.length ? '; differ ' + JSON.stringify(diff.slice(0, 2)) + ' / ' + JSON.stringify(want.slice(0, 2)) : ''}`,
      );
      await a.shot('flex-today-three');
      // order, undo, remove, undo
      const before = await cards(a);
      await menuRow(a, 'Περισσότερα: ' + before[1].replace(' [όλο]', ''), 'Πιο πάνω');
      const now = await cards(a);
      ok(now[0] === before[1] && now[1] === before[0], `«Πιο πάνω»: ${now.join(' | ')}`);
      await a.page.keyboard.press('Control+z');
      await wait(1500);
      ok((await cards(a)).join() === before.join(), 'Ctrl+Z takes the order back');
      await menuRow(a, 'Περισσότερα: ' + before[0], "Βγάλ' την από το Σήμερα");
      ok((await cards(a)).length === 2, 'removed');
      const undo = a.page.locator('.toast button', { hasText: 'Αναίρεση' });
      if (await undo.count()) await undo.first().click();
      else await a.page.keyboard.press('Control+z');
      await wait(1500);
      ok((await cards(a)).join() === before.join(), '«Αναίρεση» brings it back in its place');
      // a card opens its view
      await a.page.locator('.tvt__name button', { hasText: 'Υπηρεσίες του μήνα ανά θάλαμο' }).click();
      await wait(1500);
      ok(
        (await a.page.locator('.tv__head').innerText()).includes('Υπηρεσίες του μήνα ανά θάλαμο'),
        'the name of a card opens its view',
      );
      // two sizes, light and dark
      for (const [w, h] of [
        [1024, 768],
        [1366, 768],
      ]) {
        for (const theme of ['light', 'dark']) {
          await a.stop();
          await start(a, { width: w, height: h });
          await setPrefs(a, { theme });
          await openToday(a);
          const s = await shape(a);
          ok(
            s.page <= 0 && !s.over && !s.cut.length,
            `${w}x${h} ${theme}: no side scroll, no cut text ${JSON.stringify(s)}`,
          );
          await a.page.locator('.tvt').scrollIntoViewIfNeeded();
          await a.shot(`flex-today-${w}-${theme}`);
          await a.page.locator('.tvt__card').last().scrollIntoViewIfNeeded();
          await a.shot(`flex-today-${w}-${theme}-end`);
        }
      }
      await setPrefs(a, { theme: 'light' });
      // «Αναλύσεις» closed in «Λειτουργίες»: no area
      await a.stop();
      await start(a);
      const boot = await a.page.evaluate(async () => {
        const b = await window.api.boot();
        const s = (b.state ?? b).settings;
        return window.api.run({
          t: 'setSettings',
          text: 'test',
          settings: { hide: [...(s.hide ?? []), '@2', 'analyses'] },
        });
      });
      ok(boot?.ok !== false, 'closed «Αναλύσεις»');
      await a.page.reload();
      await a.page.waitForSelector('.sidenav .navbtn');
      await a.nav('Σήμερα');
      await wait(2500);
      ok((await a.page.locator('.tvt').count()) === 0, '«Αναλύσεις» hidden: no area on «Σήμερα»');
      await a.page.evaluate(() => window.api.undo());
      clean(a, ok, 'today');
    },
  );
}
