// Scenarios K and L of bench/rooms-levels-e2e.mjs: a λόχος with no drawing is as before, and data that an older version
// changed (a new θάλαμος of a soldier, the κάτοψη untouched). Dev only.
import fs from 'fs';
import { scenario, wait } from './levels-kit.mjs';
import { api, disk, edit, flat, main, office, openRoom, press, rooms, up } from './rooms-levels-kit.mjs';
import { xlsx } from './tableview-kit.mjs';

const BED = /κρεβάτ|φοριαμ|κάτοψ/i;
const KINDS = [
  ['hkai', 'ΗΚΑΙ'],
  ['froura', 'ΦΡΟΥΡΑ'],
  ['outs', 'Εξοδούχοι'],
];
const addDays = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Athens' });

/** Each paper of tomorrow as its cell texts. */
async function papers(o, note) {
  const out = {};
  for (const [kind, name] of KINDS) {
    const r = await api(o, 'exportFile', kind, addDays(1), { ack: true });
    if (!r?.ok) note(false, `${o.name}: ${name} not made: ${r?.error}`);
    else out[kind] = xlsx(r.file).map((s) => s.rows.map((row) => row.map(flat).join('|')));
  }
  return out;
}
/** What the screens of an office say about beds. */
async function speaks(o, note) {
  const said = (where, text) =>
    note(
      !BED.test(text),
      `${where}: ${BED.test(text) ? 'says «' + text.match(new RegExp(`.{0,30}(${BED.source}).{0,30}`, 'i'))[0] + '»' : 'no word about beds'}`,
    );
  await o.nav('Θάλαμοι');
  await wait(800);
  const empty = flat(await o.text());
  await o.shot('K-rooms-empty');
  note(
    !(await main(o).locator('[data-plan-place]').count()) && empty.length > 10,
    `«Θάλαμοι» empty state: ${empty.slice(0, 200)}`,
  );
  await o.nav('Σήμερα');
  await wait(1200);
  said('«Σήμερα»', flat(await o.text()));
  for (const screen of ['Στρατιώτες', 'Στελέχη']) {
    await o.nav(screen);
    await wait(900);
    await main(o).locator('.ptable__row').first().click();
    await wait(900);
    await o.shot('K-card-' + (screen === 'Στρατιώτες' ? 'soldier' : 'cadre'));
    const card = flat(await o.page.locator('.ui-sheet').first().textContent());
    said(`card of ${screen}`, card);
    await o.page.keyboard.press('Escape');
    await wait(500);
  }
  await o.nav('Αναλύσεις');
  await wait(1000);
  await press(o, 'Φτιάξε την πρώτη σου προβολή', main(o));
  await wait(900);
  await o.shot('K-analyses');
  said('«Αναλύσεις», the rows to choose', flat(await o.text()));
  await o.nav('Έντυπα');
  await wait(1200);
  said('«Έντυπα»', flat(await o.text()));
}

async function zeroK(note) {
  const b = await office('drawn', { n: 30, prefix: 'Κ' });
  const day = addDays(1);
  await api(b, 'run', { t: 'autofill', date: day });
  const men = (await disk(b)).people.slice(0, 5);
  await api(b, 'run', {
    t: 'outs',
    date: day,
    changes: men.map((p) => ({ pid: p.id, from: null, to: 'OUT' })),
    force: true,
  });
  await wait(1500);
  await b.stop();
  const a = await office('bare');
  await a.stop();
  fs.rmSync(a.data, { recursive: true, force: true });
  fs.cpSync(b.data, a.data, { recursive: true });
  await edit(a.data, { noPlans: true });
  await up(a);
  await up(b);
  note(!(await disk(a)).plans.length && (await disk(b)).plans.length > 0, 'same data: one copy with no κάτοψη');
  await speaks(a, note);
  const [pa, pb] = [await papers(a, note), await papers(b, note)];
  for (const [kind, name] of KINDS) {
    const size = pa[kind]?.flat().join('').length ?? 0;
    note(
      size > 100 && JSON.stringify(pa[kind]) === JSON.stringify(pb[kind]),
      `${name}: same cell texts with and without the κατόψεις (${size} letters)`,
    );
  }
}

async function oldL(note) {
  const o = await office('old', { n: 30, prefix: 'Λ' });
  const was = await disk(o);
  const man = was.people.find((p) => was.words[p.id].bed && p.room === 1);
  const count = was.cover.total.s.noBed;
  const taken = async () => {
    await rooms(o);
    await openRoom(o, 'Θάλαμος 1');
    const places = await main(o).locator('[data-plan-place]').allTextContents();
    return { all: places.length, who: places.filter((t) => !/ελεύθερ/i.test(t)).length };
  };
  const before = await taken();
  await o.stop();
  await edit(o.data, { room: [man.id, 2] });
  await up(o);
  const d = await disk(o);
  note(!d.words[man.id].bed, `${man.last} moved to θάλαμος 2 by an old version: he lies on no bed`);
  note(d.cover.total.s.noBed === count + 1, `«Χωρίς κρεβάτι» ${count} → ${d.cover.total.s.noBed}`);
  await rooms(o, 'Χωρίς κρεβάτι');
  await o.shot('L-nobed');
  note(flat(await o.text()).includes(man.last), `the tab «Χωρίς κρεβάτι» names ${man.last}`);
  const after = await taken();
  await o.shot('L-room1');
  note(
    after.all === before.all && after.who === before.who - 1,
    `places of θάλαμος 1 with a man: ${before.who} → ${after.who} (of ${after.all})`,
  );
  await rooms(o, 'Πίνακας');
  await o.shot('L-table');
  note(flat(await o.text()).includes('Σύνολο'), 'the table opens');
  note(!o.errors?.length, `no console errors${o.errors?.length ? ': ' + o.errors[0] : ''}`);
}

export async function oldScenarios(want) {
  if (want('K'))
    await scenario(
      'K',
      'no drawing: the empty state, no word about beds, ΗΚΑΙ / ΦΡΟΥΡΑ / Εξοδούχοι as with drawings',
      zeroK,
    );
  if (want('L')) await scenario('L', 'data of an old version: the moved soldier lies on no bed, nothing breaks', oldL);
}
