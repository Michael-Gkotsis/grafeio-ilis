// The ends of the records: soldiers' statuses and the absences of the cadre, as plain candidates.
//
// Purpose: `statusEnds` (leaves, medical records, penalties, secondments and school), `cadreEnds` (absences and a planned
//   leave of the strength of a cadre member) and `lateSecondments` (an APS that ended with no return written).
// Does NOT: apply the days of warning, group rows or sort (ends.ts).
// Owner layer: core/ends (no fs, no Electron, no React).
// Why: PE.1 (Michael 15/12): «Σήμερα» already finds the ends of medical records and penalties (`scanRecords`); this keeps the
//   same reading of a record (`live`, not open, not pending, a known active person) and adds the other kinds.
// Covering test: test/pe1-ends.test.ts.
import type { UserLists } from '../model/lists';
import { isReprimand, liveCadreAbs } from '../people/reprimand';
import { addDays, type ISODate } from '../lib/dates';
import { CADRE_ABS, type Cadre } from '../model/cadreRecord';
import type { EndKind } from '../model/endDays';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { TYPES, type Status } from '../model/status';
import { live, statusLbl } from '../people/kinds';
import { measureItems } from '../cadre/measureList';
import { MEASURE_WARN } from '../cadre/measureRead';
import { allMeasures, isReadyId, PRIVATE_MEASURE } from '../cadre/readyMeasures';
import { rankTxt } from '../people/ranks';
import type { EndRef, EndWho } from './types';

/** An end before the days of warning are applied. */
export interface EndCand {
  day: ISODate;
  kind: EndKind;
  item: string;
  what: string;
  who: EndWho;
  ref: EndRef;
  late?: boolean;
  /** `what` is the whole «Τι» text (see `EndRow.plain`). */
  plain?: true;
  /** The own days of warning of the thing that ends (an own measure); the user's number for the item still wins. */
  warn?: number;
}

/** «ΣΤΡ ΖΗΤΑ Ζ.»: rank and short name of a soldier. */
export const soldierWho = (p: Person): EndWho => ({
  id: p.id,
  cadre: false,
  name: [rankTxt(p), p.last + (p.first ? ' ' + p.first.charAt(0) + '.' : '')].filter(Boolean).join(' '),
  room: p.room,
});
/** «ΕΠΛΧΙΑΣ ΣΑΜΠΙ Σ.»: rank and short name of a cadre member. */
export const cadreWho = (c: Cadre): EndWho => ({
  id: c.id,
  cadre: true,
  name: [rankTxt(c), c.last + (c.first ? ' ' + c.first.charAt(0) + '.' : '')].filter(Boolean).join(' '),
  room: null,
});

/** The cadre codes that are a post of the day, not a state with an end. */
const CADRE_POSTS = new Set(['yp', 'os', 'mag', 'sid', 'prat', 'fyl']);

const kindOf = (s: Status, lists?: UserLists): EndKind | null => {
  if (isReprimand(s, lists)) return null; // only a record: nothing ends
  const cat = TYPES[s.type].cat;
  if (cat === 'abs') return 'leave';
  if (s.type === 'PUN') return 'pun';
  if (s.type === 'APS') return 'move';
  if (cat === 'med' || s.type === 'NOS' || s.type === 'STEP') return 'med';
  return null; // outs, prevented, άγνοια / λιποταξία / αδικαιολόγητη απουσία: no end to warn about
};

/** The item of a status: the name the days of warning are looked up by and the words of the row. */
function itemOf(s: Status, kind: EndKind, state: AppState): { item: string; what: string } {
  const lists = state.settings.lists;
  if (kind === 'leave') {
    const item = s.type === 'LEAVE' ? s.kind?.trim() || TYPES.LEAVE.long : TYPES[s.type].long;
    return { item, what: item };
  }
  if (kind === 'move') {
    const item = s.kind?.trim() || TYPES.APS.label;
    const where = s.note?.trim();
    return { item, what: where ? item + ' ' + where : item };
  }
  const item = statusLbl(s, lists);
  return { item, what: item };
}

/** Another absence of the same man that goes on after `s` ended: then nothing ends for him. */
const goesOn = (all: Status[], s: Status): boolean => {
  const next = addDays(s.to, 1);
  return all.some(
    (x) =>
      x.id !== s.id &&
      x.pid === s.pid &&
      TYPES[x.type].away &&
      TYPES[x.type].cat !== 'out' &&
      x.from <= next &&
      (x.open || x.to >= next),
  );
};

/**
 * Soldiers' statuses that end on or after `today` and up to `last`.
 * @param state - the app state
 * @param pm - people by id (a status of an unknown or out-of-strength person is not listed)
 * @param today - ISODate, local app time
 * @param last - the last day to look at
 */
export function statusEnds(state: AppState, pm: ReadonlyMap<number, Person>, today: ISODate, last: ISODate): EndCand[] {
  const all = live(state);
  return all.flatMap((s) => {
    const kind = kindOf(s, state.settings.lists);
    const p = pm.get(s.pid);
    if (!kind || !p?.active || s.open || s.pending || s.to < today || s.to > last) return [];
    if (TYPES[s.type].away && goesOn(all, s)) return [];
    return [{ day: s.to, kind, ...itemOf(s, kind, state), who: soldierWho(p), ref: { t: 'status', id: s.id } }];
  });
}

/**
 * Secondments and moves that ended in the last `back` days and have no return written: the man is back by the calendar,
 * but nobody said so (the move that made the status has no «in» move).
 */
export function lateSecondments(
  state: AppState,
  pm: ReadonlyMap<number, Person>,
  today: ISODate,
  back: number,
): EndCand[] {
  const all = live(state);
  const since = addDays(today, -back);
  return all.flatMap((s) => {
    const p = pm.get(s.pid);
    if (s.type !== 'APS' || !p?.active || s.open || s.pending || s.to >= today || s.to < since) return [];
    const mv = (p.moves || []).find((m) => m.st === s.id);
    if (mv && (p.moves || []).some((m) => m.dir === 'in' && m.of === mv.id)) return [];
    if (
      all.some(
        (x) => x.id !== s.id && x.pid === s.pid && TYPES[x.type].away && x.from <= today && (x.open || x.to >= today),
      )
    )
      return [];
    const { item, what } = itemOf(s, 'move', state);
    return [
      {
        day: s.to,
        kind: 'move',
        item,
        what: what + ' · δεν γράφτηκε επιστροφή',
        who: soldierWho(p),
        ref: { t: 'status', id: s.id },
        late: true,
      },
    ];
  });
}

/** The absences of the active cadre that end up to `last`, and a planned leave of the strength of a member. */
export function cadreEnds(state: AppState, today: ISODate, last: ISODate): EndCand[] {
  const byId = new Map((state.cadreList || []).map((c) => [c.id, c]));
  const abs = liveCadreAbs(state.cadreAbs || [], state.settings.lists);
  const own = abs.flatMap((a): EndCand[] => {
    const c = byId.get(a.cid);
    if (!c?.active || CADRE_POSTS.has(a.kind) || a.to < today || a.to > last) return [];
    const next = addDays(a.to, 1);
    if (abs.some((x) => x.id !== a.id && x.cid === a.cid && !CADRE_POSTS.has(x.kind) && x.from <= next && x.to >= next))
      return [];
    const item = CADRE_ABS.find((k) => k[0] === a.kind)?.[1] ?? a.kind;
    return [{ day: a.to, kind: 'cadre', item, what: item, who: cadreWho(c), ref: { t: 'cadreAbs', id: a.id } }];
  });
  const leaving = (state.cadreList || []).flatMap((c): EndCand[] =>
    c.active && c.outOn && c.outOn >= today && c.outOn <= last
      ? [
          {
            day: c.outOn,
            kind: 'move',
            item: 'Εκτός δύναμης',
            what: 'Εκτός δύναμης' + (c.outWhy ? ' · ' + c.outWhy : ''),
            who: cadreWho(c),
            ref: { t: 'cadreOut', cid: c.id },
          },
        ]
      : [],
  );
  return [...own, ...leaving];
}

/**
 * The ends of the benefit measures (PA.4): the last day of an own measure of an active member, and the `until` of the three
 * built-in measures that have one (`none`, `only`, `no24`). The days of warning of an own measure are its own (`warn`, 14 when
 * it has none); a built-in one uses the number of the kind. A day inside [today, `last`] is a row; an ended one is not.
 */
export function measureEnds(state: AppState, today: ISODate, last: ISODate): EndCand[] {
  const byId = new Map((state.cadreList || []).map((c) => [c.id, c]));
  const own = new Map(allMeasures(state.settings.measures).map((m) => [m.id, m]));
  return measureItems(state, today).flatMap((it) =>
    it.members.flatMap((m): EndCand[] => {
      const c = byId.get(m.cid);
      if (!c || !m.to || m.state === 'ended' || m.to < today || m.to > last) return [];
      const warn = own.has(it.id) ? (own.get(it.id)?.warn ?? MEASURE_WARN) : undefined;
      // a ready measure (health data) is not named here
      const name = isReadyId(it.id) ? PRIVATE_MEASURE : it.name;
      return [
        {
          day: m.to,
          kind: 'measure',
          item: name,
          what: name,
          who: cadreWho(c),
          ref: { t: 'measure', cid: m.cid, mid: it.id },
          ...(warn !== undefined ? { warn } : {}),
        },
      ];
    }),
  );
}

