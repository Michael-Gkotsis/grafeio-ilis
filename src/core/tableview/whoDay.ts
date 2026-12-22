// The list behind a day number: the soldiers (or the seats, or the people of the daily report).
//
// Purpose: `dayList` = the lines and the count of one day column for some soldiers on one day.
// Does NOT: list period numbers (whoPer.ts).
// Owner layer: core/tableview (pure).
// Why: the list adds up to the cell because it reads the very set the cell counted.
// Covering test: test/tableview-who.test.ts.
import { dm, type ISODate } from '../lib/dates';
import { postTxt } from '../model/blocks';
import type { Person } from '../model/person';
import { coversDay, TYPES, type Status } from '../model/status';
import { rankTxt } from '../people/ranks';
import { postsOn } from '../duty/posts';
import { statusesAt } from '../duty/presence';
import { hkaiClassify, hkaiCounts, type HkWho } from '../duty/hkaiCount';
import { isAbsCol, isKolCol, hkColLabel } from '../people/hkRows';
import { isAway, statusLbl } from '../people/kinds';
import type { Ctx, DayCtx } from './ctx';
import { plannedOut } from './looks';
import { fmtNum } from './fmt';
import { soldierRow, type WhoRow } from './whoCommon';
import type { ColDef } from './colDef';

/** The lines, the heads after «name», and the number. */
export interface Listed {
  heads: string[];
  rows: WhoRow[];
  n: number;
  note?: string;
}

const until = (x: Status) => (x.open ? '' : ' ως ' + dm(x.to));
const texts = (c: Ctx, l: Status[]): string =>
  [...new Set(l.map((x) => statusLbl(x, c.s.settings.lists) + until(x)))].join(', ');

/** The seats of a soldier on a day, with the text of each. */
export function seatsOf(c: Ctx, d: ISODate, pid: number): string[] {
  const posts = postsOn(c.s.settings, d);
  const guard = c.s.guards?.[d] || {};
  return posts.filter((p) => guard[p.k] === pid).map(postTxt);
}

/** The absences (from the written records) that `test` picks, as the reason. */
const absenceReason = (day: DayCtx, pid: number, test: (a: Status) => boolean): string =>
  texts(day.c, (day.c.absences.get(pid) || []).filter(test));

function reason(day: DayCtx, id: string, p: Person): string {
  const c = day.c;
  const d = day.d;
  if (id === 'str.away' || id === 'str.kol') {
    const ss = statusesAt(day.vc.s, p.id, d, day.vc.at);
    const l = ss.filter((x) => (id === 'str.away' ? isAway(x, c.s.settings.lists) : TYPES[x.type].cat !== 'out'));
    const k = id === 'str.kol' ? l.filter((x) => x.type === 'KOL' || x.type === 'STEP') : l;
    if (id === 'str.away' && !k.length) return 'Υπηρεσία εκτός στρατοπέδου';
    return texts(c, k);
  }
  if (id === 'cat.abs' || id === 'st.APS')
    return texts(
      c,
      statusesAt(day.vc.s, p.id, d, day.vc.at).filter((x) =>
        id === 'st.APS' ? x.type === 'APS' : TYPES[x.type].cat === 'abs',
      ),
    );
  if (id === 'look.out') return absenceReason(day, p.id, (a) => a.from === d);
  if (id === 'look.back') return absenceReason(day, p.id, (a) => !a.open && a.to === d);
  if (id === 'look.away') return absenceReason(day, p.id, (a) => coversDay(a, d));
  if (id === 'look.disch') return plannedOut(p)?.why || (p.outWhy ?? 'Απόλυση');
  if (id === 'duty.men') return seatsOf(c, d, p.id).join(', ');
  return '';
}

const WITH_REASON = [
  'str.away',
  'str.kol',
  'cat.abs',
  'st.APS',
  'look.out',
  'look.back',
  'look.away',
  'look.disch',
  'duty.men',
];

function setList(day: DayCtx, col: ColDef, set: Set<number>, members: Person[] | null): Listed {
  const only = members ? new Set(members.map((p) => p.id)) : null;
  const people = [...set]
    .filter((id) => (!only || only.has(id)) && (!day.c.pass || day.c.pass.ok(id, day.d)))
    .flatMap((id) => {
      const p = day.c.byId.get(id);
      return p ? [p] : [];
    });
  const why = WITH_REASON.includes(col.id);
  return {
    heads: why ? ['Θάλαμος', 'Αιτία'] : ['Θάλαμος'],
    rows: people.map((p) => soldierRow(day.c, p, ...(why ? [reason(day, col.id, p)] : []))),
    n: people.length,
  };
}

const emptySeats = (day: DayCtx): Listed => {
  const guard = day.c.s.guards?.[day.d] || {};
  const rows = postsOn(day.c.s.settings, day.d)
    .filter((p) => guard[p.k] == null)
    .map((p) => ({ name: postTxt(p), cells: [] }));
  return { heads: [], rows, n: rows.length };
};

const HK_TEST: Record<string, (w: HkWho, lists: Parameters<typeof isKolCol>[1]) => boolean> = {
  'hk.total': () => true,
  'hk.kol': (w, l) => isKolCol(w.col, l),
  'hk.apo': (w, l) => isAbsCol(w.col, l),
  'hk.avail': (w, l) => !isAbsCol(w.col, l),
};
const HK_KEY: Record<string, 'total' | 'kol' | 'apo' | 'avail'> = {
  'hk.total': 'total',
  'hk.kol': 'kol',
  'hk.apo': 'apo',
  'hk.avail': 'avail',
};

/** The people of a number of the daily report, plus the note for numbers written by hand. */
function hkList(day: DayCtx, col: ColDef): Listed {
  const c = day.c;
  const lists = c.s.settings.lists;
  const rows = hkaiClassify(c.s, day.d)
    .who.filter((w) => HK_TEST[col.id](w, lists))
    .map((w): WhoRow => {
      const who = w.p ?? w.c!;
      return {
        ...(w.p ? { pid: w.p.id } : { cid: w.c!.id }),
        name: [rankTxt(who), who.last, who.first].filter(Boolean).join(' '),
        cells: [w.col ? hkColLabel(w.col, lists) : 'Παρών'],
      };
    });
  const n = hkaiCounts(c.s, day.d)[HK_KEY[col.id]];
  const hand = n - rows.length;
  return {
    heads: ['Στην ' + col.name.split(':')[0]],
    rows,
    n,
    ...(hand
      ? { note: (hand > 0 ? '+ ' : '− ') + fmtNum(Math.abs(hand)) + ' από κελιά που γράφτηκαν με το χέρι' }
      : {}),
  };
}

/** The list of a day number for `members` (null = everybody); null when the day has no value. */
export function dayList(c: Ctx, col: ColDef, d: ISODate, members: Person[] | null): Listed | null {
  const day = c.day(d);
  if (col.id.startsWith('hk.')) return hkList(day, col);
  if (col.id === 'duty.empty') return emptySeats(day);
  const v = col.day!(day);
  if ('set' in v) return setList(day, col, v.set, members);
  return v.num === null ? null : { heads: [], rows: [], n: v.num };
}
