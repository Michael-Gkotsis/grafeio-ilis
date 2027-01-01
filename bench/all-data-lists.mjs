// The lists of «Ποιους αφορά» that bench/all-data-e2e.mjs checks, each with what the app's STATE says it must hold and
// the page that owns the data. It does not drive the form page and does not count with the engine of the papers.
// Dev only, made-up data.
import { norm, wait } from './levels-kit.mjs';
import * as kit from './all-data-kit.mjs';

const { today } = kit;

export const addDays = (d, n) => {
  const t = new Date(d + 'T12:00:00Z');
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};
export const plain = (t) =>
  norm(String(t))
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
export const month = today.slice(0, 7);
export const covers = (x, d) => x.from <= d && (!x.to || d <= x.to);
export const overlapsMonth = (x) => x.from <= month + '-31' && (x.to || '9999') >= month + '-01';

export const active = (s) => s.people.filter((p) => p.active);
export const weaponCats = (s) =>
  new Set(
    kit.core
      .catsOf(s)
      .filter((c) => c.kind === 'weapon')
      .map((c) => c.id),
  );
export const assetsOf = (s, kind) => {
  const cats = kit.core.catsOf(s);
  return (s.assets || []).filter((a) => !a.gone && cats.find((c) => c.id === a.cat)?.kind === kind);
};
export const surnames = (s, pids) => pids.map((id) => s.people.find((p) => p.id === id)?.last);

/**
 * The page that owns the data, as text. `presses` = buttons to press first (a filter, the kinds of a split list); the
 * text after each press and after each scroll is added, because a long list draws only the rows in sight.
 */
export const pageText = async (C, screen, presses = []) => {
  await C.reload();
  await C.nav(screen);
  await wait(700);
  let text = '';
  const read = async () => {
    for (let i = 0; i < 8; i++) {
      text += ' ' + (await C.text('body'));
      await C.page.mouse.move(500, 500);
      await C.page.mouse.wheel(0, 500);
      await wait(200);
    }
  };
  await read();
  for (const name of presses) {
    await C.page.getByRole('button', { name }).first().click();
    await wait(500);
    await read();
  }
  return plain(text);
};

// why: the list starts with Ιατρικά, Ποινές, Άδειες; «Νοσοκομείο» is in the choice «ΣΤΕΠ, νοσοκομείο, άγνοια…», not ticked
const statusesToday = (s) =>
  s.statuses.filter(
    (x) => ['LEAVE', 'EY', 'PUN'].includes(x.type) && x.from <= today && (x.open || today <= x.to),
  );
const seatsToday = (s) => Object.values(s.guards[today] || {}).filter((v) => v !== null && v !== '');
const movesToday = (s) => (s.weaponLog || []).filter((m) => m.outDay <= today && (!m.inDay || today <= m.inDay));

// one row of «Ποιους αφορά»: how it is chosen, how many rows the state says, the texts each row must hold
const THING = (name, rows, keys, page) => ({ name, sel: '.repkind__thing', rows, keys, page });
const KIND = (name, rows, keys, page) => ({ name, sel: '.repkind__tile', rows, keys, page });
export const LISTS = [
  THING(
    'Οχήματα',
    (s) => assetsOf(s, 'vehicle').length,
    (s) => assetsOf(s, 'vehicle').flatMap((a) => [a.plate, a.type]),
    {
      screen: 'Οχήματα',
      presses: [/^Ερπυστριοφόρα/],
      has: (s) => assetsOf(s, 'vehicle').map((a) => a.plate),
    },
  ),
  THING(
    'Όλα τα όπλα',
    (s) =>
      active(s).filter((p) => p.weapon).length +
      (s.assets || []).filter((a) => !a.gone && weaponCats(s).has(a.cat)).length,
    (s) => [...active(s).flatMap((p) => p.weapon || []), ...assetsOf(s, 'weapon').map((a) => a.no)],
  ),
  THING(
    'Εξοδούχοι',
    (s) => s.statuses.filter((x) => (x.type === 'OUT' || x.type === 'DN') && covers(x, today)).length,
    (s) =>
      surnames(
        s,
        s.statuses.filter((x) => (x.type === 'OUT' || x.type === 'DN') && covers(x, today)).map((x) => x.pid),
      ),
    {
      screen: 'Εξοδούχοι',
      presses: [/^Διαλεγμένοι/],
      has: (s) =>
        surnames(
          s,
          s.statuses.filter((x) => x.type === 'OUT' && covers(x, today)).map((x) => x.pid),
        ),
    },
  ),
  THING(
    'Υλικά',
    (s) => assetsOf(s, 'material').length,
    (s) => assetsOf(s, 'material').map((a) => a.type),
  ),
  THING(
    'Συντηρήσεις, καύσιμα',
    (s) => (s.assetLog || []).filter((e) => (e.date || e.day || '').startsWith(month)).length,
    () => [],
  ),
  THING(
    'Αιτήσεις',
    (s) => s.requests.filter((r) => r.date.startsWith(month)).length,
    (s) => s.requests.map((r) => r.text),
    {
      screen: 'Αιτήσεις',
      has: (s) => s.requests.map((r) => r.text),
    },
  ),
  THING(
    'Σημειώσεις',
    (s) => (s.notes || []).length,
    (s) => (s.notes || []).map((n) => n.text),
    {
      screen: 'Σημειώσεις',
      has: (s) => (s.notes || []).map((n) => n.text),
    },
  ),
  THING('Κινήσεις δύναμης', null, () => ['ΚΕΝΤΡΟ ΔΟΚΙΜΗΣ']),
  THING('Λήξεις', null, () => []),
  THING(
    'Υπηρεσίες στελεχών',
    (s) => (s.cadreDuties || []).filter((d) => d.date.startsWith(month)).length,
    () => [],
  ),
  THING(
    'Απουσίες στελεχών',
    (s) => (s.cadreAbs || []).filter(overlapsMonth).length,
    () => [],
  ),
  THING(
    'Μέτρα στελεχών',
    () => 1,
    () => [],
  ),
  // every θάλαμος of the unit, also one with no drawing (the page has a card for it too)
  THING(
    'Θάλαμοι',
    (s) => s.settings.rooms.n,
    () => [],
  ),
  THING('Κρεβάτια', null, () => []),
  THING('Φοριαμοί', null, () => []),
  KIND(
    'Στρατιώτες',
    (s) => active(s).length,
    (s) => active(s).map((p) => p.last),
  ),
  KIND(
    'Στελέχη',
    (s) => s.cadreList.filter((c) => c.active).length,
    (s) => s.cadreList.filter((c) => c.active).map((c) => c.last),
  ),
  // medical, penalties and absences in force today (a secondment and an exit are not of this list)
  KIND(
    'Καταστάσεις',
    (s) => statusesToday(s).length,
    (s) =>
      surnames(
        s,
        statusesToday(s).map((x) => x.pid),
      ).slice(0, 2),
  ),
  // one row for each seat of today that has a man
  KIND(
    'Υπηρεσίες ημέρας',
    (s) => seatsToday(s).length,
    (s) => surnames(s, seatsToday(s)).filter(Boolean).slice(0, 2),
  ),
  KIND(
    'Κινήσεις όπλων',
    (s) => movesToday(s).length,
    (s) =>
      surnames(
        s,
        movesToday(s).map((m) => m.pid),
      ).slice(0, 2),
  ),
  KIND(
    'Οπλισμός',
    (s) => active(s).filter((p) => p.weapon).length,
    (s) => active(s).flatMap((p) => p.weapon || []),
  ),
];
