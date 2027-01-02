// Test by use of the tab «Στρατόπεδο» in the built app, with an invented camp and invented names. Dev only, not in CI.
//
// `npm run build && PLAYWRIGHT=/opt/node-tools/node_modules/playwright xvfb-run -a node bench/camp-e2e.mjs --out <dir>`
// (`ONLY=A,B` runs some scenarios; B needs A, C–L and Z need B). Scenarios A–G are here, H I J L Z in camp-more.mjs, K in
// camp-unit.mjs; the offices and the presses are camp-kit.mjs. Exit 1 on a FAIL.
import fs from 'fs';
import path from 'path';
import {
  CODE,
  CODE2,
  TMP,
  campState,
  campTab,
  campText,
  dialog,
  disk,
  dragBy,
  smallWindow,
  dragPiece,
  filesUnder,
  flat,
  hours,
  items,
  main,
  more,
  nameSelected,
  office,
  plainIn,
  plansOf,
  press,
  pressPlace,
  startAt,
  tick,
  up,
  wait,
} from './camp-kit.mjs';
import { OUT, results, scenario, until } from './levels-kit.mjs';
import { moreScenarios } from './camp-more.mjs';
import { unitScenario } from './camp-unit.mjs';

const only = (process.env.ONLY ?? '').split(',').filter(Boolean);
const run = async (id, title, fn) => {
  if (!only.length || only.includes(id)) await scenario(id, title, (note) => fn((text) => note(true, text)));
};
const need = (ok, what) => {
  if (!ok) throw new Error(what);
};

/** Names of the places and buildings; none is a word of the app, so the search of the disk means something. */
const NAMES = {
  pile: 'Σκοπιά Κουκουβάγια',
  one: 'Σημείο Αλεπούς',
  cadre: 'Παρατηρητήριο Γεράκι',
  none: 'Φυλακείο Χελώνα',
  b1: 'Οίκημα Λεβάντα με Ανατολική Πτέρυγα Διαμονής',
  b2: 'Αποθήκη Θυμάρι Παλιών Υλικών',
  plan: 'Στρατόπεδο Ονείρου',
};
const SECRET = [CODE, CODE2, ...Object.values(NAMES)];
/** The code of the drawing as it is now: G changes it. */
const now = { code: CODE };

const o = await office('lochos');
const glsOf = () => path.join(o.data, 'stratopedo.gls');
const codeBox = (label) => o.page.getByLabel(label, { exact: true });

await run('A', 'first start: empty tab, the code', async (note) => {
  await o.nav('Υπηρεσίες');
  const tabs = (await main(o).getByRole('tab').allTextContents()).map(flat);
  need(tabs.at(-1).includes('Στρατόπεδο'), `last tab is ${tabs.at(-1)}`);
  await campTab(o);
  need((await campText(o)).includes('Το στρατόπεδο δεν έχει σχέδιο ακόμα.'), 'no empty text');
  await o.shot('A1-empty');
  need(!fs.existsSync(glsOf()), 'a file before the code');
  await press(o, 'Σχεδίασέ το…');
  const send = () => dialog(o).getByRole('button', { name: 'Ξεκίνα το σχέδιο' });
  await codeBox('Κωδικός').fill('abc');
  await codeBox('Ξανά ο κωδικός').fill('abc');
  need(await send().isDisabled(), 'short code accepted');
  need(flat(await dialog(o).textContent()).includes('6 χαρακτήρες'), 'no word about length');
  await o.shot('A2-short');
  await codeBox('Κωδικός').fill(CODE);
  await codeBox('Ξανά ο κωδικός').fill(CODE + 'x');
  need(await send().isDisabled(), 'two different codes accepted');
  need(flat(await dialog(o).textContent()).includes('δεν είναι ίδιοι'), 'no word about difference');
  await o.shot('A3-differ');
  need(!fs.existsSync(glsOf()), 'a file before the good code');
  await codeBox('Ξανά ο κωδικός').fill(CODE);
  await send().click();
  await o.page.locator('.campdraw').waitFor();
  await wait(800);
  await o.shot('A4-draw');
  note(`tabs ${tabs.length}; short and unequal refused; drawing mode opened`);
});

/** How many pieces are on the canvas. */
const count = () => items(o).count();

await run('B', 'draw with the mouse, link services, undo, save', async (note) => {
  const start = await count();
  // the ready sketch has a fence and a gate; a second closed fence is drawn by hand and pulled to six points
  await dragPiece(o, 'Δρόμος', 0.5, 0.55);
  await o.page.keyboard.press('Escape');
  await dragPiece(o, 'Περίφραξη', 0.42, 0.68);
  for (const side of [0, 2]) await dragBy(o, o.page.locator('[data-plan-mid]').nth(side), side ? 30 : -30);
  await o.page.keyboard.press('Escape');
  await dragPiece(o, 'Κτίριο', 0.3, 0.3);
  await nameSelected(o, NAMES.b1);
  await dragPiece(o, 'Κτίριο', 0.7, 0.3);
  await nameSelected(o, NAMES.b2);
  const spots = [
    [NAMES.pile, 0.14, 0.18, 'Σκοπιά Πύλης'],
    [NAMES.one, 0.86, 0.18, 'Θαλαμοφύλακες (α'],
    [NAMES.cadre, 0.14, 0.84, 'ΑΥΔΜ'],
    [NAMES.none, 0.86, 0.84, null],
  ];
  for (const [name, x, y, svc] of spots) {
    await dragPiece(o, 'Θέση υπηρεσίας', x, y);
    await nameSelected(o, name);
    if (svc) await tick(o, svc);
    if (name === NAMES.one) {
      await press(o, 'Μόνο κάποιες θέσεις…');
      const boxes = dialog(o).locator('.camp__seats input');
      const n = await boxes.count();
      need(n > 1, 'no seats to choose');
      for (let i = 2; i < n; i++) await boxes.nth(i).uncheck();
      await o.shot('B1-seats');
      await dialog(o).getByRole('button', { name: 'Εντάξει' }).click();
      await wait(400);
    }
  }
  await o.shot('B2-drawn');
  const now = await count();
  need(now >= start + 8, `pieces ${start} -> ${now}`);
  const saidName = () =>
    items(o)
      .allTextContents()
      .then((t) => t.join(' ').includes(NAMES.none));
  await o.page.keyboard.press('Control+z');
  await wait(500);
  need(!(await saidName()) && (await count()) === now, 'Ctrl+Z did not take back the last name');
  await press(o, 'Αναίρεση', o.page.locator('.campdraw'));
  need((await count()) === now - 1, '«Αναίρεση» did not take back the last piece');
  await dragPiece(o, 'Θέση υπηρεσίας', 0.86, 0.84);
  await nameSelected(o, NAMES.none);
  need((await count()) === now, 'the place did not come back');
  note(`pieces ${start} -> ${now}; Ctrl+Z took back the name, «Αναίρεση» the piece; drawn again`);
  await o.page.getByLabel('Όνομα σχεδίου').fill(NAMES.plan);
  await press(o, 'Αποθήκευση', o.page.locator('.campdraw'));
  await o.page.locator('.campday').waitFor();
  await wait(1000);
  const plan = (await plansOf(o))[0];
  need(plan?.name === NAMES.plan, 'plan name not saved');
  const saved = JSON.stringify(plan);
  for (const name of [NAMES.b1, NAMES.b2, NAMES.pile, NAMES.one, NAMES.cadre, NAMES.none])
    need(saved.includes(name), `«${name}» not saved`);
  const drawn = plan.items.filter((i) => i.k === 'fence').at(-1);
  need(drawn.closed && drawn.pts.length === 6, `the drawn fence: closed ${drawn.closed}, ${drawn.pts.length} points`);
  note('a closed fence of 6 points drawn by hand');
  const places = plan.items.filter((i) => i.links?.length);
  note(
    `links: ${places.map((p) => `${p.label}=${p.links.map((l) => `${l.name}${l.seats ? `[${l.seats.length}]` : ''}`).join('+')}`).join('; ')}`,
  );
  await o.shot('B3-saved');
});

await run('C', 'day view: hours, whole day, other days, no place', async (note) => {
  await campTab(o);
  const db = await disk(o);
  const day = await o.page.getByLabel('Ημέρα').inputValue();
  const cuts = await hours(o);
  await o.shot('C1-hours');
  need(cuts.length >= 2, `only ${cuts.length} hour pieces`);
  const nameOf = (id) => db.people.find((p) => p.id === id)?.last;
  const plan = (await plansOf(o))[0];
  const iso = (await o.page.evaluate(() => document.querySelector('.campday input')?.value)) ?? day;
  const dmy = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(iso);
  const date = dmy ? `${dmy[3]}-${dmy[2]}-${dmy[1]}` : iso;
  const g = db.guards[date] ?? {};
  const gate = plan.items.find((i) => i.label === NAMES.pile);
  const gatePosts = db.posts[date].filter((p) => gate.links.some((l) => l.id === p.block));
  const want = gatePosts.map((p) => nameOf(g[p.k])).filter(Boolean);
  need(want.length > 0, `no man on ${NAMES.pile} in the database on ${date}`);
  const seen = cuts.flatMap((c) => c.places[NAMES.pile] ?? []).map(up);
  for (const w of want)
    need(
      seen.some((s) => s.includes(up(w))),
      `${w} not seen at ${NAMES.pile}: ${seen.join(',')}`,
    );
  note(`${date}: ${cuts.map((c) => c.time).join(' | ')}; gate men ${want.join(',')}`);
  await press(o, 'Όλη η μέρα', main(o));
  const side = flat(await o.page.locator('.campday__side').textContent());
  need(/\d+ από \d+ θέσεις/.test(side), `no count: ${side}`);
  need(side.includes('Δεν έχουν σημείο στο σχέδιο'), 'no list of services with no place');
  await o.shot('C2-day');
  await smallWindow(o);
  note(side.slice(0, 200));
  await main(o).getByRole('button', { name: 'Επόμενη μέρα' }).click();
  await wait(600);
  const next = await o.page.getByLabel('Ημέρα').inputValue();
  await main(o).getByRole('button', { name: 'Προηγούμενη μέρα' }).click();
  await main(o).getByRole('button', { name: 'Προηγούμενη μέρα' }).click();
  await wait(600);
  const prev = await o.page.getByLabel('Ημέρα').inputValue();
  need(next !== prev && next !== day && prev !== day, 'day arrows');
  await o.shot('C3-previous');
  note(`arrows: ${prev} < ${day} < ${next}`);
});

// The day three days ahead has no duties yet: every seat of the gate is empty there.
const AHEAD = 4;
const toEmptyDay = async () => {
  await campTab(o);
  const today = main(o).getByRole('button', { name: 'Σήμερα', exact: true });
  if (await today.count()) await today.click();
  for (let i = 0; i < AHEAD; i++) await main(o).getByRole('button', { name: 'Επόμενη μέρα' }).click();
  await press(o, 'Όλη η μέρα', main(o));
  await pressPlace(o, NAMES.pile);
};
const sideText = async () => up(await o.page.locator('.campday__side').textContent());

/** Whether the boxes of `selector` are on one line (their middles are near each other). */
const oneLine = (selector) =>
  o.page.$$eval(selector, (all) => {
    const mid = all.map((e) => e.getBoundingClientRect()).map((r) => r.top + r.height / 2);
    return Math.max(...mid) - Math.min(...mid) < 20;
  });

await run('D', '«Βάλε άτομο», Θέσεις and «Αναίρεση»', async (note) => {
  await toEmptyDay();
  need(await oneLine('.campday__bar > *'), 'the head row of the sketch takes two lines');
  const date = (await o.page.getByLabel('Ημέρα').inputValue()).replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, '$3-$2-$1');
  const plan = (await plansOf(o))[0];
  const gate = plan.items.find((i) => i.label === NAMES.pile);
  let db = await disk(o);
  const posts = db.posts[date].filter((p) => gate.links.some((l) => l.id === p.block));
  need(posts.length && !posts.some((p) => db.guards[date]?.[p.k]), `the gate of ${date} is not empty`);
  await o.shot('D1-empty-seat');
  await o.page.locator('.campday__side').getByRole('button', { name: 'Βάλε άτομο' }).first().click();
  await wait(800);
  await o.shot('D2-window');
  await dialog(o)
    .getByRole('button', { name: /Βάλ. αυτόν/ })
    .first()
    .click();
  await wait(1200);
  db = await disk(o);
  const filled = posts.find((p) => db.guards[date]?.[p.k]);
  need(filled, 'nobody saved on the seat');
  const name = db.people.find((p) => p.id === db.guards[date][filled.k]).last;
  need((await sideText()).includes(up(name)), `${name} not at the place: ${await sideText()}`);
  await o.shot('D3-filled');
  await press(o, 'Άνοιξε στις Θέσεις', o.page.locator('.campday__side'));
  await wait(1000);
  need(up(await o.text()).includes(up(name)), `${name} not in Θέσεις`);
  await o.shot('D4-theseis');
  need(await oneLine('.guard__tabs [role=tab]'), 'the tabs of Θέσεις take two lines');
  await o.page.locator('.topbar').getByRole('button', { name: 'Αναίρεση' }).click();
  await wait(1200);
  db = await disk(o);
  need(!db.guards[date]?.[filled.k], 'undo did not empty the seat');
  need(!up(await o.text()).includes(up(name)), `${name} still in Θέσεις`);
  await toEmptyDay();
  need(!(await sideText()).includes(up(name)), `${name} still on the sketch`);
  note(`${date}: ${name} chosen, on the sketch and in Θέσεις; «Αναίρεση» took him out of both`);
});

const lock = async () => {
  await press(o, 'Κλείδωσε', main(o));
  await o.page.getByText('Το σχέδιο του στρατοπέδου είναι κλειδωμένο.').waitFor();
};
const tryCode = async (code) => {
  await main(o).getByLabel('Κωδικός', { exact: true }).fill(code);
  await main(o).getByRole('button', { name: 'Άνοιξε', exact: true }).click();
  await wait(1200);
  return (await campText(o)).replace(/.*κλειδωμένο\./, '');
};

await run('E', 'lock, wrong codes, restart, no plain text on the disk', async (note) => {
  await campTab(o);
  await lock();
  await o.shot('E1-locked');
  const said = [];
  for (let i = 0; i < 5; i++) said.push(await tryCode(`lathos-kodikos-${i}`));
  need((await campState(o)).state === 'locked', 'opened with a wrong code');
  const sixth = await tryCode(CODE);
  need((await campState(o)).state === 'locked' && /Περίμενε \d+/.test(sixth), `6th did not wait: ${sixth}`);
  await o.shot('E2-wait');
  note(`1st «${said[0].slice(0, 60)}»; 6th «${sixth.slice(0, 60)}»`);
  await wait(31000);
  await tryCode(CODE);
  need((await campState(o)).state === 'open', 'the right code after the wait did not open');
  note('after 31 s the right code opened it');
  await o.stop();
  await startAt(o);
  await campTab(o);
  need((await campState(o)).state === 'locked', 'restart is not locked');
  await tryCode(CODE);
  need((await campState(o)).state === 'open', 'the right code did not open');
  await o.shot('E3-open-again');
  await o.stop();
  const files = filesUnder(o.root);
  need(files.includes(glsOf()), 'no stratopedo.gls');
  const found = plainIn(files, SECRET);
  need(!found.length, found.join('; '));
  note(`${files.length} files read (gls, db, logs, localStorage, temp), nothing in plain`);
  await startAt(o);
});

const openWith = async (code) => {
  await campTab(o);
  if ((await campState(o)).state === 'locked') await tryCode(code);
};
await run('F', '«Εκτύπωση…»', async (note) => {
  await openWith(CODE);
  await press(o, 'Εκτύπωση…', main(o));
  await wait(2500);
  const d = dialog(o);
  const text = flat(await d.textContent());
  for (const t of ['Με ονόματα', 'Χωρίς ονόματα', 'Χωρίς θέσεις']) need(text.includes(t), `no choice ${t}`);
  const buttons = (await d.getByRole('button').allTextContents()).map(flat);
  need(!buttons.some((b) => /Excel|PDF/i.test(b)), `buttons ${buttons}`);
  for (const [i, t] of ['Με ονόματα', 'Χωρίς ονόματα', 'Χωρίς θέσεις'].entries()) {
    await d.getByText(t, { exact: true }).first().click();
    await wait(3000);
    await o.shot(`F${i + 1}-print`);
  }
  const before = o.app.windows().length;
  await d
    .getByRole('button', { name: /^Εκτύπωση/ })
    .last()
    .click();
  await until('the print window', () => o.app.windows().length > before, 20000);
  const view = o.app.windows().at(-1);
  await wait(3000);
  await view.screenshot({ path: path.join(OUT, 'F4-print-window.png') });
  await o.app.evaluate(({ BrowserWindow }) => {
    const [first, ...rest] = BrowserWindow.getAllWindows().sort((a, b) => a.id - b.id);
    for (const w of rest) if (w.id !== first.id) w.close();
  });
  await wait(2500);
  await o.page.keyboard.press('Escape');
  await wait(500);
  const left = filesUnder(o.root).filter(
    (f) => /\.(xlsx|png|pdf)$/i.test(f) && !f.includes(`${path.sep}cfg${path.sep}`),
  );
  need(!left.length, `left on disk: ${left.map((f) => path.relative(TMP, f))}`);
  note(`3 choices; buttons ${buttons.filter(Boolean).join(', ')}; print window opened and closed; no file left`);
});

await run('G', 'new code, forgotten code, the dated file', async (note) => {
  await openWith(CODE);
  await more(o, 'Άλλαξε κωδικό…');
  await codeBox('Ο παλιός κωδικός').fill(CODE);
  await codeBox('Νέος κωδικός').fill(CODE2);
  await codeBox('Ξανά ο νέος κωδικός').fill(CODE2);
  await o.shot('G1-change');
  await dialog(o).getByRole('button', { name: 'Άλλαξε τον κωδικό' }).click();
  await wait(1500);
  await lock();
  await tryCode(CODE);
  need((await campState(o)).state === 'locked', 'the old code still opens');
  await tryCode(CODE2);
  need((await campState(o)).state === 'open', 'the new code does not open');
  now.code = CODE2;
  await lock();
  await press(o, 'Ξέχασα τον κωδικό…', main(o));
  await o.shot('G2-forget');
  await dialog(o).getByRole('button', { name: 'Ξεκίνα από την αρχή' }).click();
  await wait(1500);
  const dated = fs.readdirSync(o.data).filter((f) => /^stratopedo-.*\.gls$/.test(f));
  need(dated.length === 1 && !fs.existsSync(glsOf()), `files: ${fs.readdirSync(o.data)}`);
  await o.shot('G3-after-forget');
  await o.dlg(null, path.join(o.data, dated[0]));
  await press(o, 'Άνοιξε από αρχείο…', main(o));
  await dialog(o).getByRole('button', { name: 'Διάλεξε αρχείο…' }).click();
  await wait(500);
  await dialog(o).getByLabel('Κωδικός του αρχείου').fill(CODE2);
  await dialog(o).getByRole('button', { name: 'Άνοιξε', exact: true }).click();
  await wait(1500);
  await o.shot('G4-open-file');
  await dialog(o)
    .getByRole('button', { name: /Άνοιξέ το εδώ|Πρόσθεσέ τα/ })
    .click();
  await wait(2000);
  need((await plansOf(o))[0]?.name === NAMES.plan, 'the drawing did not come back');
  await o.shot('G5-back');
  note(`old code refused, new opens; ${dated[0]} opened with its code`);
});

await moreScenarios({ o, run, need, openWith, now, NAMES });
await unitScenario({ run, need, NAMES, SECRET });

await o.stop();
console.log(`\npictures: ${OUT}\nconsole errors: ${o.errors.length ? o.errors.join(' | ').slice(0, 600) : 'none'}`);
process.exit(results.every((r) => r.pass) ? 0 : 1);
