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
import { roomIndex } from '../../../../core/rooms/roomIndex';
import { bedGroups, findIn, type PersonRow } from './people';
import { roomRows, type RoomRow } from './view';

export interface Card extends RoomRow {
  count?: CoverCount;
  /** The soldiers of the θάλαμος today. */
  people: number;
}

/** The numbers that are also filters, in the order of the line. */
export type FilterKey = 'free' | 'noBed' | 'shared' | 'noLocker' | 'off';

export function overview(s: AppState): { cards: Card[]; total: CoverCount } {
  const cover = coverageOf(s);
  const byRoom = new Map(cover.rows.flatMap((r) => (r.kind === 's' ? [[r.room!, r] as const] : [])));
  const people = s.people.reduce(
    (m, p) => (p.active && p.room != null ? m.set(p.room, (m.get(p.room) ?? 0) + 1) : m),
    new Map<number, number>(),
  );
  const cards = roomRows(s).map((r) => ({ ...r, count: byRoom.get(r.room), people: people.get(r.room) ?? 0 }));
  return { cards, total: cover.total.s };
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

/** A soldier with no bed, with his θάλαμος and where «Βρες κρεβάτι» goes (no room: no free bed anywhere). */
export interface NoBedRow extends PersonRow {
  room: string;
  go?: number;
}

export function noBedRows(s: AppState, query: string): NoBedRow[] {
  const { slots } = roomIndex(s);
  const free = new Set(
    slots.flatMap((at) =>
      at.bed && at.plan.kind === 's' && !at.item.slots![at.i].st && !at.live.length ? [at.plan.room!] : [],
    ),
  );
  const firstFree = [...free].sort((a, b) => a - b)[0];
  const rooms = new Map(s.people.map((p) => [`p:${p.id}`, p.room]));
  const asked = new Set(noBedList(s));
  const found = findIn(bedGroups(s, '').slice(0, 1), query)[0]?.rows ?? [];
  const rows = found.filter((r) => asked.has(r.who));
  return rows.map((r) => {
    const room = rooms.get(r.who);
    return {
      ...r,
      room: room == null ? '' : roomLong(s.settings, room),
      go: room != null && free.has(room) ? room : firstFree,
    };
  });
}

/** Where each soldier that matches `query` sleeps (his own θάλαμος when he has no bed). */
export function findWho(s: AppState, query: string): { who: WhoRef; room: number }[] {
  if (!query.trim()) return [];
  const { bedOf } = roomIndex(s);
  const rooms = new Map(s.people.map((p) => [`p:${p.id}`, p.room]));
  return findIn(bedGroups(s, ''), query)
    .flatMap((g) => g.rows)
    .flatMap((r) => {
      const at = bedOf.get(r.who);
      const room = at ? (at.plan.kind === 's' ? at.plan.room : undefined) : rooms.get(r.who);
      return room == null ? [] : [{ who: r.who, room }];
    });
}
