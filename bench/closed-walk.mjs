// biome-ignore-all lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
// Walks the BUILT app with each ready choice of «Λειτουργίες» and lists every text that still speaks about a closed function.
// Dev only, not in CI. Fake data only.
//   Run: npm run build && PLAYWRIGHT=<path to playwright> xvfb-run -a node bench/closed-walk.mjs [--out <folder>]
//   ONLY="cadre people" walks some choices. Writes `<out>/closed-<choice>.txt`. Exit code 1 when a page throws an error.
// The list needs a reader: a paper, a short reason that stops a mistake and «Ιστορικό» may name a closed function.
import fs from 'fs';
import path from 'path';
import { build } from 'esbuild';
import { OUT, Office, TMP, require, wait } from './levels-kit.mjs';
import { seedBig, start } from './tableview-kit.mjs';

const leakJs = path.join(TMP, 'leak.cjs');
await build({
  entryPoints: ['test/support/leak.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: leakJs,
  logLevel: 'error',
});
const { leaksOf } = require(leakJs);

const CHOICES = {
  cadre: ['Στελέχη', ['people', 'guard', 'hkai', 'outs', 'weapons', 'hd']],
  people: ['Στρατιώτες', ['cadre']],
  guard: ['Υπηρεσίες', ['cadre', 'hkai', 'outs', 'weapons', 'hd']],
  weapons: ['Οπλισμό', ['cadre', 'guard', 'hkai', 'outs', 'records', 'hd']],
};
const only = (process.env.ONLY || Object.keys(CHOICES).join(' ')).split(' ');
const TABS = '.main [role=tab], .main .ui-seg button, .main .settings__navitem, .main .guidenav button';
const DIALOG = '.ui-dialog, .ui-sheet, [role=dialog]';
const OPENS = /…$|^\+ |^Νέ[αοό] |^Δήλωσε|^Άλλαξε$/;
const NEVER = /αντίγραφο|ενημέρωσ|Αρχείο|Excel|φάκελ|Επαναφορά|USB/i;
let bad = 0;

for (const id of only) {
  const [label, closed] = CHOICES[id];
  const o = new Office(id);
  await seedBig(o.data);
  await start(o);
  const p = o.page;
  const state = await p.evaluate(async () => (await window.api.boot()).state);
  await o.nav('Ρυθμίσεις');
  await p.locator('.settings__navitem', { hasText: 'Η μονάδα μου' }).click();
  await p.locator('.settings__tabs [role=tab]', { hasText: 'Λειτουργίες' }).click();
  await p.waitForSelector('.scr-set__setups');
  await wait(500);
  await p.locator('.scr-set__setups').getByRole('button', { name: label, exact: true }).click();
  await wait(800);
  await o.clearToasts();
  const found = new Map();
  const errs = [];
  const look = async (where, sel = '.main') => {
    const html = await p.$$eval(sel, (els) =>
      els
        .map((e) => {
          const c = e.cloneNode(true);
          for (const x of c.querySelectorAll('.scr-set, script, style')) x.remove();
          for (const i of c.querySelectorAll('input')) i.setAttribute('title', i.getAttribute('value') || '');
          return c.outerHTML;
        })
        .join('\n'),
    );
    for (const l of leaksOf(html.replace(/&amp;/g, '&').replace(/&nbsp;/g, ' '), state, closed)) {
      const t = l.trim();
      found.set(t, [...(found.get(t) || []), where]);
    }
    if (/Κάτι πήγε στραβά|Σφάλμα οθόνης/.test(html)) errs.push(where + ': error page');
  };
  const closeAll = async () => {
    for (let k = 0; k < 4 && (await p.locator(DIALOG).count()); k++) {
      await p.keyboard.press('Escape');
      await wait(200);
      const leave = p.getByRole('button', { name: /Χωρίς αποθήκευση|Κλείσε χωρίς/ });
      if (await leave.count())
        await leave
          .first()
          .click()
          .catch(() => {});
    }
  };
  const dialogs = async (where) => {
    const names = await p.$$eval('.main button:not([disabled])', (b) => [
      ...new Set(b.filter((x) => x.offsetParent).map((x) => x.innerText.replace(/\s+/g, ' ').trim())),
    ]);
    for (const n of names.filter((x) => OPENS.test(x) && !NEVER.test(x)).slice(0, 12)) {
      try {
        await p.locator('.main').getByRole('button', { name: n, exact: true }).first().click({ timeout: 1500 });
        await wait(350);
        if (await p.locator(DIALOG).count()) await look(`${where} [${n}]`, DIALOG);
      } catch {
        /* a button that moved */
      }
      await closeAll();
      if ((await p.innerText('.main').catch(() => '')) === '') break;
    }
  };
  const menus = async (where) => {
    for (const b of (await p.locator('.main [aria-haspopup]:visible').all()).slice(0, 4)) {
      await b.click({ timeout: 1000 }).catch(() => {});
      await wait(150);
      if (await p.locator('[role=menu]').count()) await look(where + ' ⋯', '[role=menu]');
      await p.keyboard.press('Escape');
    }
  };
  const folded = p.locator('.sidenav [aria-expanded="false"]:not(.sidenav__toggle)');
  for (let k = 0; k < 4 && (await folded.count()); k++) await folded.first().click();
  await look('menu', '.sidenav, .topbar');
  const rows = [
    ...new Set(
      await p.$$eval('.sidenav .navbtn', (b) =>
        b.map((x) => x.innerText.split('\n')[0].trim()).filter((x) => x && !/μενού/.test(x)),
      ),
    ),
  ];
  console.log(id, 'menu:', rows.join(' | '));
  for (const row of rows) {
    const open = async () => {
      await closeAll();
      if (
        !(await p
          .locator('.sidenav .navbtn')
          .first()
          .isVisible()
          .catch(() => false)) ||
        (await p.locator(DIALOG).count())
      ) {
        // a page that takes the whole window (a form) or a window that stays open: start the window again
        await p.reload();
        await p.waitForSelector('.sidenav .navbtn');
        await wait(900);
      }
      for (let k = 0; k < 4 && (await folded.count()); k++) await folded.first().click();
      await p.locator('.sidenav .navbtn', { hasText: row }).first().click({ timeout: 4000 });
      const stay = p.getByRole('button', { name: 'Χωρίς αποθήκευση' });
      if (await stay.count())
        await stay
          .first()
          .click()
          .catch(() => {});
      await wait(500);
    };
    try {
      await open();
      await look(row);
      await o.shot(`${id}-${rows.indexOf(row)}`);
      await menus(row);
      const tabsNow = async () => [
        ...new Set(
          await p.$$eval(TABS, (b) =>
            b
              .filter((x) => x.offsetParent)
              .map((x) => x.innerText.split('\n')[0].trim())
              .filter(Boolean),
          ),
        ),
      ];
      const press = async (t) => {
        await p
          .locator(TABS)
          .filter({ hasText: t })
          .first()
          .click({ timeout: 2000 })
          .catch(() => {});
        await wait(350);
        const drop = p.getByRole('button', { name: 'Χωρίς αποθήκευση' });
        if (await drop.count())
          await drop
            .first()
            .click()
            .catch(() => {});
        await wait(100);
      };
      const tabs = await tabsNow();
      const seen = new Set(tabs);
      for (const t of tabs) {
        if (!(await p.locator(TABS).filter({ hasText: t }).count())) await open();
        await press(t);
        await look(`${row} › ${t}`);
        await menus(`${row} › ${t}`);
        await dialogs(`${row} › ${t}`);
        // the tabs inside this tab (Ρυθμίσεις, Υπηρεσίες › Ρύθμιση…)
        for (const u of (await tabsNow()).filter((x) => !seen.has(x))) {
          seen.add(u);
          await press(u);
          await look(`${row} › ${t} › ${u}`);
          await dialogs(`${row} › ${t} › ${u}`);
        }
      }
      if (!tabs.length) await dialogs(row);
    } catch (e) {
      errs.push(`${row}: ${String(e.message).split('\n')[0]}`);
      await closeAll();
    }
  }
  // the card of a person: each tab
  for (const [row, last] of [
    ['Στρατιώτες', state.people[1].last],
    ['Στελέχη', state.cadreList[2].last],
  ]) {
    if (!rows.includes(row)) continue;
    await closeAll();
    await p.keyboard.press('Control+k');
    await wait(300);
    await p.keyboard.type(last);
    await wait(500);
    await p.keyboard.press('Enter');
    await wait(900);
    if (!(await p.locator('.ui-sheet').count())) {
      errs.push(row + ': the card did not open');
      continue;
    }
    await look(row + ' card', '.ui-sheet');
    for (const t of await p.locator('.ui-sheet [role=tab]').allInnerTexts()) {
      await p
        .locator('.ui-sheet [role=tab]', { hasText: t.split('\n')[0] })
        .first()
        .click();
      await wait(250);
      await look(`${row} card › ${t.split('\n')[0]}`, '.ui-sheet');
    }
    await o.shot(`${id}-card-${row}`);
  }
  await closeAll();
  // Ctrl+K: empty, and words of every function
  for (const q of [
    '',
    'στρατ',
    'στελ',
    'υπηρ',
    'ηκαι',
    'εξοδ',
    'οπλ',
    'αδει',
    'ποιν',
    'ημερησια',
    'θαλ',
    state.people[1].last,
    state.cadreList[2].last,
  ]) {
    await p.keyboard.press('Control+k');
    await wait(250);
    if (q) await p.keyboard.type(q);
    await wait(350);
    await look(`Ctrl+K «${q}»`, '.palette');
    await p.keyboard.press('Escape');
    await wait(150);
  }
  errs.push(...o.errors);
  bad += errs.length;
  fs.writeFileSync(
    path.join(OUT, `closed-${id}.txt`),
    [
      ...errs.map((e) => 'ERROR ' + e),
      ...[...found].map(
        ([t, w]) =>
          `${t}\n      ${[...new Set(w)].slice(0, 5).join('  |  ')}${w.length > 5 ? ` (+${w.length - 5})` : ''}`,
      ),
    ].join('\n'),
  );
  console.log(id, 'texts:', found.size, 'errors:', errs.length);
  await o.stop();
}
process.exit(bad ? 1 : 0);
