// The records of «Θάλαμος»: one θάλαμος that is drawn or has people, and «Χωρίς θάλαμο».
//
// Purpose: `ROOM_THING` = columns and records.
// Does NOT: count: every number is that of `coverageOf` and `tonightCount`, as on the screen «Θάλαμοι».
// Owner layer: core/tableview/things (pure).
// Why: the table and the screen must say the same numbers.
// @decision Michael 1/1/2027: «and analytics and so on».
// Covering test: test/tableview-rooms.test.ts.
import { coverageOf, unroomed, type CoverRow } from '../../rooms/coverage';
import { tonightCount } from '../../rooms/tonight';
import { PAGE } from '../columnsMeta';
import { numCol, ratioCol, source, textCol, type Words } from './make';
import type { ThingCol, ThingCtx, ThingRec } from './types';

interface RoomRec extends ThingRec {
  /** null: the line «Χωρίς θάλαμο». */
  row: CoverRow | null;
  /** The numbers of beds and φοριαμοί; null where there is no κάτοψη. */
  drawn: CoverRow | null;
  noBed: number | null;
  noLocker: number | null;
  tonight: number | null;
}

const w = (id: string, name: string, means: string, how: string): Words => ({
  id: 'rm.' + id,
  name,
  section: 'Θάλαμος',
  means,
  how,
  page: PAGE.rooms,
});

function items({ s, ref }: ThingCtx): RoomRec[] {
  if (!s.roomPlans?.length) return [];
  const cover = coverageOf(s);
  const night = tonightCount(s, ref);
  const recs = cover.rows.map((row): RoomRec => {
    const drawn = row.plan ? row : null;
    return {
      key: row.plan ?? 'r' + row.room,
      label: row.name,
      row,
      drawn,
      noBed: drawn && row.noBed,
      noLocker: drawn && row.noLocker,
      tonight: row.plan ? (night[row.plan]?.in ?? 0) : null,
    };
  });
  const left = unroomed(cover.total.all, cover.rows);
  if (!left) return recs;
  const { noBed, noLocker } = left;
  return [
    ...recs,
    { key: 'none', label: 'Χωρίς θάλαμο', extra: true, row: null, drawn: null, noBed, noLocker, tonight: null },
  ];
}

const count = (id: string, name: string, means: string, how: string, get: (r: RoomRec) => number | null) =>
  numCol<RoomRec>('room', w(id, name, means, how), get);

const beds = (): ThingCol<RoomRec>[] => [
  count(
    'beds',
    'Κρεβάτια',
    'Όλες οι θέσεις ύπνου του θαλάμου',
    'Κάθε όροφος κρεβατιού της κάτοψης',
    (r) => r.drawn?.beds ?? null,
  ),
  count('taken', 'Πιασμένα', 'Κρεβάτια με άτομο', 'Από την κάτοψη', (r) => r.drawn?.taken ?? null),
  count(
    'free',
    'Ελεύθερα',
    'Κρεβάτια χωρίς άτομο',
    'Χωρίς τα χαλασμένα και τα κρατημένα',
    (r) => r.drawn?.free ?? null,
  ),
  count('off', 'Χαλασμένα', 'Χαλασμένα κρεβάτια', 'Από την κάτοψη', (r) => r.drawn?.off ?? null),
  count('hold', 'Κρατημένα', 'Κρατημένα κρεβάτια', 'Από την κάτοψη', (r) => r.drawn?.hold ?? null),
  ratioCol<RoomRec>(
    'room',
    w(
      'cover',
      'Κάλυψη',
      'Πόσα κρεβάτια έχουν άτομο',
      'Πιασμένα προς τα κρεβάτια χωρίς τα χαλασμένα. Στο «Σύνολο» από τα σύνολα',
    ),
    (r) => (r.drawn ? [r.drawn.taken * 100, r.drawn.beds - r.drawn.off] : null),
  ),
  count(
    'nobed',
    'Χωρίς κρεβάτι',
    'Άτομα που κοιμούνται στη μονάδα και δεν έχουν κρεβάτι',
    'Όπως στο «Θάλαμοι»',
    (r) => r.noBed,
  ),
];

const lockers = (): ThingCol<RoomRec>[] => [
  count(
    'lockers',
    'Φοριαμοί',
    'Θέσεις φοριαμών του θαλάμου',
    'Κάθε πόρτα χωρίς τις χαλασμένες',
    (r) => r.drawn?.lockers ?? null,
  ),
  count(
    'used',
    'Με άτομο',
    'Φοριαμοί με ένα άτομο ή περισσότερα',
    'Από την κάτοψη',
    (r) => r.drawn?.lockersTaken ?? null,
  ),
  count('shared', 'Κοινοί', 'Φοριαμοί με δύο άτομα ή περισσότερα', 'Από την κάτοψη', (r) => r.drawn?.shared ?? null),
  count('nolocker', 'Χωρίς φοριαμό', 'Άτομα της μονάδας χωρίς φοριαμό', 'Όπως στο «Θάλαμοι»', (r) => r.noLocker),
  count(
    'tonight',
    'Απόψε',
    'Πόσοι με κρεβάτι στον θάλαμο κοιμούνται απόψε στη μονάδα',
    'Τη μέρα του πίνακα: άδειες, νοσηλείες, έξοδοι και υπηρεσίες',
    (r) => r.tonight,
  ),
];

const cols = (): ThingCol<RoomRec>[] => [
  textCol(
    'room',
    w('kind', 'Ποιανού', 'Θάλαμος στρατιωτών ή στελεχών', 'Από την κάτοψη'),
    (r) => (r.row ? (r.row.kind === 's' ? 'Στρατιώτες' : 'Στελέχη') : null),
    true,
  ),
  ...beds(),
  ...lockers(),
];

/** «Θάλαμος». */
export const ROOM_THING = source<RoomRec>('room', cols, items);
