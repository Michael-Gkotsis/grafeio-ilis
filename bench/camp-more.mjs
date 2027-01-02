// Scenarios H, I, J, L and Z of bench/camp-e2e.mjs: the drawing on another office and on a new PC, the closed tab,
// old data and the office with no drawing. Dev only, not in CI.
import { execFileSync } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  Office,
  TMP,
  api,
  campState,
  campTab,
  campText,
  dialog,
  disk,
  flat,
  hours,
  main,
  more,
  office,
  plansOf,
  press,
  require,
  startAt,
  up,
  wait,
} from './camp-kit.mjs';

const JSZip = require('jszip');

/** A hash of the sheets, texts and styles of an Excel (no document times). */
async function partsHash(file) {
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const names = Object.keys(zip.files)
    .filter((n) => /^xl\/(worksheets\/|sharedStrings|styles)/.test(n) && !zip.files[n].dir)
    .sort();
  const h = crypto.createHash('sha1');
  for (const n of names) h.update(n).update(await zip.files[n].async('nodebuffer'));
  return `${h.digest('hex').slice(0, 12)} (${names.length} parts)`;
}
async function made(o, kind, date) {
  const r = await api(o, 'exportFile', kind, date, { ack: true });
  if (!r?.ok) throw new Error(`${kind}: ${r?.error}`);
  return partsHash(r.file);
}
const settingsSection = async (o, group, tab) => {
  await o.clearToasts();
  await o.nav('Ρυθμίσεις');
  await main(o)
    .getByRole('button', { name: new RegExp(`^${group}`) })
    .first()
    .click();
  await wait(600);
  await main(o).getByRole('tab', { name: tab }).click();
  await wait(600);
};

async function other(ctx, note, need) {
  const { o, openWith, now, NAMES } = ctx;
  await openWith(now.code);
  const file = path.join(TMP, 'sxedio.gls');
  await o.dlg(file);
  await more(o, 'Αποθήκευση σε αρχείο…');
  await wait(1000);
  need(fs.existsSync(file), 'no file written');
  const b = await office('lochos2', { tag: 'y', gate: 'Σκοπιά Κεντρικής Πύλης', cadreIds: 'zz', offset: 31 });
  ctx.offices.push(b);
  await campTab(b);
  await b.dlg(null, file);
  await press(b, 'Άνοιξε από αρχείο…', main(b));
  await dialog(b).getByRole('button', { name: 'Διάλεξε αρχείο…' }).click();
  await wait(500);
  await dialog(b).getByLabel('Κωδικός του αρχείου').fill(now.code);
  await dialog(b).getByRole('button', { name: 'Άνοιξε', exact: true }).click();
  await wait(1500);
  await b.shot('H1-question');
  const asks = await dialog(b).locator('.camp__ask').allTextContents();
  need(asks.length === 1, `${asks.length} questions: ${asks.map(flat)}`);
  await dialog(b).locator('.camp__ask .ui-dd').click();
  await b.page.getByRole('option', { name: 'Σκοπιά Κεντρικής Πύλης' }).click();
  await wait(400);
  await dialog(b)
    .getByRole('button', { name: /Άνοιξέ το εδώ|Πρόσθεσέ τα/ })
    .click();
  await wait(2000);
  const db = await disk(b);
  const plan = (await plansOf(b))[0];
  need(plan?.name === NAMES.plan, 'the drawing did not come');
  const gate = plan.items.find((i) => i.label === NAMES.pile);
  need(
    gate.links[0].id === db.blocks['Σκοπιά Κεντρικής Πύλης'],
    `link ${JSON.stringify(gate.links)} of ${JSON.stringify(db.blocks)}`,
  );
  const day = (await b.page.getByLabel('Ημέρα').inputValue()).replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, '$3-$2-$1');
  const want = db.posts[day]
    .filter((p) => p.block === gate.links[0].id)
    .map((p) => db.people.find((x) => x.id === db.guards[day]?.[p.k])?.last)
    .filter(Boolean);
  const seen = (await hours(b)).flatMap((c) => c.places[NAMES.pile] ?? []).map(up);
  need(want.length && want.every((w) => seen.some((s) => s.includes(up(w)))), `want ${want}, seen ${seen}`);
  await b.shot('H2-its-people');
  note(`one question (${flat(asks[0]).slice(0, 60)}); day view shows its men ${want.slice(0, 3)}`);
  await b.stop();
}

async function usb(ctx, note, need) {
  const { o, openWith, now, NAMES } = ctx;
  await openWith(now.code);
  const dir = path.join(TMP, 'usb');
  fs.mkdirSync(dir, { recursive: true });
  await o.dlg(null, dir);
  await settingsSection(o, 'Αυτός ο υπολογιστής', /Αντίγραφα/);
  await press(o, 'Αντίγραφο σε USB…', main(o));
  await wait(2500);
  const inside = path.join(dir, fs.readdirSync(dir)[0] ?? '');
  const files = fs.readdirSync(inside);
  need(files.includes('stratopedo.gls'), `no drawing on the USB: ${files}`);
  const db = files.filter((f) => f.endsWith('.db'))[0];
  need(db, 'no database on the USB');
  const pc = new Office('newpc');
  ctx.offices.push(pc);
  await startAt(pc);
  await pc.shot('I1-first-start');
  await pc.dlg(null, path.join(inside, db));
  await press(pc, 'Άλλαξες υπολογιστή; Φέρε τα δεδομένα από αντίγραφο…');
  await wait(1500);
  await pc.shot('I2-question');
  await dialog(pc).getByRole('button', { name: 'Επαναφορά και επανεκκίνηση' }).click();
  await wait(3000);
  await pc.stop();
  need(fs.existsSync(path.join(pc.data, 'stratopedo.gls')), 'the drawing did not come to the new PC');
  await startAt(pc);
  await campTab(pc);
  need((await campState(pc)).state === 'locked', 'not locked on the new PC');
  await pc.shot('I3-locked');
  await main(pc).getByLabel('Κωδικός', { exact: true }).fill(now.code);
  await press(pc, 'Άνοιξε', main(pc));
  await wait(1200);
  need((await plansOf(pc))[0]?.name === NAMES.plan, 'the code does not open it');
  await pc.shot('I4-open');
  note(`USB holds ${files.join(', ')}; new PC: locked, opens with the code`);
  await pc.stop();
}

const camp = (o) => main(o).getByRole('tab', { name: 'Στρατόπεδο' });
/** What the tabs, Ctrl+K and Βοήθεια say about the camp. */
async function said(o, shot) {
  await o.nav('Υπηρεσίες');
  await wait(800);
  const tab = await camp(o).count();
  await o.page.keyboard.press('Control+k');
  await wait(600);
  await o.page.keyboard.type('στρατόπεδο');
  await wait(900);
  await o.shot(`${shot}-palette`);
  const palette = up(flat(await o.page.locator('[role=dialog]').last().textContent()));
  await o.page.keyboard.press('Escape');
  await wait(400);
  await o.page.locator('.topbar').getByRole('button', { name: 'Βοήθεια' }).click();
  await wait(700);
  await main(o).getByRole('searchbox').fill('στρατόπεδο');
  await wait(900);
  await o.shot(`${shot}-help`);
  const help = up(flat(await main(o).textContent()));
  return {
    tab,
    palette: palette.includes('ΥΠΗΡΕΣΙΕΣ › ΣΤΡΑΤΟΠΕΔΟ'),
    help: help.includes('ΣΧΕΔΙΑΣΕ ΤΟ ΣΤΡΑΤΟΠΕΔΟ'),
  };
}
async function toggle(o, on) {
  await settingsSection(o, 'Η μονάδα μου', 'Λειτουργίες');
  const box = main(o).locator('.scr-set__tabs label', { hasText: 'Στρατόπεδο' }).locator('input');
  await box.scrollIntoViewIfNeeded();
  await box.setChecked(on);
  await wait(900);
}
async function closed(ctx, note, need) {
  const { o, openWith, now, NAMES } = ctx;
  await openWith(now.code);
  const before = await said(o, 'J0');
  need(before.tab && before.palette && before.help, `before: ${JSON.stringify(before)}`);
  await toggle(o, false);
  await o.shot('J1-switched-off');
  const off = await said(o, 'J2');
  need(!off.tab && !off.palette && !off.help, `closed: ${JSON.stringify(off)}`);
  await toggle(o, true);
  await openWith(now.code);
  need((await plansOf(o))[0]?.name === NAMES.plan, 'the drawing is gone');
  await o.shot('J3-back');
  note('closed: no tab, no Ctrl+K row, no Βοήθεια job; opened again with its drawing');
}

/** `main` before #954: the app that never heard of the camp. */
const OLD_APP = '440582ac';
async function old(ctx, note, need) {
  const { o, now, NAMES } = ctx;
  await o.stop();
  const wt = path.join(fs.mkdtempSync(path.join(TMP, 'old-')), 'main');
  const git = (...a) => execFileSync('git', a, { stdio: 'ignore' });
  git('worktree', 'add', '--detach', wt, OLD_APP);
  try {
    fs.symlinkSync(path.resolve('node_modules'), path.join(wt, 'node_modules'));
    execFileSync('npm', ['run', 'build'], { cwd: wt, stdio: 'ignore' });
    const link = (root) => {
      for (const n of ['dist', 'templates']) {
        fs.rmSync(path.join(o.cwd, n), { force: true });
        fs.symlinkSync(path.join(root, n), path.join(o.cwd, n));
      }
    };
    const gls = fs.readFileSync(path.join(o.data, 'stratopedo.gls'));
    link(wt);
    await startAt(o);
    await o.nav('Υπηρεσίες');
    await wait(800);
    need(!(await camp(o).count()), 'the old app has the tab: not the old app');
    for (const label of ['Σήμερα', 'Ρυθμίσεις', 'Στρατιώτες', 'Υπηρεσίες']) await o.nav(label);
    await o.shot('L1-old-app');
    const errors = [...o.errors];
    await o.stop();
    need(!errors.length, `old app errors: ${errors.join(' | ').slice(0, 200)}`);
    need(fs.readFileSync(path.join(o.data, 'stratopedo.gls')).equals(gls), 'the old app changed the drawing');
    link(path.resolve('.'));
    await startAt(o);
    await campTab(o);
    await main(o).getByLabel('Κωδικός', { exact: true }).fill(now.code);
    await press(o, 'Άνοιξε', main(o));
    await wait(1200);
    need((await plansOf(o))[0]?.name === NAMES.plan, 'the new app does not open the drawing after');
    await o.shot('L2-new-again');
    note(`${OLD_APP}: starts with no error, drawing untouched; the new app opens it again`);
  } finally {
    fs.rmSync(path.join(wt, 'node_modules'), { force: true });
    execFileSync('git', ['worktree', 'remove', '--force', wt], { stdio: 'ignore' });
    fs.rmSync(path.dirname(wt), { recursive: true, force: true });
  }
}

async function walk(o) {
  const folded = o.page.locator('.sidenav [aria-expanded="false"]:not(.sidenav__toggle)');
  for (let k = 0; k < 4 && (await folded.count()); k++) await folded.first().click();
  const rows = o.page.locator('.sidenav .navbtn');
  const n = await rows.count();
  for (let i = 0; i < n; i++) {
    await o.clearToasts();
    await rows.nth(i).click();
    await wait(900);
  }
  return n;
}
async function zero(ctx, note, need) {
  const { o, now } = ctx;
  await o.stop();
  const plain = await office('plain', {});
  ctx.offices.push(plain);
  const pages = await walk(plain);
  await campTab(plain);
  need((await campText(plain)).includes('Το στρατόπεδο δεν έχει σχέδιο ακόμα.'), 'no empty tab');
  await plain.shot('Z1-empty');
  need(!plain.errors.length, `console errors: ${plain.errors.join(' | ').slice(0, 300)}`);
  const day = (await disk(plain)).today;
  const without = { froura: await made(plain, 'froura', day), hkai: await made(plain, 'hkai', day) };
  await plain.stop();
  // the same data, now with the drawing of the first office next to it
  fs.copyFileSync(path.join(o.data, 'stratopedo.gls'), path.join(plain.data, 'stratopedo.gls'));
  await startAt(plain);
  await campTab(plain);
  await main(plain).getByLabel('Κωδικός', { exact: true }).fill(now.code);
  await press(plain, 'Άνοιξε', main(plain));
  await wait(1200);
  need((await campState(plain)).state === 'open', 'the copied drawing did not open');
  const withIt = { froura: await made(plain, 'froura', day), hkai: await made(plain, 'hkai', day) };
  need(JSON.stringify(without) === JSON.stringify(withIt), `papers differ: ${JSON.stringify([without, withIt])}`);
  note(
    `${pages} menu pages, no console error; ΦΡΟΥΡΑ ${without.froura} and ΗΚΑΙ ${without.hkai} the same with a drawing`,
  );
  await plain.stop();
  await startAt(o);
}

/** Registers the scenarios H, I, J, L and Z on the office of A–G. */
export async function moreScenarios(ctx) {
  ctx.offices = [];
  const { run, need } = ctx;
  await run('H', 'the drawing file in a second office', (note) => other(ctx, note, need));
  await run('I', 'USB copy and a new PC', (note) => usb(ctx, note, need));
  await run('J', '«Λειτουργίες»: the tab closed and open again', (note) => closed(ctx, note, need));
  await run('L', 'old data: the app of main before #954', (note) => old(ctx, note, need));
  await run('Z', 'an office with no drawing', (note) => zero(ctx, note, need));
  for (const o of ctx.offices) await o.stop();
}
