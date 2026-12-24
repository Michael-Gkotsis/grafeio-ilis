// biome-ignore-all lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
// Scenarios J, K and I of bench/tableview-e2e.mjs: small screens, the keyboard, a unit and two companies. Fake data only.
// Dev only.
import fs from 'fs';
import path from 'path';
import { FILES, Office, retag, wait } from './levels-kit.mjs';
import {
  analyses,
  api,
  closePanel,
  colOf,
  flat,
  grid,
  headMenu,
  kv,
  num,
  openTool,
  panel,
  setPrefs,
  start,
  sum,
  view,
  viewNames,
  giveViews,
  clean,
  viewAct,
} from './tableview-kit.mjs';

/** A unit with two companies that sent their packages: the real built app, three data folders. */
async function unitWithCompanies(names, views = true) {
  const [U, K, M] = names.map((n) => new Office(n));
  await U.seed(12, 1, 'Υ', 1);
  await K.seed(20, 2, 'Κ', 1);
  await M.seed(16, 1, 'Μ', 1);
  let i = 0;
  for (const o of [U, K, M]) await retag(o.data, String(++i));
  for (const o of [U, K, M]) await (views ? giveViews(o, o === U) : kv(o.data, { tableViews: '[]' }));
  for (const o of [U, K, M]) await start(o);
  const done = (r, what) => {
    if (!r?.ok) throw new Error(what + ': ' + JSON.stringify(r).slice(0, 200));
    return r;
  };
  done(await api(U, 'orgSet', { tier: 40, name: '501 Μονάδα' }), 'orgSet unit');
  for (const [o, name] of [
    [K, '1ος Λόχος'],
    [M, '2ος Λόχος'],
  ]) {
    done(await api(o, 'orgSet', { tier: 30, name }), 'orgSet ' + name);
    const file = path.join(FILES, 'Πρόσκληση ' + name + '.gil');
    await U.dlg(file);
    done(await api(U, 'orgInvite', name, 'company', 30), 'invite');
    await o.dlg(null, file);
    done(await api(o, 'orgOpenInvite'), 'open invite');
  }
  const reload = async (o) => {
    await o.page.reload();
    await o.page.waitForSelector('.sidenav .navbtn');
    await wait(900);
  };
  const send = async (o) => {
    const d = path.join(FILES, 'up-' + o.name);
    fs.mkdirSync(d, { recursive: true });
    await o.dlg(null, d);
    const s = done(await api(o, 'orgSend', 'file'), 'send');
    await U.dlg(null, s.file);
    done(await api(U, 'orgTake', 'file'), 'take');
  };
  const answer = async (o) => {
    const d = path.join(FILES, 'down-' + o.name);
    fs.mkdirSync(d, { recursive: true });
    await U.dlg(null, d);
    const id = U.org().children.find((c) => c.name === o.org().self.name).id;
    const r = done(await api(U, 'orgAnswer', id, 'file'), 'answer');
    await o.dlg(null, r.file);
    done(await api(o, 'orgTake', 'file'), 'take answer');
  };
  for (const o of [K, M]) await send(o);
  return { U, K, M, reload, answer };
}

export async function sizesKeysOffices(run, a, times) {
  await run(
    'J',
    '1024×768, light and dark, letters «Πολύ μεγάλα», zoom 125 %: nothing cut, the panel closes',
    async (ok) => {
      for (const [tag, prefs] of [
        ['light', { theme: 'light' }],
        ['dark', { theme: 'dark' }],
        ['xl', { theme: 'light', letters: 'xl' }],
        ['zoom125', { letters: 'l', zoom: 125 }],
        ['xl-zoom125', { letters: 'xl', zoom: 125 }],
      ]) {
        await a.page.setViewportSize({ width: 1024, height: 768 });
        await setPrefs(a, prefs);
        await analyses(a);
        await view(a, 'Ο μήνας μέρα με τη μέρα');
        for (const tool of ['', 'cols', 'period']) {
          if (tool) await openTool(a, tool);
          const bad = await a.page.evaluate(() => {
            const out = [];
            const W = document.documentElement.clientWidth;
            if (document.documentElement.scrollWidth > W + 1) out.push('window scrolls sideways');
            const main = document.querySelector('.main');
            if (main && main.scrollWidth > main.clientWidth + 1)
              out.push('page scrolls sideways ' + (main.scrollWidth - main.clientWidth) + 'px');
            for (const b of document.querySelectorAll('.tv button:not(.tv__num):not(.tv__headbtn):not(.tv__rowbtn)')) {
              const r = b.getBoundingClientRect();
              if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
              if (b.closest('table, .tv__tablebox, .tv__scroll')) continue;
              if (b.scrollWidth > b.clientWidth + 2 || r.right > W + 1 || r.left < -1)
                out.push('cut: ' + (b.innerText || b.ariaLabel));
            }
            return out;
          });
          ok(!bad.length, `${tag} ${tool || 'page'}: ${bad.slice(0, 5).join(', ') || 'nothing cut'}`);
          await a.shot(`size-${tag}-${tool || 'page'}`);
          if (tool) {
            const x = a.page.locator('.tv__panel .tv__close');
            const box = await x.boundingBox();
            ok(
              !!box && box.x + box.width <= (await a.page.evaluate(() => innerWidth)) + 1,
              `${tag} ${tool}: «Κλείσε» is on the screen`,
            );
            await closePanel(a);
            ok(!(await panel(a).count()), `${tag} ${tool}: the panel closes`);
          }
        }
      }
      await setPrefs(a, { theme: 'light', letters: 'l', zoom: 100 });
      await a.page.setViewportSize({ width: 1366, height: 768 });
      clean(a, ok, 'sizes');
    },
  );

  await run('K', 'keyboard only: reach the table, open a heading menu, sort, Esc, focus comes back', async (ok) => {
    await analyses(a);
    await view(a, 'Υπηρεσίες του μήνα ανά θάλαμο');
    const active = () =>
      a.page.evaluate(() => {
        const e = document.activeElement;
        return {
          cls: e?.className || '',
          head: e?.dataset?.head || '',
          text: (e?.innerText || '').trim(),
          inMenu: !!e?.closest('[role=menu]'),
        };
      });
    await a.page.locator('.tv__view').focus();
    const inTable = () => a.page.evaluate(() => !!document.activeElement?.closest('table.tv__t'));
    let n = 0;
    while (n < 40 && !(await inTable())) {
      await a.page.keyboard.press('Tab');
      n++;
    }
    ok(await inTable(), `Tab reaches the table (${n} presses)`);
    // the button that swaps rows and columns is a tab stop of its own, before the cells
    if ((await active()).cls.includes('tv__turn')) await a.page.keyboard.press('Tab');
    for (let k = 0; k < 6; k++) await a.page.keyboard.press('ArrowUp');
    for (let k = 0; k < 8 && (await active()).head !== 'pd.duty'; k++) await a.page.keyboard.press('ArrowRight');
    ok((await active()).head === 'pd.duty', 'the arrows reach the heading «Υπηρεσίες»');
    await a.page.keyboard.press('Enter');
    await wait(400);
    ok((await active()).inMenu, `the menu opens with the focus in it (${(await active()).text})`);
    for (let k = 0; k < 12 && (await active()).text !== 'Από το μεγαλύτερο'; k++)
      await a.page.keyboard.press('ArrowDown');
    await a.page.keyboard.press('Enter');
    await wait(800);
    const g = await grid(a);
    const v = g.rows.map((r) => num(r.cells[colOf(g, 'Υπηρεσίες')]));
    ok(
      v.every((x, i) => !i || x <= v[i - 1]),
      `sorted by keyboard: ${v.join(' ')}`,
    );
    ok(
      (await active()).head === 'pd.duty',
      `after the sort the focus is on the heading again (${(await active()).cls || 'body'})`,
    );
    await a.page.keyboard.press('ArrowRight');
    await a.page.keyboard.press('ArrowRight');
    const next = (await active()).head;
    await a.page.keyboard.press('Enter');
    await wait(400);
    await a.page.keyboard.press('Escape');
    await wait(400);
    ok(
      !(await a.page.locator('[role=menu]').count()) && !!next && (await active()).head === next,
      'Esc closes the menu and the focus comes back',
    );
    clean(a, ok, 'keyboard');
  });

  await run('I', 'a unit with two companies: rows per office, totals, a view shared down', async (ok) => {
    await a.stop();
    const { U, K, M, reload, answer } = await unitWithCompanies(['unit', 'comp1', 'comp2']);
    await reload(U);
    // the unit: a view, shared down
    await analyses(U);
    await view(U, 'Υπηρεσίες του μήνα ανά θάλαμο');
    await headMenu(U, 'pd.men', 'Από το μεγαλύτερο');
    await U.page.locator('.tv__head').getByRole('button', { name: 'Αποθήκευση ως…' }).click();
    await wait(500);
    const dlg = U.page.locator('[role=dialog]');
    await dlg.locator('input[type=text], input:not([type])').first().fill('Από τη Μονάδα');
    const choices = flat(await dlg.innerText());
    await U.shot('share-dialog');
    await dlg
      .getByRole('radio', { name: /κάτω|λόχ/i })
      .or(dlg.getByRole('button', { name: /κάτω|λόχ/i }))
      .first()
      .click();
    await dlg
      .getByRole('button', { name: /^Αποθήκευση/ })
      .last()
      .click();
    await wait(900);
    ok(/Ποιος τη βλέπει/.test(choices), 'the unit is asked who sees the view');
    // «Όλη η Μονάδα»
    await U.switchTo('Όλη η Μονάδα');
    await U.nav('Αναλύσεις');
    await wait(1500);
    const names = await viewNames(U);
    ok(names.includes('Όλη η Μονάδα σήμερα'), `8 sample views with offices: ${names.join(', ')}`);
    // timed from the press on the view: `view` has fixed waits of its own
    await U.clearToasts();
    await U.page.locator('.tv__view').click();
    const item = U.page.locator('.tv__switch .tv__item').filter({ has: U.page.getByText('Όλη η Μονάδα σήμερα') });
    const t0 = Date.now();
    await item.first().click();
    await U.page
      .getByRole('rowheader', { name: '2ος Λόχος' })
      .or(U.page.locator('table.tv__t tbody tr[data-key]', { hasText: '2ος Λόχος' }))
      .first()
      .waitFor();
    times.all = Date.now() - t0;
    await wait(900);
    const g = await grid(U);
    await U.shot('all-today');
    ok(g.rows.length === 2, `one row for each office below: ${g.rows.map((r) => r.cells[0]).join(', ')}`);
    const end = g.end.find((e) => e[0].startsWith('Σύνολο'));
    const sums = g.heads
      .map((h, k) => {
        const v = g.rows.map((r) => num(r.cells[k]));
        if (!k || !end?.[k] || v.some((x) => x === null) || /,|%/.test(end[k]) || sum(v) === num(end[k])) return '';
        return `${h}: ${v.join('+')} ≠ ${end[k]}`;
      })
      .filter(Boolean);
    ok(!!end && !sums.length, `totals are the sums${sums.length ? ': ' + sums.join('; ') : ''}`);
    const k1 = g.rows.find((r) => r.cells[0].includes('1ος'));
    ok(k1?.cells.includes('20'), `1ος Λόχος has its 20 soldiers (${g.heads.join(', ')}: ${k1?.cells.join(' ')})`);
    await U.home();
    for (const o of [K, M]) await answer(o);
    await reload(K);
    await analyses(K);
    const at = await viewNames(K);
    ok(at.includes('Από τη Μονάδα'), `the view arrives at the company: ${at.join(', ')}`);
    await view(K, 'Από τη Μονάδα');
    ok((await grid(K)).rows.length > 0, "it opens with the company's own rows");
    await K.page.locator('.tv__view').click();
    await wait(400);
    const row = K.page
      .locator('li.tv__row')
      .filter({ has: K.page.getByText('Από τη Μονάδα', { exact: true }) })
      .last();
    await row.hover();
    const rowText = flat(await row.innerText());
    const locked = (await row.locator('.tv__act', { hasText: /Μετονομασία|Διαγραφή/ }).count()) === 0;
    ok(locked && /501/.test(rowText), `read only, with the name of the office above: ${rowText}`);
    await K.shot('shared-at-company');
    await viewAct(K, 'Από τη Μονάδα', 'Αντίγραφο');
    await K.page.keyboard.press('Escape');
    const mine = (await viewNames(K)).filter((n) => n.includes('Από τη Μονάδα'));
    ok(mine.length === 2, `its copy is the company's own: ${mine.join(' / ')}`);
    for (const o of [U, K, M]) clean(o, ok, o.name);
    for (const o of [U, K, M]) await o.stop();
    await start(a);
  });

  await run(
    'X',
    'a unit with no view: «Λόχοι: Δύναμη, Αποσπασμένοι» from zero in the guide, table and chart',
    async (ok) => {
      await a.stop();
      const { U, K, M, reload } = await unitWithCompanies(['guide-unit', 'guide-comp1', 'guide-comp2'], false);
      await reload(U);
      await U.nav('Αναλύσεις');
      await U.page.waitForSelector('.tv__empty');
      ok(!(await U.page.locator('table.tv__t, .tv__dock, .tv__bar').count()), 'no view: no table, bar or dock');
      await U.shot('guide-no-view');
      const press = async (sel, name) => {
        await U.page.locator(sel).getByText(name, { exact: true }).first().click();
        await wait(700);
      };
      await U.page.getByRole('button', { name: 'Φτιάξε την πρώτη σου προβολή' }).click();
      await U.page.waitForSelector('.tv__panel--guide');
      ok(!(await U.page.locator('table.tv__t').count()), 'nothing is chosen and no table shows');
      await press('.tv__panel', 'Λόχοι');
      await press('.tv__gfoot', 'Επόμενο');
      await U.page.locator('.tv__search').fill('Αποσπασμένοι');
      await press('.tv__panel', 'Αποσπασμένοι');
      await press('.tv__panel', 'Και τα δύο');
      await press('.tv__gfoot', 'Επόμενο');
      await press('.tv__panel', 'Σήμερα');
      await press('.tv__gfoot', 'Επόμενο');
      const name = await U.page.locator('.tv__gname').inputValue();
      ok(name === 'Λόχοι: Δύναμη, Αποσπασμένοι', `the proposed name: ${name}`);
      const draft = await grid(U);
      await U.shot('guide-table');
      await press('.tv__panel', 'Γράφημα');
      await U.page.waitForSelector('.tv__chart .chart__svg');
      await U.shot('guide-chart');
      await press('.tv__panel', 'Πίνακας');
      await press('.tv__gfoot', 'Αποθήκευση');
      await U.page.waitForSelector('.tv__dock');
      const g = await grid(U);
      ok(g.heads.join('|') === draft.heads.join('|'), `the view has the columns of the draft: ${g.heads.join(', ')}`);
      ok(g.heads[0] === 'Λόχος' && g.heads.includes('Δύναμη'), `one row for each company: ${g.heads[0]}`);
      ok(g.rows.length === 2, `two companies: ${g.rows.map((r) => r.cells.join(' ')).join(' / ')}`);
      ok((await viewNames(U)).includes('Λόχοι: Δύναμη, Αποσπασμένοι'), 'the view is in the list');
      await U.page.locator('.tv__look button', { hasText: 'Γράφημα' }).click();
      await U.page.waitForSelector('.tv__chart .chart__svg');
      ok((await U.page.locator('.tv__chart .chart__mark').count()) > 0, 'the saved view has a chart too');
      await U.shot('saved-chart');
      for (const o of [U, K, M]) clean(o, ok, o.name);
      for (const o of [U, K, M]) await o.stop();
      await start(a);
    },
  );
}
