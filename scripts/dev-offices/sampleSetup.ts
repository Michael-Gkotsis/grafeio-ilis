// Day one of a sample office: the unit, rooms, signers, headers, rules and its own services.
//
// Purpose: `setupUnit` (soldiers, settings, services, cadre and their duties).
// Does NOT: make the register (sampleAssets.ts), the forms (sampleForms.ts) or the days (sampleDays.ts).
// Owner layer: scripts (dev tool only).
// Why: «Μονάδα» mode: an office of the tree is not a training centre.
// Covering test: test/dev-offices-sample.test.ts.
import { addDays, type ISODate } from '../../src/core/lib/dates';
import { upper } from '../../src/core/lib/text';
import type { CadreDutyCfg } from '../../src/core/model/cadreRecord';
import type { HeadZones } from '../../src/core/model/docHead';
import { kindText } from '../../src/core/model/unitWords';
import { setUnitKind } from '../../src/core/model/unit';
import { postsOf } from '../../src/core/duty/posts';
import { guessHk } from '../../src/core/people/hkRows';
import { run, type World } from './sampleRun';
import { makeSoldiers, ROOMS } from './samplePeople';
import { cadreRecord, makeCadre, signatureOf, type CadreSpec } from './sampleCadre';

/** «4η ΙΛΗ» → «4ης ΙΛΗΣ»: the header of a title says whose unit it is. */
export const genitive = (name: string): string =>
  name
    .replace(/(\d)η(?!\p{L})/gu, '$1ης')
    .replace(/(\d)ος(?!\p{L})/gu, '$1ου')
    .replace(/(^|\s)ΙΛΗ(?!\p{L})/u, '$1ΙΛΗΣ')
    .replace(/(^|\s)ΛΟΧΟΣ(?!\p{L})/u, '$1ΛΟΧΟΥ')
    .replace(/(^|\s)ΜΟΙΡΑ(?!\p{L})/u, '$1ΜΟΙΡΑΣ')
    .replace(/(^|\s)ΠΥΡΟΒΟΛΑΡΧΙΑ(?!\p{L})/u, '$1ΠΥΡΟΒΟΛΑΡΧΙΑΣ');

/** A day for the holiday of the unit, never 29/02 (it would repeat only in leap years). */
export const holidayDay = (start: ISODate): ISODate => {
  const d = addDays(start, 32);
  return d.endsWith('-02-29') ? addDays(d, 1) : d;
};

function headerSettings(w: World) {
  const [a, b, own] = w.lines;
  const text = [a, b, own].filter(Boolean);
  const unitName = upper(genitive(own));
  const full = text.map((t, i) => ({ k: 'text' as const, t, ...(i === 0 ? { b: true } : {}) }));
  return {
    unit: w.lines,
    unitName,
    heads: [
      {
        id: 'head-epis',
        name: 'Επίσημη (3 γραμμές + ημερομηνία)',
        z: [full, [], [{ k: 'date' as const }]] as HeadZones,
      },
      {
        id: 'head-small',
        name: kindText('Μικρή (μόνο Ίλη)', w.kind, 'ili'),
        z: [[{ k: 'text' as const, t: own, b: true }], [], [{ k: 'date' as const }]] as HeadZones,
      },
    ],
  };
}

function unitSettings(w: World, cadre: CadreSpec[]): void {
  const holiday = holidayDay(w.start);
  run(
    w,
    {
      t: 'setSettings',
      text: 'Μονάδα και έντυπα',
      settings: {
        ...headerSettings(w),
        mode: 'unit',
        unitKind: w.kind,
        unitSaved: true,
        setupDone: w.today,
        signers: { sergeant: signatureOf(cadre[7]), commander: signatureOf(cadre[0]) },
        rooms: { n: ROOMS, per: 2 },
        brand: { rank: 'ΕΠΛΧΙΑΣ' },
        holidays: { [holiday]: 'ΕΟΡΤΗ ΤΗΣ ΜΟΝΑΔΑΣ' },
        holidaysYearly: [holiday.slice(5)],
        dutyStart: '13:00',
        checkCols: { onlyUsed: true },
        headUse: {
          roster: { on: ['head-epis', 'head-small'], def: 'head-epis' },
          check: { on: ['head-epis'], def: 'head-epis' },
          reports: { on: ['head-epis', 'head-small'], def: 'head-small' },
          weapons: { on: ['head-epis'], def: 'head-epis' },
        },
      },
    },
    w.start,
  );
  setUnitKind(w.s.settings);
  run(
    w,
    {
      t: 'setRules',
      text: 'Κανόνες υπηρεσιών',
      rules: {
        ...w.s.rules,
        dutyMax: 12,
        dutyMaxPer: 'month',
        outRooms: { 3: [1, 2, 3, 4], 4: [5, 6, 7, 8] },
        newAvg: true,
        // the holidays of December and January come one after the other: 120 to 150 men cannot keep this rule
        noConsecHol: false,
      },
    },
    w.start,
  );
}

/** Own services: an armed gate with 2 per number, an ammunition post with «Ίδια άτομα», a strictly unarmed one. */
function services(w: World): void {
  const d = w.start;
  const phase = w.s.settings.phase;
  run(w, { t: 'addBlock', phase, name: 'Πύλη', armed: true, n: 4, per: 2, hrs: '', hkCol: '' }, d);
  run(w, { t: 'addBlock', phase, name: 'Φυλάκιο πυρομαχικών', armed: true, n: 4, per: 1, hrs: '' }, d);
  run(
    w,
    {
      t: 'addBlock',
      phase,
      name: 'Θυρωρός διοίκησης',
      armed: false,
      n: 1,
      per: 1,
      hrs: '08:00-14:00',
      only: 'unarmed',
    },
    d,
  );
  const post = w.s.settings.blocks?.find((b) => b.name === 'Φυλάκιο πυρομαχικών');
  if (!post) return;
  const stay = { days: 7, from: w.start, at: '13:00' };
  run(w, { t: 'editBlock', phase, id: post.id, name: post.name, hrs: {}, stay }, d);
}

const svc = (id: string, name: string, short: string, more: object = {}) => ({
  id,
  name,
  short,
  perDay: 1,
  h24: true,
  hkCol: '',
  ...more,
});

const CADRE_DUTY: Partial<CadreDutyCfg> = {
  groups: [
    {
      id: 'gOff',
      name: 'Αξιωματικοί',
      services: [
        svc('ayd', 'Αξιωματικός υπηρεσίας', 'ΑΥΔΜ'),
        svc('epo', 'Επόπτης ασφαλείας', 'ΕΠ', { h24: false, days: [0, 6], limit: 3 }),
      ],
    },
    {
      id: 'gNco',
      name: 'Υπαξιωματικοί',
      services: [svc('ypi', 'Υπαξιωματικός υπηρεσίας', 'ΥΠΙ', { perDay: 2 }), svc('aym', 'Βοηθός ΑΥΔΜ', 'ΒΑΥΔΜ')],
    },
  ],
  limits: { off: { base: 16, extra: 2 }, nco: { base: 6, extra: 1 } },
  rest: 1,
  carry: true,
  fairHol: true,
};

/** Leaves of the cadre known in advance (before the month plans are filled). */
function cadreLeaves(w: World): void {
  const c = w.s.cadreList;
  const abs = (i: number, kind: string, from: number, to: number, base: ISODate, note?: string) =>
    run(
      w,
      {
        t: 'addCadreAbs',
        abs: { cid: c[i].id, kind, from: addDays(base, from), to: addDays(base, to), ...(note ? { note } : {}) },
      },
      w.start,
    );
  abs(5, 'ka', 14, 20, w.start);
  abs(3, 'ka', -1, 5, w.today);
  abs(12, 'ka', 7, 16, w.today);
  abs(16, 'an', 0, 1, w.today, 'ΑΝΑΡΡΩΤΙΚΗ');
  run(
    w,
    { t: 'setCadreNoDuty', cid: c[9].id, from: addDays(w.today, 9), to: addDays(w.today, 10), note: 'ΟΙΚΟΓΕΝΕΙΑΚΟ' },
    w.start,
  );
}

function cadre(w: World, list: CadreSpec[]): void {
  for (const [i, c] of list.entries()) {
    const record = { ...cadreRecord(w, c, i), hk: guessHk(c.rank, w.s.settings.lists) };
    run(w, { t: 'saveCadre', cadre: record as never }, w.start);
  }
  run(
    w,
    { t: 'setSettings', settings: { cadreDuty: CADRE_DUTY as CadreDutyCfg }, text: 'Υπηρεσίες στελεχών' },
    w.start,
  );
  // the commander does no duty
  for (const [k, c] of w.s.cadreList.slice(1).entries()) {
    const i = k + 1;
    const off = /ΛΓΟΣ|ΙΛΧΟΣ|ΑΝΘΣΤΗΣ/.test(c.rank);
    const nco = {
      group: 'gNco',
      ...(i === 7 ? { more: ['gOff'] } : {}),
      ...(i === 11 ? { no24: { why: 'ΜΗΤΕΡΑ' } } : {}),
      ...(i === 13 ? { noDow: [5] } : {}),
    };
    run(w, { t: 'setCadreDutyOf', cid: c.id, person: off ? { group: 'gOff' } : nco }, w.start);
  }
  cadreLeaves(w);
}

export function setupUnit(w: World): void {
  const list = makeCadre(w);
  w.s = { ...w.s, people: makeSoldiers(w) };
  unitSettings(w, list);
  services(w);
  cadre(w, list);
  // a soldiers' service done by an officer (linked to the cadre group)
  const phase = w.s.settings.phase;
  const officer = { phase, name: 'Αξκος υπηρεσίας', armed: false, n: 1, hrs: '', who: 'cadre' as const };
  run(w, { t: 'addBlock', ...officer, cadreGroup: 'gOff' }, w.start);
  // a permanent person: the kitchen helper of the ΚΨΜ post
  const meal = postsOf(w.s.settings).find((p) => p.k.startsWith('Μ'));
  if (meal) run(w, { t: 'setSettings', settings: { fixed: { [meal.k]: 11 } }, text: 'Μόνιμος στη θέση' }, w.start);
  // light duties and own exceptions
  run(w, { t: 'setOffDays', pid: 23, days: [1, 3] }, w.start);
  run(w, { t: 'setCap', pid: 36, key: 'mg' as never, v: 'off' }, w.start);
  run(w, { t: 'setSkip', pid: 49, from: w.start, to: addDays(w.start, 18), why: 'ΒΟΗΘΟΣ ΙΑΤΡΕΙΟΥ' }, w.start);
}
