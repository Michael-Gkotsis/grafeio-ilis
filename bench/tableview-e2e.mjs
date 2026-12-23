// biome-ignore-all lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
// End-to-end test of the new «Αναλύσεις» (one table) in the BUILT app: the views of the user, the set-up, saved views, own
// columns, tables of other things, Excel, print, forms, «Όλη η Μονάδα», small screens, the keyboard, an old database.
// Dev only, not in CI. Fake data only. The Office class and the scenario table come from bench/levels-kit.mjs.
//   Run: npm run build && PLAYWRIGHT=<path to playwright> xvfb-run -a node bench/tableview-e2e.mjs [--out <folder for screenshots>]
//   ONLY="A B G" runs some scenarios (A makes the main office; the others need it). Needs python3 with openpyxl.
// Prints a table and writes `<out>/results.json` (with the times). Exit code 1 when a scenario fails.
// A scenario that finds a real fault of the app stays and fails; its comment says what is wrong.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { OUT, Office, TMP, offices, results, scenario, wait } from './levels-kit.mjs';
import {
  analyses,
  caps,
  closePanel,
  colOf,
  flat,
  grid,
  headMenu,
  kv,
  newest,
  num,
  openTool,
  panel,
  period,
  pick,
  seedBig,
  start,
  sum,
  times,
  view,
  viewNames,
  xlsx,
  clean,
  viewAct,
} from './tableview-kit.mjs';
import { flexScenarios } from './tableview-flex.mjs';
import { sizesKeysOffices } from './tableview-more.mjs';

const only = (process.env.ONLY || '').split(' ').filter(Boolean);
const run = (id, title, fn) => (!only.length || only.includes(id) ? scenario(id, title, fn) : null);

const a = new Office('a');
let VIEWS = [];
try {
  const info = await seedBig(a.data);
  const todayD = `${info.today.slice(8)}/${info.today.slice(5, 7)}/${info.today.slice(0, 4)}`;
  await start(a);

  await run('A', 'each view opens; its numbers are the numbers of the page it names', async (ok) => {
    const t0 = Date.now();
    await analyses(a);
    times.open = Date.now() - t0;
    VIEWS = await viewNames(a);
    ok(VIEWS.length === 7, `7 sample views without offices (${VIEWS.length}): ${VIEWS.join(', ')}`);
    for (const name of VIEWS) {
      await view(a, name);
      const g = await grid(a);
      const all = await a.text('.tv');
      ok(g.rows.length > 0, `«${name}»: ${g.rows.length} rows`);
      ok(!/\bNaN\b|undefined|\bnull\b|\[object/.test(all), `«${name}»: no NaN, undefined, null`);
      await a.shot('view-' + VIEWS.indexOf(name));
    }
    clean(a, ok, 'views');
    // FAULT (looks like a wrong number): «Μεγαλύτερο» folds only the days up to today, but its label does not say it,
    // so a later day can show a bigger number than «Μεγαλύτερο» (only the mean says «ως σήμερα»).
    await view(a, 'Ο μήνας μέρα με τη μέρα');
    const month = await grid(a);
    const top = month.end.find((e) => e[0].startsWith('Μεγαλύτερο'));
    const bigger = month.heads.slice(1).flatMap((c) => {
      const at = colOf(month, c);
      const max = Math.max(...month.rows.map((r) => num(r.cells[at]) ?? 0));
      return max > (num(top?.[at] ?? '') ?? Number.POSITIVE_INFINITY) ? [`${c} ${top[at]} < ${max}`] : [];
    });
    ok(
      !bigger.length || top[0].includes('σήμερα'),
      `no day is above «${top?.[0]}» unless the label says «ως σήμερα»: ${bigger.join(', ')}`,
    );
    // Δύναμη
    await view(a, 'Σήμερα ανά θάλαμο');
    const rooms = await grid(a);
    const tot = (n) => num(rooms.end[0][colOf(rooms, n)]);
    await a.nav('Δύναμη');
    await wait(900);
    await a.shot('dynami');
    const page = flat(await a.text());
    const m = page.match(/Δύναμη (\d+) Παρόντες (\d+) Κωλυόμενοι (\d+) Απόντες (\d+)/);
    ok(
      !!m &&
        +m[1] === tot('Δύναμη') &&
        +m[2] === tot('Παρόντες') &&
        +m[3] === tot('Κωλυόμενοι') &&
        +m[4] === tot('Απόντες'),
      `Δύναμη page ${m?.slice(1).join('/')} = table ${['Δύναμη', 'Παρόντες', 'Κωλυόμενοι', 'Απόντες'].map(tot).join('/')}`,
    );
    // Έλεγχος υπηρεσιών: every soldier's duties and weekend/holiday duties
    await analyses(a);
    await view(a, 'Υπηρεσίες του μήνα ανά στρατιώτη');
    const per = await grid(a);
    await a.nav('Υπηρεσίες');
    await a.page
      .getByRole('tab', { name: /Έλεγχος υπηρεσιών/ })
      .or(a.page.getByRole('button', { name: /Έλεγχος υπηρεσιών/ }))
      .first()
      .click();
    await wait(1000);
    const chk = new Map();
    for (let k = 0; k < 40; k++) {
      const got = await a.page.$$eval('.chk__row', (rs) =>
        rs.map((r) => [
          r.querySelector('[data-tip]')?.dataset.tip ?? '',
          r.querySelector('.num.tot')?.innerText,
          r.querySelector('.num.hol')?.innerText,
        ]),
      );
      const before = chk.size;
      for (const [name, t, h] of got) chk.set(name, [num(t) ?? 0, num(h) ?? 0]);
      if (k && chk.size === before) break;
      await a.page.locator('.chk__row').last().scrollIntoViewIfNeeded();
      await a.page.mouse.wheel(0, 500);
      await wait(400);
    }
    let same = 0;
    const off = [];
    for (const r of per.rows.filter((x) => !x.cls.includes('--group'))) {
      const hit = [...chk].find(([n]) => n.endsWith(' ' + r.cells[0]));
      const mine = [num(r.cells[colOf(per, 'Υπηρεσίες')]) ?? 0, num(r.cells[colOf(per, 'ΣΚ και αργίες')]) ?? 0];
      if (hit && hit[1][0] === mine[0] && hit[1][1] === mine[1]) same++;
      else off.push(`${r.cells[0]} table ${mine} page ${hit?.[1]}`);
    }
    ok(
      same === 60 && !off.length,
      `Έλεγχος υπηρεσιών: ${same}/60 soldiers have the same duties and ΣΚ; ${off.slice(0, 3).join(' | ')}`,
    );
    // Εξοδούχοι: today's exits in the table of exits and on the page
    await a.nav('Εξοδούχοι');
    await wait(900);
    const outs = flat(await a.text()).match(/(\d+) έξοδοι · (\d+) ΔΝ/);
    await analyses(a);
    await openTool(a, 'rows');
    await panel(a).getByRole('button', { name: 'Έξοδος', exact: true }).click();
    await wait(900);
    const ex = await grid(a);
    const todays = ex.rows.filter((r) => r.cells[colOf(ex, 'Μέρα')] === todayD).length;
    ok(!!outs && +outs[1] + +outs[2] === todays, `Εξοδούχοι today ${outs?.[0]} = ${todays} rows of the exits table`);
    await closePanel(a);
    // FAULT (wrong number): a man with ΕΥ (excused from duty) stays in «Ελεύθεροι», though he cannot take a duty, and the
    // card says «Δεν μετρά: … Τους κωλυόμενους, γιατί δεν είναι στους παρόντες» (he IS in «Παρόντες»).
    await view(a, 'Σήμερα ανά θάλαμο');
    const free = a.page.locator('tfoot button[data-col="str.free"]');
    await ((await free.count()) ? free.first() : a.page.locator('tbody button[data-col="str.free"]').first()).click();
    await wait(800);
    let names = [];
    for (const b of await a.page.locator('tbody button[data-col="str.free"]').all()) {
      await b.click();
      await wait(600);
      names = names.concat(await a.page.locator('.tv__who tbody tr').allInnerTexts());
    }
    await a.shot('free-list');
    const ey = names.filter((n) => n.includes('ΔΕΙΓΜΑΤΑΣ3 Β'));
    ok(!ey.length, `«Ελεύθεροι» does not list the man with ΕΥ today (listed: ${ey.map(flat).join('') || 'no'})`);
    await closePanel(a);
  });

  await run('B', '«Τι σημαίνει» for every column; «Ποιοι είναι» has as many people as the number', async (ok) => {
    await analyses(a);
    let cards = 0;
    const empty = [];
    for (const name of VIEWS) {
      await view(a, name);
      const g = await grid(a);
      for (const id of g.ids) {
        await headMenu(a, id, 'Τι σημαίνει');
        const t = flat(await panel(a).innerText());
        cards++;
        if (t.length < 60 || /undefined|NaN/.test(t)) empty.push(name + ' · ' + id);
        await closePanel(a);
      }
    }
    ok(
      cards > 30 && !empty.length,
      `${cards} cards open and say something${empty.length ? '; empty: ' + empty.join(', ') : ''}`,
    );
    const five = [
      ['Σήμερα ανά θάλαμο', 'tbody tr[data-key] button[data-col="str.present"]'],
      ['Σήμερα ανά θάλαμο', 'tbody tr[data-key] button[data-col="str.free"]'],
      ['Σήμερα ανά θάλαμο', 'tbody tr[data-key] button[data-col="duty.men"]'],
      ['Ο μήνας μέρα με τη μέρα', 'tr.tv__r--today button[data-col="str.away"]'],
      ['Ο μήνας μέρα με τη μέρα', 'tr.tv__r--today button[data-col="duty.empty"]'],
    ];
    for (const [name, sel] of five) {
      await view(a, name);
      const b = a.page.locator(sel).first();
      const n = num(flat(await b.innerText()));
      await b.click();
      await wait(900);
      const rows = await a.page.locator('.tv__who tbody tr').count();
      ok(rows === n, `«${name}» ${sel.match(/data-col="(.*?)"/)[1]}: number ${n}, «Ποιοι είναι» ${rows}`);
      await a.shot('who-' + five.findIndex((f) => f[1] === sel));
      await closePanel(a);
    }
    clean(a, ok, 'cards and lists');
  });

  await run('C', "set-up: rows, columns, filter, sort, free period, «Πάρ' το πίσω»", async (ok) => {
    await analyses(a);
    await view(a, 'Υπηρεσίες του μήνα ανά θάλαμο');
    const g0 = await grid(a);
    const addsUp = (g, names) =>
      names.every((n) => {
        const i = colOf(g, n);
        const body = g.rows.filter((r) => !r.cls.includes('--group'));
        const end = g.end.find((e) => e[0].startsWith('Σύνολο'));
        return i > 0 && sum(body.map((r) => num(r.cells[i]))) === num(end[i]);
      });
    ok(addsUp(g0, ['Στρατιώτες', 'Υπηρεσίες', 'ΣΚ και αργίες']), 'rooms: the totals are the sums of the rows');
    await openTool(a, 'rows');
    await panel(a).getByRole('button', { name: 'Στρατιώτης', exact: true }).click();
    await wait(900);
    let g = await grid(a);
    ok(
      g.rows.filter((r) => !r.cls.includes('--group')).length === 60,
      `rows = soldiers: ${flat(await a.text('.tv__dock-n'))}; columns ${g.heads.join(', ')}`,
    );
    await openTool(a, 'cols');
    await panel(a).locator('.tv__search').fill('Βαθμός');
    await wait(400);
    await panel(a).locator('label', { hasText: 'Βαθμός' }).first().click();
    await wait(900);
    g = await grid(a);
    const at = colOf(g, 'Βαθμός');
    ok(at > 0, `a column goes in: ${g.heads.join(', ')}`);
    await closePanel(a);
    await headMenu(a, 'f.rank', 'Πιο αριστερά');
    g = await grid(a);
    ok(colOf(g, 'Βαθμός') === at - 1, `it moves left: ${g.heads.join(', ')}`);
    await openTool(a, 'filters');
    await panel(a).getByRole('button', { name: '+ Όρος' }).first().click();
    await wait(300);
    await pick(a, 'Στήλη του όρου', 'Θάλαμος', panel(a));
    await panel(a).locator('.tv__values-btn').first().click();
    await wait(300);
    await a.page.locator('.tv__values-list label', { hasText: 'Θ1' }).first().click();
    await wait(900);
    g = await grid(a);
    const count = flat(await a.text('.tv__dock-n'));
    ok(g.rows.filter((r) => !r.cls.includes('--group')).length === 15, `filter Θ1: 15 soldiers (${count})`);
    ok(
      sum(g.rows.map((r) => num(r.cells[colOf(g, 'Υπηρεσίες')]))) === num(g0.rows[0].cells[colOf(g0, 'Υπηρεσίες')]),
      'their duties are the duties of the room Θ1 row',
    );
    await closePanel(a);
    const duty = g.ids.find((x) => x === 'pd.duty');
    await headMenu(a, duty, 'Από το μεγαλύτερο');
    g = await grid(a);
    const vals = g.rows.filter((r) => !r.cls.includes('--group')).map((r) => num(r.cells[colOf(g, 'Υπηρεσίες')]));
    ok(
      vals.every((v, i) => !i || v <= vals[i - 1]),
      `sorted down: ${vals.join(' ')}`,
    );
    await openTool(a, 'period');
    const d = info.today.slice(0, 8);
    await a.page.fill('#dr-from', `01/${d.slice(5, 7)}/${d.slice(0, 4)}`);
    await a.page.fill('#dr-to', `15/${d.slice(5, 7)}/${d.slice(0, 4)}`);
    await a.page.press('#dr-to', 'Enter');
    await wait(1200);
    g = await grid(a);
    ok(
      addsUp(g, ['Υπηρεσίες', 'ΣΚ και αργίες']),
      `free period 01–15: totals are sums (${flat(await a.text('table.tv__t thead')).slice(0, 80)})`,
    );
    await a.shot('setup');
    await closePanel(a);
    await a.page.locator('.tv__link', { hasText: "Πάρ' το πίσω" }).click();
    await wait(1200);
    ok(JSON.stringify(await grid(a)) === JSON.stringify(g0), "«Πάρ' το πίσω» brings the view back");
    clean(a, ok, 'set-up');
  });

  await run('D', 'saved view: restart, «Άνοιγε πρώτη», rename, copy, delete, undo', async (ok) => {
    await analyses(a);
    await view(a, 'Υπηρεσίες του μήνα ανά θάλαμο');
    await headMenu(a, 'pd.duty', 'Από το μεγαλύτερο');
    const before = await grid(a);
    const saveAs = async (name) => {
      await a.page.locator('.tv__head').getByRole('button', { name: 'Αποθήκευση ως…' }).click();
      await wait(500);
      const dlg = a.page.locator('[role=dialog]');
      await dlg.locator('input[type=text], input:not([type])').first().fill(name);
      await dlg
        .getByRole('button', { name: /^Αποθήκευση/ })
        .last()
        .click();
      await wait(900);
    };
    await saveAs('Οι θάλαμοί μου');
    ok((await viewNames(a)).includes('Οι θάλαμοί μου'), 'the view is in the list');
    const rowAct = (name, act) => viewAct(a, name, act);
    await rowAct('Οι θάλαμοί μου', 'Άνοιγε πρώτη');
    // «Άνοιγε πρώτη» is a preference of this PC (localStorage). On Linux the data folder has a Greek name and Electron 22
    // does not write localStorage there, so it is checked after a reload of the window, not after a restart.
    await a.page.reload();
    await a.page.waitForSelector('.sidenav .navbtn');
    await analyses(a);
    ok(
      flat(await a.text('.tv__view')).includes('Οι θάλαμοί μου'),
      `it opens first: ${flat(await a.text('.tv__view'))}`,
    );
    await a.stop();
    await start(a);
    await analyses(a);
    ok((await viewNames(a)).includes('Οι θάλαμοί μου'), 'after a restart the view is there');
    await view(a, 'Οι θάλαμοί μου');
    ok(JSON.stringify(await grid(a)) === JSON.stringify(before), 'and it is the same table');
    await rowAct('Οι θάλαμοί μου', 'Μετονομασία');
    const dlg = a.page.locator('[role=dialog]');
    await dlg.locator('input[type=text], input:not([type])').first().fill('Θάλαμοι του Δεκέμβρη');
    await dlg
      .getByRole('button', { name: /^(Αποθήκευση|Μετονομασία)/ })
      .last()
      .click();
    await wait(800);
    let names = await viewNames(a);
    ok(names.includes('Θάλαμοι του Δεκέμβρη') && !names.includes('Οι θάλαμοί μου'), 'rename');
    await rowAct('Θάλαμοι του Δεκέμβρη', 'Αντίγραφο');
    await a.page.keyboard.press('Escape');
    const copies = (await viewNames(a)).filter((n) => n.includes('Θάλαμοι του Δεκέμβρη'));
    ok(copies.length === 2, `copy: ${copies.join(' / ')}`);
    const copy = copies.find((n) => n !== 'Θάλαμοι του Δεκέμβρη');
    await rowAct(copy, 'Διαγραφή');
    await a.page.getByRole('alertdialog').getByRole('button', { name: 'Διαγραφή', exact: true }).click();
    await wait(900);
    names = await viewNames(a);
    ok(!names.includes(copy), 'delete');
    await a.page.locator('body').click({ position: { x: 5, y: 300 } });
    await a.page.keyboard.press('Control+z');
    await wait(1000);
    names = await viewNames(a);
    ok(names.includes(copy), `Ctrl+Z brings the deleted view back: ${names.join(', ')}`);
    clean(a, ok, 'saved views');
  });

  await run('E', 'own columns: sum, division, percent, free formula, «Αν … τότε»; ÷ 0 is «—»', async (ok) => {
    await analyses(a);
    await view(a, 'Σήμερα ανά θάλαμο');
    const newCol = async (name, kind, fill) => {
      await openTool(a, 'cols');
      await panel(a).getByRole('button', { name: '+ Δική μου στήλη' }).click();
      await wait(500);
      await panel(a).locator('.tv__own-name').fill(name);
      await panel(a).locator('.tv__own-kind', { hasText: kind }).click();
      await wait(300);
      await fill();
      await wait(700);
      await panel(a).getByRole('button', { name: 'Αποθήκευση στήλης' }).click();
      await wait(900);
      await closePanel(a);
    };
    const two = (x, y) => async () => {
      await pick(a, 'Στήλη 1', x, panel(a));
      await pick(a, 'Στήλη 2', y, panel(a));
    };
    await newCol('Άθρ', 'Άθροισμα', two('Παρόντες', 'Απόντες'));
    await newCol('Διαιρ', 'Διαίρεση', two('Δύναμη', 'Απόντες'));
    await newCol('Ποσ', 'Ποσοστό', two('Σε υπηρεσία', 'Παρόντες'));
    const line = () => panel(a).locator('.tv__own-picks, .tv__fline').first();
    const key = (label) =>
      panel(a)
        .locator('.tv__key')
        .filter({ hasText: new RegExp('^\\s*' + label.replace(/[()+×÷−]/g, '\\$&') + '\\s*$') })
        .first()
        .click();
    const column = async (name) => {
      await key('+ Στήλη…');
      await wait(300);
      await panel(a).locator('[aria-label="Βρες στήλη για τον τύπο"]').fill(name);
      await panel(a)
        .locator('.tv__picker-col')
        .filter({ hasText: new RegExp('^' + name + '$') })
        .first()
        .click();
      await wait(300);
    };
    const number = async (v) => {
      await key('Αριθμός');
      await panel(a).locator('[aria-label="Αριθμός του τύπου"]').fill(v);
      await panel(a).locator('[aria-label="Αριθμός του τύπου"]').press('Enter');
      await wait(300);
    };
    await newCol('Τύπος', 'Δικός τύπος', async () => {
      await line().click();
      await key('(');
      await column('Δύναμη');
      await key('−');
      await column('Απόντες');
      await key(')');
      await key('×');
      await number('2');
    });
    await newCol('Αν', 'Δικός τύπος', async () => {
      await line().click();
      await key('Αν … τότε');
      await wait(400);
      await column('Απόντες');
      for (const [part, v] of [
        ['Σύγκριση με', '1'],
        ['τότε', '100'],
        ['αλλιώς', '7'],
      ]) {
        await panel(a).locator(`.tv__fline[aria-label^="${part}:"]`).click();
        await wait(300);
        await number(v);
      }
    });
    const g = await grid(a);
    const c = (r, n) => r.cells[colOf(g, n)];
    ok(
      ['Άθρ', 'Διαιρ', 'Ποσ', 'Τύπος', 'Αν'].every((n) => colOf(g, n) > 0),
      `the columns are there: ${g.heads.join(', ')}`,
    );
    for (const r of g.rows) {
      const [total, present, away, duty] = ['Δύναμη', 'Παρόντες', 'Απόντες', 'Σε υπηρεσία'].map((n) => num(c(r, n)));
      const want = {
        Άθρ: present + away,
        Διαιρ: away ? total / away : null,
        Ποσ: (duty / present) * 100,
        Τύπος: (total - away) * 2,
        Αν: away >= 1 ? 100 : 7,
      };
      const bad = Object.entries(want).filter(([n, v]) =>
        v === null ? c(r, n) !== '—' : Math.abs((num(c(r, n)) ?? -999) - v) > 0.51,
      );
      ok(
        !bad.length,
        `${r.cells[0]}: ${Object.keys(want)
          .map((n) => n + ' ' + c(r, n))
          .join(', ')}${bad.length ? ' WRONG ' + bad.map(([n, v]) => n + ' should be ' + v).join(', ') : ''}`,
      );
    }
    ok(
      g.rows.some((r) => c(r, 'Διαιρ') === '—'),
      'a room with no absent man shows «—» for ÷ 0',
    );
    await a.shot('own');
    await a.page.locator('.tv__link', { hasText: "Πάρ' το πίσω" }).click();
    await wait(800);
    clean(a, ok, 'own columns');
  });

  await run('F', 'tables of other things: as many rows as the records of their page', async (ok) => {
    await analyses(a);
    await view(a, 'Υπηρεσίες του μήνα ανά θάλαμο');
    const count = {};
    for (const [thing, key] of [
      ['Στέλεχος', 'cadre'],
      ['Κατάσταση', 'status'],
      ['Υπηρεσία', 'seat'],
      ['Όπλο', 'weapon'],
      ['Κίνηση όπλου', 'wmove'],
      ['Όχημα', 'veh'],
    ]) {
      await openTool(a, 'rows');
      await panel(a).getByRole('button', { name: thing, exact: true }).click();
      await wait(900);
      count[key] = num(flat(await a.text('.tv__dock-n')).split(' ')[0]);
      await a.shot('thing-' + key);
    }
    await closePanel(a);
    await a.nav('Στελέχη');
    ok(flat(await a.text()).includes(`Δυναμικό στελεχών: ${count.cadre} `), `cadre ${count.cadre}`);
    await a.nav('Οπλισμός');
    await a.page.getByText('Μητρώο όπλων', { exact: true }).first().click();
    await wait(900);
    ok(flat(await a.text()).includes(`${count.weapon} όπλα ·`), `weapons ${count.weapon}`);
    ok(flat(await a.text()).includes(`Κινήσεις · εκτός ${count.wmove}`), `weapon moves ${count.wmove} = weapons out`);
    await a.nav('Οχήματα');
    ok(flat(await a.text()).includes(`${count.veh} οχήματα`), `vehicles ${count.veh}`);
    ok(count.status === 7, `statuses ${count.status} = the 7 declared`);
    ok(count.seat > 0 && count.seat % 15 === 0, `seats of the month ${count.seat}`);
    clean(a, ok, 'things');
  });

  await run('G', 'Excel has the texts of the page and «ΤΙ ΣΗΜΑΙΝΕΙ»; the print window has the table', async (ok) => {
    await analyses(a);
    for (const name of ['Υπηρεσίες του μήνα ανά θάλαμο', 'Ο μήνας μέρα με τη μέρα']) {
      await view(a, name);
      const g = await grid(a);
      const since = Date.now() - 1000;
      await a.page.locator('.tv__dock').getByRole('button', { name: 'Αποθήκευση σε Excel' }).click();
      await wait(2500);
      const f = newest(a, since);
      ok(!!f, `«${name}»: a file (${f && path.basename(f)})`);
      if (!f) continue;
      const wb = xlsx(f);
      const text = wb[0].rows.map((r) => caps(r.join(' ')));
      // a day cell of the page is «Τρί01/12»: the file writes the day its own way, so only the numbers are compared
      const miss = [...g.rows, ...g.end.map((c) => ({ cells: c }))].filter((r) => {
        const want = r.cells.slice(1).filter(Boolean).map(caps);
        return !text.some((t) => t.endsWith(want.join(' ')) || t.includes(want.join(' ')));
      });
      ok(
        !miss.length,
        `every row of the page is in the sheet (${g.rows.length} + ${g.end.length})${
          miss.length
            ? '; missing ' +
              miss
                .slice(0, 2)
                .map((m) => m.cells.join(' '))
                .join(' | ') +
              ' ; sheet: ' +
              text.slice(3, 7).join(' | ')
            : ''
        }`,
      );
      ok(
        g.heads.every((h) => text.some((t) => t.includes(caps(h)))),
        'headings in capitals',
      );
      const mean = wb.find((s) => s.name === 'ΤΙ ΣΗΜΑΙΝΕΙ');
      ok(!!mean, 'second sheet «ΤΙ ΣΗΜΑΙΝΕΙ»');
      const lines = (mean?.rows ?? []).map((r) => caps(r.join(' ')));
      ok(
        g.heads.slice(1).every((h) => lines.some((l) => l.startsWith(caps(h)))),
        `one line for each column (${lines.length} lines)`,
      );
    }
    await a.clearToasts();
    const opened = a.app.waitForEvent('window', { timeout: 15000 });
    await a.page.locator('.tv__dock').getByRole('button', { name: 'Εκτύπωση' }).click();
    const win = await opened;
    await wait(3000);
    const shown = await win.evaluate(() =>
      [
        document.body.innerText,
        ...[...document.querySelectorAll('iframe')].map((f) => f.contentDocument?.body.innerText ?? ''),
      ].join(' '),
    );
    ok(/ΠΑΡΟΝΤΕΣ/.test(shown) && /ΜΕΣΟΣ ΟΡΟΣ/.test(shown), 'the print window shows the table');
    await win.screenshot({ path: path.join(OUT, 'print.png') });
    await a.app.evaluate(({ BrowserWindow }) => {
      for (const w of BrowserWindow.getAllWindows()
        .slice()
        .sort((x, y) => y.id - x.id)
        .slice(0, -1))
        w.close();
    });
    await wait(1500);
    ok((await a.app.windows()).length === 1, 'it closes');
    clean(a, ok, 'Excel and print');
  });

  await run('H', "«Βάλ' το σε έντυπο…»: today and this month; another day moves the period", async (ok) => {
    const put = async (viewName, formName, per) => {
      await analyses(a);
      await view(a, viewName);
      const g = await grid(a);
      await a.page.locator('.tv__dock').getByRole('button', { name: "Βάλ' το σε έντυπο…" }).click();
      await wait(600);
      await a.page
        .getByText('Σε νέο έντυπο')
        .click()
        .catch(() => {});
      await a.page.fill('#a2f-name', formName);
      if (per)
        await pick(a, (await a.page.locator('#a2f-per').getAttribute('aria-label')) ?? '', per).catch(async () => {
          await a.page.locator('#a2f-per').click();
          await a.page.locator('.ui-dd__pop [role=option]', { hasText: per }).first().click();
        });
      await a.click("Βάλ' το στο έντυπο");
      await wait(900);
      return g;
    };
    const make = async () => {
      const since = Date.now() - 1000;
      await a.click('Αποθήκευση και Βγάλε');
      await wait(2500);
      return newest(a, since);
    };
    const rowsIn = (f, g) => {
      const text = xlsx(f)[0].rows.map((r) => r.filter(Boolean).map(caps).join(' '));
      return [...g.rows.map((r) => r.cells), ...g.end.filter((e) => e[0].startsWith('Σύνολο'))].every((c) =>
        text.includes(c.map(caps).filter(Boolean).join(' ')),
      );
    };
    let g = await put('Σήμερα ανά θάλαμο', 'Θάλαμοι σήμερα', 'Η μέρα του εντύπου');
    let f = await make();
    ok(!!f && rowsIn(f, g), `form «today»: the Excel has the rows of the page (${f && path.basename(f)})`);
    g = await put('Υπηρεσίες του μήνα ανά θάλαμο', 'Θάλαμοι του μήνα', 'Ο μήνας του εντύπου');
    await a.shot('form-check');
    f = await make();
    ok(!!f && rowsIn(f, g), `form «this month»: the Excel has the rows of the page (${f && path.basename(f)})`);
    // another day: the form asks which day, the user takes the 15th of the month before
    await a.clearToasts();
    await a.page.locator('.main').getByRole('button', { name: 'Άλλαξε' }).last().click();
    await wait(800);
    await a.page.locator('button:has-text("Άλλαξε")').nth(1).click();
    await wait(800);
    // FAULT (confusing): the step of an analysis table asks «Πόσες γραμμές έχει ο πίνακας;»
    ok(
      !/Πόσες γραμμές έχει ο πίνακας/.test(await a.text()),
      'the step of the table from «Αναλύσεις» does not ask how many lines it has',
    );
    await a.clearToasts();
    await a.shot('form-step2');
    await a.click('Ρώτα κάθε φορά');
    await a.click('Αποθήκευση');
    await a.clearToasts();
    await a.nav('Έντυπα');
    await a.page
      .getByText(/^Τα έντυπά μου/)
      .first()
      .click();
    await wait(500);
    await a.click('Βγάλε…');
    const dlg = a.page.locator('[role=dialog]');
    await dlg
      .getByRole('button', { name: 'Άλλη μέρα…' })
      .or(dlg.getByRole('radio', { name: 'Άλλη μέρα…' }))
      .first()
      .click();
    const prev = new Date(Date.UTC(+info.today.slice(0, 4), +info.today.slice(5, 7) - 2, 15))
      .toISOString()
      .slice(0, 10);
    const day = `15/${prev.slice(5, 7)}/${prev.slice(0, 4)}`;
    await dlg.locator('[aria-label="Ημερομηνία"]').fill(day);
    await dlg.locator('[aria-label="Ημερομηνία"]').press('Tab');
    await wait(600);
    // FAULT (confusing): the window says «1 γραμμές · (κενή θέση)» for a table of 5 lines
    const who = flat(await dlg.innerText());
    ok(!/1 γραμμές|κενή θέση/.test(who), `the run window does not say «1 γραμμές, κενή θέση»`);
    await a.shot('run-dialog');
    const since = Date.now() - 1000;
    await dlg.getByRole('button', { name: 'Αποθήκευση σε Excel' }).click();
    await wait(2500);
    f = newest(a, since);
    await analyses(a);
    await view(a, 'Υπηρεσίες του μήνα ανά θάλαμο');
    await period(a, 'Προηγούμενος μήνας');
    const gp = await grid(a);
    ok(!!f && rowsIn(f, gp), `the form for ${day} has the month before (${f && path.basename(f)})`);
    await closePanel(a);
    clean(a, ok, 'forms');
  });

  await run('L', 'an old database: the kv rows of the old page stay byte-identical', async (ok) => {
    const old = {
      analyses: JSON.stringify([
        {
          id: 'a1',
          name: 'Υπηρεσίες ανά θάλαμο (παλιό)',
          chart: 'table',
          share: 'mine',
          at: '2026-11-02T10:00:00',
          q: {
            source: 'duties',
            range: { from: '2026-11-01', to: '2026-11-30' },
            filters: [],
            by: ['room'],
            measure: { kind: 'count' },
          },
        },
      ]),
      anaDefs: JSON.stringify([
        { id: 'tile:t1', kind: 'tile', measure: 'cat:total', order: 0, big: true },
        { id: 'rule:noDuty', kind: 'rule', rule: 'noDuty', on: false },
      ]),
    };
    const b = new Office('old');
    await seedBig(b.data);
    await kv(b.data, old);
    await start(b);
    await analyses(b);
    await headMenu(b, (await grid(b)).ids[0], 'Από το μεγαλύτερο');
    await b.page.locator('.tv__head').getByRole('button', { name: 'Αποθήκευση ως…' }).click();
    await b.page.locator('[role=dialog] input').first().fill('Νέα σε παλιά βάση');
    await b.page
      .locator('[role=dialog]')
      .getByRole('button', { name: /^Αποθήκευση/ })
      .last()
      .click();
    await wait(900);
    await b.nav('Στρατιώτες');
    await b.nav('Σήμερα');
    clean(b, ok, 'old database');
    await b.stop();
    await wait(800);
    const now = await kv(b.data);
    ok(now.analyses === old.analyses, 'kv analyses is byte-identical');
    ok(now.anaDefs === old.anaDefs, 'kv anaDefs is byte-identical');
    ok((now.tableViews || '').includes('Νέα σε παλιά βάση'), 'the new view is in its own row');
  });

  await run('X', 'a user with no view: the empty page; its button opens «Νέα προβολή»', async (ok) => {
    const c = new Office('none');
    await seedBig(c.data);
    await kv(c.data, { tableViews: '[]' });
    await start(c);
    await c.nav('Αναλύσεις');
    await c.page.waitForSelector('.tv__empty');
    ok(!(await c.page.locator('table.tv__t, .tv__dock, .tv__bar').count()), 'no table, bar or dock');
    await c.shot('no-view');
    await c.page.getByRole('button', { name: 'Φτιάξε την πρώτη σου προβολή' }).click();
    await c.page.waitForSelector('[role=dialog]');
    ok(true, 'the button opens the window of a new view');
    await c.page.keyboard.press('Escape');
    clean(c, ok, 'no view');
    await c.stop();
  });

  await run('P', '«Γράφημα»: rooms, a bar opens the list, the Excel has the picture under the table', async (ok) => {
    await analyses(a);
    await view(a, 'Υπηρεσίες του μήνα ανά θάλαμο');
    await a.page.locator('.tv__look button', { hasText: 'Γράφημα' }).click();
    await a.page.waitForSelector('.tv__chart .chart__svg');
    const bars = await a.page.locator('.tv__chart .chart__mark').count();
    ok(bars > 1, `the chart has bars (${bars})`);
    await a.page.locator('.tv__chart .chart__mark[role="button"]').first().click();
    await wait(600);
    ok((await panel(a).count()) === 1, 'a bar opens «Ποιοι είναι»');
    await closePanel(a);
    await a.shot('chart');
    await a.clearToasts();
    const since = Date.now() - 1000;
    await a.page.locator('.tv__dock').getByRole('button', { name: 'Αποθήκευση σε Excel' }).click();
    await wait(2500);
    const f = newest(a, since);
    ok(!!f, `a file (${f && path.basename(f)})`);
    if (f) {
      fs.copyFileSync(f, path.join(OUT, 'chart.xlsx'));
      const names = execFileSync('unzip', ['-Z1', f], { encoding: 'utf8' });
      ok(/xl\/media\/.*\.png/.test(names), 'the file has a picture');
    }
    await a.clearToasts();
    const opened = a.app.waitForEvent('window', { timeout: 15000 });
    await a.page.locator('.tv__dock').getByRole('button', { name: 'Εκτύπωση' }).click();
    const win = await opened;
    await wait(3000);
    const pictures = await win.evaluate(
      () =>
        [document, ...[...document.querySelectorAll('iframe')].map((f) => f.contentDocument)].flatMap((d) => [
          ...(d?.querySelectorAll('img, image') ?? []),
        ]).length,
    );
    ok(pictures > 0, `the print window shows the picture (${pictures})`);
    await win.screenshot({ path: path.join(OUT, 'chart-print.png') });
    await a.app.evaluate(({ BrowserWindow }) => {
      for (const w of BrowserWindow.getAllWindows()
        .slice()
        .sort((x, y) => y.id - x.id)
        .slice(0, -1))
        w.close();
    });
    await wait(1500);
    await a.page.locator('.tv__look button', { hasText: 'Πίνακας' }).click();
    await wait(300);
    clean(a, ok, 'chart');
  });

  await sizesKeysOffices(run, a, times);

  await flexScenarios(run, a, info);

  // «Σύγκριση»: the panel, the ticks, the chips. The four pictures are the four that Michael approved.
  const size = (w, h) => a.page.setViewportSize({ width: w, height: h });
  const tick = async (label) => {
    await panel(a)
      .locator('.tv__cmp-list .tv__tick')
      .filter({ has: a.page.getByText(label, { exact: true }) })
      .locator('input')
      .click();
    await wait(900);
  };
  const kind = async (label) => {
    await panel(a).getByRole('button', { name: label, exact: true }).click();
    await wait(400);
  };
  const compare = async () => {
    await a.page.locator('.tv__tool[data-tool="compare"]').click();
    await wait(400);
  };
  const names = () =>
    a.page.locator('.tv__cmp-chip').evaluateAll((e) => e.map((x) => x.innerText.replace('×', '').trim()));
  // a line of a turned table: its first cell is the name of the number and its short sentence
  const line = (g, name) => g.rows.find((r) => r.cells[0].startsWith(name))?.cells.slice(1);

  await run('N', 'compare two rooms: the numbers and the difference are those of the ordinary table', async (ok) => {
    await analyses(a);
    await view(a, 'Υπηρεσίες του μήνα ανά θάλαμο');
    const plain = await grid(a);
    const [one, two] = plain.rows.slice(0, 2);
    await compare();
    await a.shot('cmp-choose-before');
    await tick(one.cells[0]);
    await tick(two.cells[0]);
    await a.shot('cmp-choose');
    await closePanel(a);
    await a.page.locator('.tv__cmp-diff input').click();
    await wait(900);
    const g = await grid(a);
    ok(g.turned, 'the things are columns');
    ok(flat(g.heads.join(' ')) === flat(`${one.cells[0]} ${two.cells[0]} Διαφορά`), `heads: ${g.heads.join(' | ')}`);
    for (const c of plain.heads.slice(1)) {
      const at = colOf(plain, c);
      const got = line(g, c);
      ok(
        got?.[0] === one.cells[at] && got?.[1] === two.cells[at],
        `«${c}»: ${got} = ${one.cells[at]}, ${two.cells[at]}`,
      );
      const d = num(two.cells[at]) - num(one.cells[at]);
      ok(Math.abs(num(got[2].replace('−', '-').replace('+', '')) - d) < 0.11, `«${c}»: difference ${got[2]} is ${d}`);
    }
    await a.shot('cmp-rooms');
    await a.page.locator('.tv__look button', { hasText: 'Γράφημα' }).click();
    await a.page.waitForSelector('.tv__chart .chart__svg');
    const drawn = await a.page.locator('.tv__chart .chart__lab').allTextContents();
    ok(flat(drawn.join(' ')) === flat(`${one.cells[0]} ${two.cells[0]}`), `the chart compares: ${drawn.join(' | ')}`);
    await a.shot('cmp-rooms-chart');
    await a.page.locator('.tv__look button', { hasText: 'Πίνακας' }).click();
    await wait(300);
    await size(1024, 768);
    await wait(900);
    await a.shot('cmp-rooms-1024');
    await size(1366, 768);
    await wait(600);
    for (let i = 0; i < 2; i++) {
      await a.page.locator('.tv__cmp-x').first().click();
      await wait(900);
    }
    ok(!(await a.page.locator('.tv__cmp').count()), 'no chips after the last one went');
    ok(JSON.stringify((await grid(a)).heads) === JSON.stringify(plain.heads), 'the table of before is back');
    clean(a, ok, 'compare rooms');
  });

  await run('O', 'compare two months, then soldiers on a small screen', async (ok) => {
    await analyses(a);
    await view(a, 'Υπηρεσίες του μήνα ανά θάλαμο');
    await compare();
    await kind('Περίοδοι');
    const boxes = await panel(a).locator('.tv__cmp-list .tv__tick span').allInnerTexts();
    await tick(boxes[0]);
    await tick(boxes[1]);
    await closePanel(a);
    await a.page.locator('.tv__cmp-diff input').click();
    await wait(900);
    const g = await grid(a);
    ok(
      g.heads.length === 4 && g.heads[1].includes(boxes[1]) && g.heads[2].includes(boxes[0]),
      `heads: ${g.heads.join(' | ')}`,
    );
    ok((await a.page.locator('.tv__hsub').count()) === 2, 'the days are under each name');
    ok(!(await a.page.locator('.tv__tool[data-tool="period"]').count()), 'no «Περίοδος»');
    ok((await names()).length === 2, `chips: ${await names()}`);
    await a.shot('cmp-periods');
    await compare().catch(() => {});
    await a.page.locator('.tv__tool[data-tool="rows"]').click();
    await wait(400);
    await kind('Στρατιώτες');
    const men = await panel(a).locator('.tv__cmp-list input').count();
    ok(men > 4 && men <= 60, `${men} soldiers drawn`);
    for (let i = 0; i < 3; i++) {
      await panel(a)
        .locator('.tv__cmp-list input:not(:checked)')
        .nth(i * 2)
        .click();
      await wait(900);
    }
    await a.shot('cmp-men-choose');
    await closePanel(a);
    await size(1024, 768);
    await wait(900);
    ok((await names()).length === 3, `3 soldiers: ${await names()}`);
    await a.shot('cmp-men-1024');
    await size(1366, 768);
    await wait(600);
    clean(a, ok, 'compare periods and soldiers');
  });

  await run('M', 'times (information only)', async (ok) => {
    await a.nav('Σήμερα');
    let t0 = Date.now();
    await a.page.locator('.sidenav .navbtn', { hasText: 'Αναλύσεις' }).click();
    await a.page.waitForSelector('table.tv__t tbody tr[data-key]');
    times.open = Date.now() - t0;
    await view(a, 'Ο μήνας μέρα με τη μέρα');
    await openTool(a, 'period');
    t0 = Date.now();
    await panel(a).getByRole('button', { name: '3 μήνες', exact: true }).click();
    await a.page.waitForFunction(() => document.querySelectorAll('table.tv__t tbody tr[data-key]').length > 60);
    times.months3 = Date.now() - t0;
    await closePanel(a);
    ok(true, `ms: page ${times.open}, 3 months ${times.months3}, «Όλη η Μονάδα» ${times.all ?? '(run I)'}`);
  });
} catch (e) {
  console.error('script failed:', e);
  results.push({ id: 'X', title: 'script', pass: false, notes: ['FAIL ' + String(e.stack || e).slice(0, 600)] });
  for (const o of offices) await o.shot('fail-script-' + o.name).catch(() => {});
}

for (const o of offices) await o.stop();
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ results, times }, null, 1));
console.log('\n' + results.map((r) => `${r.pass ? 'PASS' : 'FAIL'}  ${r.id}  ${r.title}`).join('\n'));
fs.rmSync(TMP, { recursive: true, force: true });
process.exit(results.every((r) => r.pass) ? 0 : 1);
