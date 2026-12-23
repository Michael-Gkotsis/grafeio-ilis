// The list sections of a soldier's card: leaves, penalties, medical, moves, exits, requests, exceptions, weapon moves.
//
// Purpose: one builder for each section; every one gives null when there is nothing (penalties: «ΚΑΜΙΑ»).
// Does NOT: count balances or days by its own rules (core/leaves/balance, the app's day counting).
// Owner layer: core/card (pure).
// Why: the lists are the ones of the card and of the status screens.
// Covering test: test/person-card-core.test.ts.
import { statusesOf } from '../duty/statuses';
import { daysBetween, DOW_FULL, type ISODate } from '../lib/dates';
import { balanceOf } from '../leaves/balance';
import { TAP_KEY } from '../leaves/rules';
import { reqWhat } from '../hkai/hkaiText';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { ADIK_TYPES, LEAVE_KINDS, TYPES, type Status } from '../model/status';
import { medRecord, statusLbl } from '../people/kinds';
import { lvStart } from '../statuses/hours';
import { col, listSection } from './sections';
import { entryTable, hideSick, type Entry } from './statusTable';
import { caps, day, touches } from './text';
import type { CardBlock, SectionDef } from './types';

const END = '9999-12-31';

/** The statuses of a soldier in force (not waiting for approval) that touch the range and pass `keep`. */
function mine(s: AppState, pid: number, range: [ISODate, ISODate], keep: (x: Status) => boolean): Status[] {
  return statusesOf(s.statuses, pid).filter(
    (x) => !x.pending && keep(x) && touches(range, lvStart(x), x.open ? END : x.to),
  );
}

/** The words of a status on the card: the regular leave is written in full, not the screens' «ΚΑ». */
function kindWord(s: AppState, x: Status): string {
  const label = statusLbl(x, s.settings.lists);
  return x.type === 'LEAVE' && label === TYPES.LEAVE.label ? LEAVE_KINDS[0] : label;
}

/** A status as a row: the days of the whole entry, as the history of the card counts them. */
function entry(s: AppState, x: Status): Entry {
  return {
    from: lvStart(x),
    to: x.to,
    open: x.open,
    days: x.open ? '' : daysBetween(lvStart(x), x.to),
    kind: caps(kindWord(s, x)),
    note: caps(x.note),
  };
}

/** The balance table of the leaves: the rows of the card's «Άδειες» block, and the common limit. */
function balanceTable(s: AppState, p: Person, today: ISODate): CardBlock | null {
  const bal = balanceOf(s, p, today);
  const rows = bal.rows
    .filter((r) => r.right.now !== null || r.right.total !== null || r.max !== null || r.used > 0)
    .map((r) => {
      const have = r.key === TAP_KEY && p.resident ? null : (r.right.now ?? r.right.total);
      const of = have ?? r.max;
      return [caps(r.name), of ?? '', r.used, of === null ? '' : Math.max(0, of - r.used)];
    });
  const { used, limit } = bal.common ?? { used: 0, limit: 0 }; // an ΕΠΟΠ or ΟΒΑ has no common limit
  if (limit > 0) rows.push(['ΚΟΙΝΟ ΟΡΙΟ', limit, used, Math.max(0, limit - used)]);
  if (!rows.length) return null;
  const cols = [col('ΕΙΔΟΣ', 24, 'l'), col('ΔΙΚΑΙΟΥΤΑΙ', 8), col('ΠΗΡΕ', 8), col('ΜΕΝΟΥΝ', 8)];
  return { t: 'table', cols, rows };
}

/** «Άδειες»: balances and every leave. */
export function soldierLeave(s: AppState, p: Person, today: ISODate, range: [ISODate, ISODate]): SectionDef | null {
  const list = mine(s, p.id, range, (x) => TYPES[x.type].cat === 'abs').map((x) => ({
    ...entry(s, x),
    sick: x.type === 'SICK',
  }));
  const bal = balanceTable(s, p, today);
  if (!bal && !list.length) return null;
  const days = list.reduce((n, r) => n + (Number(r.days) || 0), 0);
  return {
    id: 'leave',
    label: 'Άδειες',
    items: [
      ...(bal ? [{ id: 'leave.bal', label: 'Υπόλοιπα', on: true }] : []),
      ...(list.length ? [{ id: 'leave.list', label: 'Κάθε άδεια', on: true, count: list.length }] : []),
    ],
    private: [],
    blocks: (has) => {
      const b = bal && has('leave.bal') ? bal : null;
      const l = list.length > 0 && has('leave.list');
      if (!b && !l) return [];
      const right = l ? 'ΠΗΡΕ ' + days + (days === 1 ? ' ΜΕΡΑ' : ' ΜΕΡΕΣ') : undefined;
      return [
        { t: 'sec', title: 'ΑΔΕΙΕΣ', ...(right ? { right } : {}) },
        ...(b ? [b] : []),
        ...(l ? [entryTable(hideSick(list, has('med.list')))] : []),
      ];
    },
  };
}

/** «Ποινές»: always in the window; «ΚΑΜΙΑ» with none. */
export function soldierPun(s: AppState, p: Person, range: [ISODate, ISODate]): SectionDef {
  const list = mine(s, p.id, range, (x) => TYPES[x.type].cat === 'pun').map((x) => entry(s, x));
  return {
    id: 'pun',
    label: 'Ποινές',
    items: [{ id: 'pun.list', label: 'Ποινές', on: true, count: list.length }],
    private: [],
    blocks: (has) =>
      has('pun.list')
        ? [{ t: 'sec', title: 'ΠΟΙΝΕΣ' }, list.length ? entryTable(list, 'ΠΟΙΝΗ') : { t: 'none', text: 'ΚΑΜΙΑ' }]
        : [],
  };
}

/** «Ιατρικά» (private): the records of the screen «Ιατρικά»; the absences without leave go with the moves. */
export function soldierMed(s: AppState, p: Person, range: [ISODate, ISODate]): SectionDef {
  const lists = s.settings.lists;
  const list = mine(s, p.id, range, (x) => medRecord(x, lists) && !ADIK_TYPES.includes(x.type)).map((x) => entry(s, x));
  return {
    id: 'med',
    label: 'Ιατρικά',
    items: [],
    private: [{ id: 'med.list', label: 'Ιατρικά', empty: !list.length, count: list.length }],
    blocks: (has) => (has('med.list') && list.length ? [{ t: 'sec', title: 'ΙΑΤΡΙΚΑ' }, entryTable(list)] : []),
  };
}

/** «Κινήσεις»: in and out of the strength, secondments, absences without leave. */
export function soldierMoves(s: AppState, p: Person, range: [ISODate, ISODate]): SectionDef | null {
  type Row = { on: ISODate; when: string; what: string; where: string };
  const moved = (p.moves || [])
    .filter((m) => !m.st)
    .map((m): Row => {
      const what = caps(m.why) || (m.dir === 'out' ? 'ΕΚΤΟΣ ΔΥΝΑΜΗΣ' : 'ΕΠΙΣΤΡΟΦΗ');
      return { on: m.on, when: day(m.on), what: what + (m.done ? '' : ' (ΠΡΟΓΡΑΜΜΑΤΙΣΜΕΝΗ)'), where: caps(m.where) };
    });
  const has = (on: ISODate | undefined, dir: 'in' | 'out') => (p.moves || []).some((m) => m.dir === dir && m.on === on);
  const came: Row[] =
    p.inOn && !has(p.inOn, 'in')
      ? [{ on: p.inOn, when: day(p.inOn), what: 'ΗΡΘΕ ΣΤΗ ΔΥΝΑΜΗ', where: caps(p.came) }]
      : [];
  const gone: Row[] =
    p.outOn && !has(p.outOn, 'out')
      ? [
          {
            on: p.outOn,
            when: day(p.outOn),
            what: 'ΕΚΤΟΣ ΔΥΝΑΜΗΣ',
            where: caps([p.outWhy, p.outTo].filter(Boolean).join(' · ')),
          },
        ]
      : [];
  const away: Row[] = mine(s, p.id, range, (x) => x.type === 'APS' || ADIK_TYPES.includes(x.type)).map((x) => ({
    on: x.from,
    when: day(x.from),
    what: caps(statusLbl(x, s.settings.lists)) + (x.open ? '' : ' ΕΩΣ ' + day(x.to)),
    where: caps(x.dest || x.note),
  }));
  const rows = [...moved, ...came, ...gone].filter((r) => touches(range, r.on)).concat(away);
  rows.sort((a, b) => b.on.localeCompare(a.on));
  return listSection({
    id: 'moves',
    label: 'Κινήσεις',
    item: 'Κάθε κίνηση',
    count: rows.length,
    blocks: () => [
      { t: 'sec', title: 'ΚΙΝΗΣΕΙΣ' },
      {
        t: 'table',
        cols: [col('ΜΕΡΑ', 8), col('ΚΙΝΗΣΗ', 16, 'l'), col('ΑΠΟ / ΠΡΟΣ', 24, 'l')],
        rows: rows.map((r) => [r.when, r.what, r.where]),
      },
    ],
  });
}

/** «Έξοδοι» (off at the start). */
export function soldierOuts(s: AppState, p: Person, range: [ISODate, ISODate]): SectionDef | null {
  const list = mine(s, p.id, range, (x) => TYPES[x.type].cat === 'out').map((x) => entry(s, x));
  return listSection({
    id: 'outs',
    label: 'Έξοδοι',
    item: 'Κάθε έξοδος',
    count: list.length,
    on: false,
    blocks: () => [{ t: 'sec', title: 'ΕΞΟΔΟΙ' }, entryTable(list)],
  });
}

/** «Αιτήσεις» (off at the start). */
export function soldierRequests(s: AppState, p: Person, range: [ISODate, ISODate]): SectionDef | null {
  const list = s.requests
    .filter((r) => r.pid === p.id && touches(range, r.date))
    .sort((a, b) => b.date.localeCompare(a.date));
  const answer = (r: (typeof list)[number]) =>
    r.decision === 'ok' ? 'ΕΓΚΡΙΘΗΚΕ' : r.decision === 'no' ? 'ΑΠΟΡΡΙΦΘΗΚΕ' : r.old ? 'ΧΩΡΙΣ ΑΠΑΝΤΗΣΗ' : 'ΠΕΡΙΜΕΝΕΙ';
  return listSection({
    id: 'req',
    label: 'Αιτήσεις',
    item: 'Κάθε αίτηση',
    count: list.length,
    on: false,
    blocks: () => [
      { t: 'sec', title: 'ΑΙΤΗΣΕΙΣ' },
      {
        t: 'table',
        cols: [col('ΜΕΡΑ', 8), col('ΑΙΤΗΜΑ', 28, 'l'), col('ΑΠΑΝΤΗΣΗ', 12, 'l')],
        rows: list.map((r) => [day(r.date), caps(reqWhat(r, s.settings.lists)), answer(r)]),
      },
    ],
  });
}

/** «Εξαιρέσεις υπηρεσιών» (off): the exceptions of the card, the weekdays off and the «Κωλυόμενος» states. */
export function soldierSkips(s: AppState, p: Person, range: [ISODate, ISODate]): SectionDef | null {
  const rows = [
    ...(p.skips || [])
      .filter((k) => touches(range, k.from, k.to))
      .map((k) => ({
        from: k.from,
        to: k.to,
        why: caps(k.why || (k.armed ? 'ΧΩΡΙΣ ΕΝΟΠΛΗ' : 'ΧΩΡΙΣ ΥΠΗΡΕΣΙΑ')),
      })),
    ...mine(s, p.id, range, (x) => x.type === 'KOL').map((x) => ({
      from: x.from,
      to: x.open ? '' : x.to,
      why: caps(statusLbl(x, s.settings.lists)),
    })),
  ].sort((a, b) => b.from.localeCompare(a.from));
  const off = (p.offDays || []).map((d) => caps(DOW_FULL[d]));
  return listSection({
    id: 'skips',
    label: 'Εξαιρέσεις υπηρεσιών',
    item: 'Κάθε εξαίρεση',
    count: rows.length + (off.length ? 1 : 0),
    on: false,
    blocks: () => [
      { t: 'sec', title: 'ΕΞΑΙΡΕΣΕΙΣ ΥΠΗΡΕΣΙΩΝ' },
      ...(off.length
        ? [{ t: 'wide', label: 'ΚΑΘΕ ΕΒΔΟΜΑΔΑ', text: 'ΧΩΡΙΣ ΥΠΗΡΕΣΙΑ: ' + off.join(', ') } as CardBlock]
        : []),
      ...(rows.length
        ? [
            {
              t: 'table',
              cols: [col('ΑΠΟ', 8), col('ΕΩΣ', 8), col('ΑΙΤΙΑ', 32, 'l')],
              rows: rows.map((r) => [day(r.from), r.to ? day(r.to) : 'ΧΩΡΙΣ ΛΗΞΗ', r.why]),
            } as CardBlock,
          ]
        : []),
    ],
  });
}

/** «Κινήσεις όπλων» (off). */
export function soldierWeapons(s: AppState, p: Person, range: [ISODate, ISODate]): SectionDef | null {
  const list = (s.weaponLog || [])
    .filter((m) => m.pid === p.id && touches(range, m.outDay, m.inDay || END))
    .sort((a, b) => (b.outDay + b.outTime).localeCompare(a.outDay + a.outTime));
  return listSection({
    id: 'wmoves',
    label: 'Κινήσεις όπλων',
    item: 'Κάθε κίνηση',
    count: list.length,
    on: false,
    blocks: () => [
      { t: 'sec', title: 'ΚΙΝΗΣΕΙΣ ΟΠΛΩΝ' },
      {
        t: 'table',
        cols: [col('ΒΓΗΚΕ', 11), col('ΓΥΡΙΣΕ', 11), col('ΟΠΛΟ', 10, 'l'), col('ΛΟΓΟΣ', 16, 'l')],
        rows: list.map((m) => [
          day(m.outDay) + ' ' + m.outTime,
          m.inDay ? day(m.inDay) + ' ' + (m.inTime || '') : '',
          caps(m.weapon),
          caps([m.reason, m.note].filter(Boolean).join(' · ')),
        ]),
      },
    ],
  });
}
