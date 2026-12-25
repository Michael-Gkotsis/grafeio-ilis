// The list sections of a cadre member's card: leaves, «Απαλλαγές», penalties, medical, measures, other states.
//
// Purpose: one builder for each section; null with nothing (penalties: «ΚΑΜΙΑ»).
// Does NOT: count balances or days by its own rules (core/cadre/balance).
// Owner layer: core/card (pure).
// Why: the balances are the app's own, for one year; the title says the year.
// Covering test: test/person-card-core.test.ts.
import {
  APAL,
  apalCard,
  apalLedger,
  daysInYear,
  daysTxt,
  leaveCfgOf,
  quotaBalances,
  usesQuota,
} from '../cadre/balance';
import { cadreStatusOf } from '../cadre/cadre';
import { cadrePageOf } from '../cadre/cadrePage';
import { measureItems } from '../cadre/measureList';
import { PRIVATE_MEASURE } from '../cadre/readyMeasures';
import type { ISODate } from '../lib/dates';
import type { Cadre, CadreAbs } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { col, listSection } from './sections';
import { entryTable, hideSick, type Entry } from './statusTable';
import { caps, day, touches } from './text';
import type { CardBlock, SectionDef } from './types';

/** Which list an absence goes to. */
type Kind = 'leave' | 'pun' | 'med' | 'other' | 'apal';

const END = '9999-12-31';

/** The kind of list of one absence: a leave of a quota or a leave column, a penalty, medical, «απαλλαγή» or other. */
function kindOf(s: AppState, a: CadreAbs): Kind {
  const col = cadreStatusOf(a, s.settings.lists).col;
  if (col === APAL) return 'apal';
  const page = cadrePageOf(col);
  if (page === 'leave' || leaveCfgOf(s.settings).quotas.some((q) => usesQuota(q, a.kind, s.settings.lists)))
    return 'leave';
  if (page === 'pun') return 'pun';
  return page === 'med' ? 'med' : 'other';
}

/** The days of the whole entry, counted year by year as the app counts leave days. */
function daysOf(s: AppState, a: CadreAbs): number {
  const count = leaveCfgOf(s.settings).count;
  let n = 0;
  for (let y = +a.from.slice(0, 4); y <= +a.to.slice(0, 4); y++) n += daysInYear(a, y, count, s.settings);
  return n;
}

/** The absences of one list that touch the range. */
function entries(s: AppState, cid: string, kind: Kind, range: [ISODate, ISODate]): Entry[] {
  return (s.cadreAbs || [])
    .filter((a) => a.cid === cid && touches(range, a.from, a.to) && kindOf(s, a) === kind)
    .map((a) => ({
      from: a.from,
      to: a.to,
      days: daysOf(s, a),
      kind: caps(cadreStatusOf(a, s.settings.lists).label),
      note: caps(a.note),
      sick: cadreStatusOf(a, s.settings.lists).col === 'an',
    }));
}

/** «Άδειες»: the balances of `year` and every leave of the range. */
export function cadreLeave(
  s: AppState,
  c: Cadre,
  today: ISODate,
  year: number,
  range: [ISODate, ISODate],
): SectionDef | null {
  const list = entries(s, c.id, 'leave', range);
  const bal = quotaBalances(s, c.id, year, undefined, today).filter((q) => q.entitled || q.used);
  if (!bal.length && !list.length) return null;
  const table: CardBlock = {
    t: 'table',
    cols: [col('ΕΙΔΟΣ', 16, 'l'), col('ΔΙΚΑΙΟΥΤΑΙ', 8), col('ΑΠΟ ΠΕΡΣΙ', 8), col('ΠΗΡΕ', 8), col('ΜΕΝΟΥΝ', 8)],
    rows: bal.map((q) => [
      caps(q.quota.name),
      daysTxt(q.base + q.extra),
      daysTxt(q.carry),
      daysTxt(q.used),
      daysTxt(q.left),
    ]),
  };
  const left = bal.reduce((n, q) => n + q.left, 0);
  return {
    id: 'leave',
    label: 'Άδειες',
    items: [
      ...(bal.length ? [{ id: 'leave.bal', label: 'Υπόλοιπα ' + year, on: true }] : []),
      ...(list.length ? [{ id: 'leave.list', label: 'Κάθε άδεια', on: true, count: list.length }] : []),
    ],
    private: [],
    blocks: (has) => {
      const b = bal.length > 0 && has('leave.bal');
      const l = list.length > 0 && has('leave.list');
      if (!b && !l) return [];
      const sec: CardBlock = b
        ? { t: 'sec', title: 'ΑΔΕΙΕΣ ' + year, right: 'ΜΕΝΟΥΝ ' + daysTxt(left) + (left === 1 ? ' ΜΕΡΑ' : ' ΜΕΡΕΣ') }
        : { t: 'sec', title: 'ΑΔΕΙΕΣ' };
      return [sec, ...(b ? [table] : []), ...(l ? [entryTable(hideSick(list, has('med.list')))] : [])];
    },
  };
}

/** «Απαλλαγές»: the ledger of one year, newest first. */
export function cadreApal(
  s: AppState,
  c: Cadre,
  today: ISODate,
  year: number,
  range: [ISODate, ISODate],
): SectionDef | null {
  const card = apalCard(apalLedger(s, c, today), year, leaveCfgOf(s.settings).apalExpire);
  const rows = card.rows.filter((r) => touches(range, r.d)).reverse();
  return listSection({
    id: 'apal',
    label: 'Απαλλαγές',
    item: 'Κάθε κίνηση ' + year,
    count: rows.length || (card.opening ? 1 : 0),
    blocks: () => [
      { t: 'sec', title: 'ΑΠΑΛΛΑΓΕΣ ' + year, right: 'ΜΕΝΕΙ ' + daysTxt(card.left) },
      ...(card.opening ? [{ t: 'wide', label: 'ΑΠΟ ΠΕΡΣΙ', text: daysTxt(card.opening) } as CardBlock] : []),
      ...(rows.length
        ? [
            {
              t: 'table',
              cols: [col('ΜΕΡΑ', 8), col('ΤΙ ΕΓΙΝΕ', 24, 'l'), col('ΚΙΝΗΣΗ', 8), col('ΥΠΟΛΟΙΠΟ', 8)],
              rows: rows.map((r) => [
                day(r.d),
                caps(r.what),
                r.gain ? '+' + daysTxt(r.gain) : '-' + daysTxt(r.take),
                daysTxt(r.left),
              ]),
            } as CardBlock,
          ]
        : []),
    ],
  });
}

/** «Ποινές»: always in the window; the title says the year when the range is one year. */
export function cadrePun(s: AppState, c: Cadre, range: [ISODate, ISODate], year?: number): SectionDef {
  const list = entries(s, c.id, 'pun', range);
  return {
    id: 'pun',
    label: 'Ποινές',
    items: [{ id: 'pun.list', label: 'Ποινές', on: true, count: list.length }],
    private: [],
    blocks: (has) =>
      has('pun.list')
        ? [
            { t: 'sec', title: year ? 'ΠΟΙΝΕΣ ' + year : 'ΠΟΙΝΕΣ' },
            list.length ? entryTable(list, 'ΠΟΙΝΗ') : { t: 'none', text: 'ΚΑΜΙΑ' },
          ]
        : [],
  };
}

/** «Ιατρικά» (private). */
export function cadreMed(s: AppState, c: Cadre, range: [ISODate, ISODate]): SectionDef {
  const list = entries(s, c.id, 'med', range);
  return {
    id: 'med',
    label: 'Ιατρικά',
    items: [],
    private: [{ id: 'med.list', label: 'Ιατρικά', empty: !list.length, count: list.length }],
    blocks: (has) => (has('med.list') && list.length ? [{ t: 'sec', title: 'ΙΑΤΡΙΚΑ' }, entryTable(list)] : []),
  };
}

/** «Ευεργετικά μέτρα» of the member that touch the range. */
export function cadreMeasures(s: AppState, c: Cadre, today: ISODate, range: [ISODate, ISODate]): SectionDef | null {
  const rows = measureItems(s, today)
    .flatMap((it) =>
      it.members
        .filter((m) => m.cid === c.id)
        // a ready measure is health data: the paper says neither which one nor why
        .map((m) => (it.ready ? { name: PRIVATE_MEASURE, m: { ...m, why: '' } } : { name: it.name, m })),
    )
    .filter(({ m }) => touches(range, m.from || '0001-01-01', m.to || END));
  return listSection({
    id: 'measures',
    label: 'Ευεργετικά μέτρα',
    item: 'Κάθε μέτρο',
    count: rows.length,
    blocks: () => [
      { t: 'sec', title: 'ΕΥΕΡΓΕΤΙΚΑ ΜΕΤΡΑ' },
      {
        t: 'table',
        cols: [col('ΜΕΤΡΟ', 24, 'l'), col('ΑΠΟ', 8), col('ΕΩΣ', 8), col('ΑΙΤΙΑ', 8, 'l')],
        rows: rows.map(({ name, m }) => [caps(name), day(m.from || undefined), day(m.to || undefined), caps(m.why)]),
      },
    ],
  });
}

/** «Άλλες καταστάσεις» (off at the start). */
export function cadreOther(s: AppState, c: Cadre, range: [ISODate, ISODate]): SectionDef | null {
  const list = entries(s, c.id, 'other', range);
  return listSection({
    id: 'other',
    label: 'Άλλες καταστάσεις',
    item: 'Κάθε κατάσταση',
    count: list.length,
    on: false,
    blocks: () => [{ t: 'sec', title: 'ΑΛΛΕΣ ΚΑΤΑΣΤΑΣΕΙΣ' }, entryTable(list)],
  });
}
