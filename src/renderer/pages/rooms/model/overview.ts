// The numbers and cards of the overview, its filters, «Χωρίς κρεβάτι» and «Βρες άτομο».
//
// Purpose: `overview` (one card per θάλαμος with its counts, and the totals), `FILTERS`, `noBedRows`, `findWho`.
// Does NOT: count by itself: every number comes from `coverageOf`.
// Owner layer: renderer/pages/rooms (pure). Why: the cards, the number line and the list say the same numbers.
// Covering test: test/rooms-people.test.ts.
import type { WhoRef } from '../../../../core/model/roomPlan';
import { roomLong } from '../../../../core/model/roomNames';
import type { AppState } from '../../../../core/model/state';
import { coverageOf, type CoverCount, noBedList } from '../../../../core/rooms/coverage';
import { cadrePlans } from '../../../../core/rooms/plans';
import { roomIndex } from '../../../../core/rooms/roomIndex';
import { noBedCadre } from './cadre';
import { BOTH, type Kinds } from './kinds';
import { bedGroups, findIn, personRow, type PersonRow } from './people';
import { roomRows, type RoomRow } from './view';

export interface Card extends RoomRow {
  count?: CoverCount;
  /** The soldiers of the θάλαμος today. */
  people: number;
}

/** The numbers that are also filters, in the order of the line. */
export type FilterKey = 'free' | 'noBed' | 'shared' | 'noLocker' | 'off';

const NONE = { beds: 0, taken: 0, free: 0, off: 0, hold: 0, noBed: 0 };

/** @param kinds - whose θάλαμοι and numbers */
export function overview(s: AppState, kinds: Kinds = BOTH): { cards: Card[]; total: CoverCount } {
  const cover = coverageOf(s);
  const byKey = new Map(cover.rows.map((r) => [r.kind === 's' ? String(r.room) : r.plan!, r] as const));
  const people = s.people.reduce(
    (m, p) => (p.active && p.room != null ? m.set(p.room, (m.get(p.room) ?? 0) + 1) : m),
    new Map<number, number>(),
  );
  const cards = roomRows(s)
    .filter((r) => kinds[r.kind])
    .map((r) => ({ ...r, count: byKey.get(r.key), people: people.get(r.room ?? 0) ?? 0 }));
  const { total } = cover;
  if (kinds.s && kinds.c) return { cards, total: total.all };
  if (kinds.s || kinds.c) return { cards, total: kinds.s ? total.s : total.c };
  return { cards, total: { ...total.all, ...NONE } };
}

/** The cards with that number above zero. */
export const filtered = (cards: Card[], key: FilterKey | undefined): Card[] =>
  key ? cards.filter((c) => (c.count?.[key] ?? 0) > 0) : cards;

/** The line under a card: «2 ελεύθερα» or «Γεμάτος», then «1 χωρίς κρεβάτι». */
export function footOf(c: CoverCount): { free: string; noBed: string } {
  return {
    free: c.free ? (c.free === 1 ? '1 ελεύθερο' : `${c.free} ελεύθερα`) : 'Γεμάτος',
    noBed: c.noBed ? `${c.noBed} χωρίς κρεβάτι` : '',
  };
}

/**
 * A person with no bed, with the θάλαμος where he belongs ('' for a στέλεχος) and where «Βρες κρεβάτι» goes (a value
 * of `rmId`; missing = no free bed anywhere).
 */
export interface NoBedRow extends PersonRow {
  room: string;
  go?: number | string;
}

/** The first θάλαμος with a free bed: soldiers' rooms by number, and of στελέχη in their order. */
function freeBeds(s: AppState): { rooms: Set<number>; first?: number; cadre?: string } {
  const free = roomIndex(s).slots.filter((at) => at.bed && !at.item.slots![at.i].st && !at.live.length);
  const rooms = new Set(free.flatMap((at) => (at.plan.kind === 's' ? [at.plan.room!] : [])));
  const own = new Set(free.map((at) => at.plan.id));
  return { rooms, first: [...rooms].sort((a, b) => a - b)[0], cadre: cadrePlans(s).find((p) => own.has(p.id))?.id };
}

/** Soldiers, then στελέχη who live in, with no bed. */
export function noBedRows(s: AppState, query: string, kinds: Kinds = BOTH): NoBedRow[] {
  const free = freeBeds(s);
  const rooms = new Map(s.people.map((p) => [`p:${p.id}`, p.room]));
  const asked = new Set(noBedList(s));
  const groups = [...(kinds.s ? bedGroups(s, '').slice(0, 1) : []), { title: '', rows: kinds.c ? noBedCadre(s) : [] }];
  return findIn(groups, query)
    .flatMap((g) => g.rows)
    .filter((r) => asked.has(r.who))
    .map((r) => {
      if (r.who.startsWith('c:')) return { ...r, room: '', go: free.cadre };
      const room = rooms.get(r.who);
      return {
        ...r,
        room: room == null ? '' : roomLong(s.settings, room),
        go: room != null && free.rooms.has(room) ? room : free.first,
      };
    });
}

/** A person that matches the search, and the θάλαμος of his bed (`key` of a card). */
export interface Found {
  who: WhoRef;
  key: string;
  /** Soldiers' rooms only. */
  room?: number;
}

/** Where each person that matches `query` sleeps (a soldier with no bed: in his own θάλαμος). */
export function findWho(s: AppState, query: string, kinds: Kinds = BOTH): Found[] {
  if (!query.trim()) return [];
  const { bedOf } = roomIndex(s);
  const rooms = new Map(s.people.map((p) => [`p:${p.id}`, p.room]));
  const cadre = kinds.c ? s.cadreList.filter((c) => c.active) : [];
  const own = { title: '', rows: cadre.map((c) => personRow(c, `c:${c.id}`, '')) };
  return findIn([...(kinds.s ? bedGroups(s, '') : []), own], query)
    .flatMap((g) => g.rows)
    .flatMap((r): Found[] => {
      const at = bedOf.get(r.who);
      if (at?.plan.kind === 'c') return [{ who: r.who, key: at.plan.id }];
      const room = at ? at.plan.room : rooms.get(r.who);
      return room == null ? [] : [{ who: r.who, key: String(room), room }];
    });
}
