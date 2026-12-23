// The list behind a day number: the soldiers (or the seats, or the people of the daily report).
//
// Purpose: `dayList` = the lines and the count of one day column for some soldiers on one day.
// Does NOT: list period numbers (whoPer.ts).
// Owner layer: core/tableview (pure).
// Why: the list adds up to the cell because it reads the very set the cell counted.
// Covering test: test/tableview-who.test.ts.
import type { ISODate } from '../lib/dates';
import { postTxt } from '../model/blocks';
import type { Person } from '../model/person';
import { coversDay, TYPES, type Status } from '../model/status';
import { rankTxt } from '../people/ranks';
import { postsOn } from '../duty/posts';
import { statusesAt } from '../duty/presence';
import { hkaiClassify, type HkWho } from '../duty/hkaiCount';
import { reportOf } from '../model/unit';
import { isAbsCol, isKolCol, hkColLabel } from '../people/hkRows';
import { isAway } from '../people/kinds';
import type { Ctx, DayCtx } from './ctx';
import { plannedOut } from './looks';
import { fmtNum } from './fmt';
import { cadreLines, namelessIn, valueOn } from './countPeople';
import { seatsOf, soldierRow, texts, type Listed, type WhoRow } from './whoCommon';
export type { Listed } from './whoCommon';
import type { ColDef } from './colDef';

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
  const word = col.reason ?? (WITH_REASON.includes(col.id) ? (d: DayCtx, p: Person) => reason(d, col.id, p) : null);
  const rows = people.map((p) => soldierRow(day.c, p, ...(word ? [word(day, p)] : [])));
  // the cadre the table counts have negative ids (countPeople.ts)
  const cadre = day.c.counted ? [...set].filter((id) => id < 0 && (!only || only.has(id))) : [];
  const lines = cadre.length ? cadreLines(day.c, col.id, day.d, cadre, !!word) : [];
  const nameless = namelessIn(cadre);
  return {
    heads: word ? ['Θάλαμος', 'Αιτία'] : ['Θάλαμος'],
    rows: [...rows, ...lines],
    n: rows.length + lines.length + nameless,
    ...(nameless ? { note: '+ ' + nameless + ' στελέχη χωρίς όνομα (αριθμοί των Ρυθμίσεων)' } : {}),
  };
}

const emptySeats = (day: DayCtx): Listed => {
  const guard = day.c.s.guards?.[day.d] || {};
  const rows = postsOn(day.c.s.settings, day.d)
    .filter((p) => guard[p.k] == null)
    .map((p) => ({ name: postTxt(p), cells: [] }));
  return { first: 'Θέση', heads: [], rows, n: rows.length };
};

/** Which people of the report a column counts (null: not a report column). */
function hkTest(id: string, lists: Parameters<typeof isKolCol>[1]): ((w: HkWho) => boolean) | null {
  if (id === 'hk.total') return () => true;
  if (id === 'hk.soldiers') return (w) => !!w.p;
  if (id === 'hk.cadre') return (w) => !!w.c;
  if (id === 'hk.kol') return (w) => isKolCol(w.col, lists);
  if (id === 'hk.apo') return (w) => isAbsCol(w.col, lists);
  if (id === 'hk.avail') return (w) => !isAbsCol(w.col, lists);
  if (id.startsWith('hk.k:') || id.startsWith('hk.a:')) return (w) => w.col === id.slice(5);
  if (id.startsWith('hk.row:')) return (w) => w.row === id.slice(7);
  if (id.startsWith('hk.rowa:')) return (w) => w.row === id.slice(8) && isAbsCol(w.col, lists);
  return null;
}

/** The people of a number of the daily report, plus the note for numbers written by hand. */
function hkList(day: DayCtx, col: ColDef, test: (w: HkWho) => boolean): Listed {
  const c = day.c;
  const lists = c.s.settings.lists;
  const rows = hkaiClassify(c.s, day.d)
    .who.filter(test)
    .map((w): WhoRow => {
      const who = w.p ?? w.c!;
      return {
        ...(w.p ? { pid: w.p.id } : { cid: w.c!.id }),
        name: [rankTxt(who), who.last, who.first].filter(Boolean).join(' '),
        cells: [w.col ? hkColLabel(w.col, lists) : 'Παρών'],
      };
    });
  const n = day.num(col.id) ?? rows.length;
  const hand = n - rows.length;
  return {
    heads: ['Στην ' + reportOf(c.s.settings)],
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
  const hk = hkTest(col.id, c.s.settings.lists);
  if (hk) return hkList(day, col, hk);
  if (col.id === 'duty.empty') return emptySeats(day);
  const v = valueOn(c, col, d);
  if ('set' in v) return setList(day, col, v.set, col.noCut ? null : members);
  return v.num === null ? null : { heads: [], rows: [], n: v.num };
}
