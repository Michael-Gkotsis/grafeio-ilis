// The soldiers of a sample office: ΕΣΣΟ series, names, numbers, weapons.
//
// Purpose: `essoSeriesOf` (the series that serve today) and `makeSoldiers`.
// Does NOT: run commands (the people are put in the state by sampleSetup.ts) or make the cadre (sampleCadre.ts).
// Owner layer: scripts (dev tool only).
// Why: a unit has a steady flow of soldiers, so they come from the last series, all in strength before the history
//   starts; the oldest series is discharged in the next months.
// Covering test: test/dev-offices-sample.test.ts.
import { addDays, type ISODate } from '../../src/core/lib/dates';
import { essoPersonTxt, ESSO_SERIES } from '../../src/core/esso/esso';
import { addMonths } from '../../src/core/leaves/months';
import type { Esso } from '../../src/core/model/documents';
import type { Person } from '../../src/core/model/person';
import { essoMonthsOf } from '../../src/core/people/unitMode';
import { kindText } from '../../src/core/model/unitWords';
import { FEMALE_NAMES, MALE_NAMES, SURNAMES } from './sampleNames';
import type { World } from './sampleRun';

/** Days between enlistment and coming to the unit (the training). */
const TRAINING = 40;
const MONTHS = 12;
const ROOMS_USED = 8;
export const ROOMS = ROOMS_USED;

/** A series with the day its men enlisted. */
export interface Series {
  esso: Esso;
  enlisted: ISODate;
}

/** The series (newest first, at most 4) whose men are in the unit before `start` and not yet discharged at `today`. */
export function essoSeriesOf(today: ISODate, start: ISODate): Series[] {
  const months = essoMonthsOf();
  const y = +today.slice(0, 4);
  const all = [y - 2, y - 1, y].flatMap((year) =>
    ESSO_SERIES.map((s) => ({
      esso: { s, y: year },
      enlisted: `${year}-${String(months[s]).padStart(2, '0')}-01`,
    })),
  );
  return all
    .filter((x) => addDays(x.enlisted, TRAINING) <= start && addMonths(x.enlisted, MONTHS) > addDays(today, 7))
    .sort((a, b) => b.enlisted.localeCompare(a.enlisted))
    .slice(0, 4);
}

const WOMEN = new Set(FEMALE_NAMES);

/** A man's name not yet used in this office. */
function uniqueName(w: World, used: Set<string>): { last: string; first: string } {
  for (;;) {
    const last = w.rnd.pick(SURNAMES);
    const first = w.rnd.pick(MALE_NAMES);
    if (!used.has(last + first) && !WOMEN.has(first)) {
      used.add(last + first);
      return { last, first };
    }
  }
}

const mainSpec = (w: World): string => (w.kind === 'pyr' ? 'ΠΒ' : w.kind === 'lochos' ? 'ΠΖ' : 'ΤΘ');
const siOf = (i: number): string =>
  i % 29 === 7 ? 'Ι3 ΧΩΡΙΣ ΟΠΛΟ' : i % 31 === 11 ? 'Ι3 ΜΕ ΟΠΛΟ' : i % 37 === 13 ? 'Ι4' : i % 11 === 4 ? 'Ι2' : 'Ι1';
const postOf = (i: number): string | null =>
  i === 10 ? 'ΚΨΜ' : i === 22 ? 'ΓΡΑΦΕΑΣ ΙΛΗΣ' : i === 35 ? 'ΟΔΗΓΟΣ' : i === 48 ? 'ΒΟΗΘΟΣ ΙΑΤΡΕΙΟΥ' : null;

/** Number ranges of one office: no two slots share an ΑΣΜ or a weapon number. */
export const numbersOf = (slot: number) => ({
  asm: (i: number, jitter: number) => String(1_000_000 + slot * 100_000 + i * 131 + jitter),
  weapon: (i: number) => String(slot * 100_000 + 10_000 + i),
  extra: (i: number) => String(slot * 100_000 + 20_000 + i),
  machine: (i: number) => 'Π' + (slot * 100_000 + 30_000 + i),
  pistol: (i: number) => 'Π' + (slot * 100_000 + 40_000 + i),
  am: (i: number) => String(slot * 10_000 + 100 + i * 13),
});

function soldier(w: World, i: number, series: Series, name: { last: string; first: string }): Person {
  const room = (i % ROOMS_USED) + 1;
  const si = siOf(i);
  const armed = si !== 'Ι3 ΧΩΡΙΣ ΟΠΛΟ' && si !== 'Ι4';
  const n = numbersOf(w.slot);
  const specs = [mainSpec(w), mainSpec(w), mainSpec(w), 'ΠΖ', 'ΠΒ', 'ΜΧ', 'ΔΒ', 'ΤΧ', 'ΥΓ', 'ΕΜ'];
  const post = postOf(i);
  return {
    id: i + 1,
    rank: i % 26 === 3 ? 'ΔΝΕΑΣ' : i % 41 === 9 ? 'ΥΔΝΕΑΣ' : 'ΣΤΡ',
    ...(i % 23 === 5 ? { origin: 'ΕΠΟΠ' } : {}),
    spec: specs[i % specs.length],
    ...name,
    father: w.rnd.pick(MALE_NAMES),
    asm: n.asm(i, w.rnd.int(100)),
    phone: '69' + w.rnd.digits(8),
    room,
    si,
    ...(si === 'Ι3 ΧΩΡΙΣ ΟΠΛΟ' ? { siCat: 'ΟΡΘΟΠΑΙΔΙΚΟ' } : {}),
    post: post && kindText(post, w.kind, 'ili'),
    role: i < ROOMS_USED ? 'ΘΑΛΑΜΑΡΧΗΣ' : null,
    essos: essoPersonTxt(series.esso),
    attached: i === 77,
    active: true,
    notes: i === 15 ? 'ΑΛΛΕΡΓΙΑ ΣΤΗΝ ΠΕΝΙΚΙΛΙΝΗ' : '',
    ...(i % 9 === 2 ? { dn: true } : {}),
    ...(armed && i % 17 !== 6 ? { weapon: n.weapon(i), wtype: 'G3A3', rack: 'Ε' + ((i % 20) + 1) } : {}),
    ...(i % 3 === 0 ? { iban: 'GR' + w.rnd.digits(25), amka: w.rnd.digits(11), afm: w.rnd.digits(9) } : {}),
    religion: i % 19 === 4 ? 'Ρωμαιοκαθολικός' : i % 43 === 8 ? 'Δεν δηλώνει' : 'Χριστιανός Ορθόδοξος',
    blood: w.rnd.pick(['0+', 'Α+', 'Β+', 'ΑΒ+', '0-', 'Α-']),
    inOn: addDays(series.enlisted, TRAINING),
  } as Person;
}

/** 120 to 150 soldiers from the series that serve now; two of them are namesakes with other fathers. */
export function makeSoldiers(w: World): Person[] {
  const series = essoSeriesOf(w.today, w.start);
  const count = 120 + w.rnd.int(31);
  const used = new Set<string>();
  const people = Array.from({ length: count }, (_, i) => soldier(w, i, series[i % series.length], uniqueName(w, used)));
  const twin = people[60];
  const father = twin.father === 'ΙΩΑΝΝΗΣ' ? 'ΓΕΩΡΓΙΟΣ' : 'ΙΩΑΝΝΗΣ';
  people[61] = { ...people[61], last: twin.last, first: twin.first, father };
  // a few of the oldest series get a discharge day typed by hand in the next weeks (a unit sees these)
  const oldest = essoPersonTxt(series[series.length - 1].esso);
  const soon = people.filter((p) => p.essos === oldest).slice(3, 7);
  for (const [k, p] of soon.entries()) p.dischargeFix = { on: addDays(w.today, 12 + k * 7), why: 'ΔΙΑΤΑΓΗ ΑΠΟΛΥΣΗΣ' };
  return people;
}
