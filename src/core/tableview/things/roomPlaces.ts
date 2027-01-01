// The records of «Κρεβάτι» (a level of a bed) and «Φοριαμός» (a door), in the order of the θάλαμοι and the numbers.
//
// Purpose: `BED_THING` and `LOCKER_THING` = columns and records.
// Does NOT: decide who counts on a place (`roomIndex`) or who sleeps tonight (`tonightOf`).
// Owner layer: core/tableview/things (pure).
// Why: a list of places of one θάλαμος is a paper a unit keeps by hand today.
// @decision Michael 1/1/2027: «be able to use those data also in entipa etc etc».
// Covering test: test/tableview-rooms.test.ts.
import type { RoomItem, WhoRef } from '../../model/roomPlan';
import type { AppState } from '../../model/state';
import { fieldsFor } from '../../people/ownFields';
import { ROOM_PIECES, slotCode } from '../../rooms/pieces';
import { whoName } from '../../rooms/places';
import { placeWords, roomShort } from '../../rooms/placeText';
import { cadrePlans, soldierPlans } from '../../rooms/plans';
import { roomIndex, type SlotAt } from '../../rooms/roomIndex';
import { tonightOf } from '../../rooms/tonight';
import { PAGE } from '../columnsMeta';
import { numCol, setCol, source, textCol, type Words } from './make';
import { ownThingCols } from './ownCols';
import type { ThingCol, ThingCtx, ThingRec } from './types';

const LEVELS: Record<number, string[]> = { 1: ['Μονό'], 2: ['Άνω', 'Κάτω'], 3: ['Άνω', 'Μεσαίο', 'Κάτω'] };
const natural = new Intl.Collator('el', { numeric: true });

const noOf = (at: SlotAt): string => (at.bed ? at.item.no : at.item.slots![at.i].no) ?? '';

/** The places of one sort: θάλαμοι of soldiers by number, then of στελέχη; inside by number and level. */
function placesInOrder(s: AppState, bed: boolean): SlotAt[] {
  const rank = new Map([...soldierPlans(s), ...cadrePlans(s)].map((p, i) => [p.id, i]));
  return roomIndex(s)
    .slots.filter((at) => at.bed === bed)
    .sort(
      (a, b) =>
        rank.get(a.plan.id)! - rank.get(b.plan.id)! || natural.compare(noOf(a), noOf(b)) || (bed ? a.i - b.i : 0),
    );
}

interface PlaceRec extends ThingRec {
  at: SlotAt;
  room: string;
  /** The state as a word. */
  state: string;
}

const personOf = (who: WhoRef | undefined) =>
  !who ? {} : who.startsWith('p:') ? { pid: +who.slice(2) } : { cid: who.slice(2) };

function recOf(s: AppState, at: SlotAt, state: string): PlaceRec {
  const room = roomShort(s, at.plan);
  return {
    key: `${at.plan.id}:${at.item.id}:${at.i}`,
    label: `${slotCode(at.item, at.i)} · ${room}`,
    at,
    room,
    state,
  };
}

const stOf = (at: SlotAt) => at.item.slots![at.i].st;

interface BedRec extends PlaceRec {
  who: string | null;
  lockers: string | null;
  in: boolean | null;
}

const bedState = (at: SlotAt): string =>
  stOf(at) === 'off' ? 'Χαλασμένο' : stOf(at) === 'hold' ? 'Κρατημένο' : at.live.length ? 'Πιασμένο' : 'Ελεύθερο';

function beds({ s, ref }: ThingCtx): BedRec[] {
  if (!s.roomPlans?.length) return [];
  const night = tonightOf(s, ref);
  return placesInOrder(s, true).map((at): BedRec => {
    const who = at.live[0];
    return {
      ...recOf(s, at, bedState(at)),
      ...personOf(who),
      who: who ? whoName(s, who) : null,
      lockers: (who && placeWords(s, who).lockers) || null,
      in: who ? night(who).in : null,
    };
  });
}

const kindName = (item: RoomItem): string => ROOM_PIECES.find((p) => p.k === item.k)?.name ?? item.k;
const levelName = (at: SlotAt): string => LEVELS[at.item.slots!.length]?.[at.i] ?? '';

const words =
  (prefix: string, section: string) =>
  (id: string, name: string, means: string, how: string): Words => ({
    id: `${prefix}.${id}`,
    name,
    section,
    means,
    how,
    page: PAGE.rooms,
  });

const bw = words('bed', 'Κρεβάτι');
/** The own fields of the person of the bed; a field for soldiers only says nothing of a cadre member. */
const bedOwn = (s: AppState): ThingCol<BedRec>[] =>
  ownThingCols<BedRec>(
    'bed',
    [...new Set([...fieldsFor(s, 'p'), ...fieldsFor(s, 'c')])],
    (r, f) => (r.pid ? (f.who !== 'c' ? 'p:' + r.pid : null) : r.cid && f.who !== 'p' ? 'c:' + r.cid : null),
    false,
    'Από την καρτέλα του ατόμου του κρεβατιού',
  );

const bedCols = (s: AppState): ThingCol<BedRec>[] => [
  textCol('bed', bw('room', 'Θάλαμος', 'Ο θάλαμος του κρεβατιού', 'Από την κάτοψη'), (r) => r.room, true),
  textCol('bed', bw('no', 'Αριθμός', 'Ο αριθμός του κρεβατιού και ο όροφος', 'Από την κάτοψη'), (r) =>
    slotCode(r.at.item, r.at.i),
  ),
  textCol('bed', bw('kind', 'Είδος', 'Μονό κρεβάτι ή κουκέτα', 'Από την κάτοψη'), (r) => kindName(r.at.item), true),
  textCol('bed', bw('level', 'Θέση', 'Άνω, μεσαίο, κάτω ή μονό', 'Από την κάτοψη'), (r) => levelName(r.at), true),
  textCol(
    'bed',
    bw('state', 'Κατάσταση', 'Πιασμένο, ελεύθερο, χαλασμένο ή κρατημένο', 'Από την κάτοψη'),
    (r) => r.state,
    true,
  ),
  textCol('bed', bw('who', 'Ποιος', 'Το άτομο του κρεβατιού', 'Από την κάτοψη'), (r) => r.who),
  textCol('bed', bw('hold', 'Για ποιον', 'Για ποιον είναι κρατημένο', 'Ό,τι γράφτηκε στο κρατημένο κρεβάτι'), (r) =>
    stOf(r.at) === 'hold' ? r.at.item.slots![r.at.i].txt || null : null,
  ),
  textCol(
    'bed',
    bw('locker', 'Φοριαμός', 'Οι φοριαμοί του ατόμου', 'Με τον θάλαμο όταν είναι σε άλλον'),
    (r) => r.lockers,
  ),
  setCol(
    'bed',
    bw('tonight', 'Απόψε', 'Αν το άτομο κοιμάται απόψε στη μονάδα', 'Τη μέρα του πίνακα, όπως στο «Θάλαμοι»'),
    (r) => r.in,
  ),
  ...bedOwn(s),
];

/** «Κρεβάτι». */
export const BED_THING = source<BedRec>('bed', bedCols, beds);

interface LockerRec extends PlaceRec {
  names: string | null;
}

const lockerState = (at: SlotAt): string =>
  stOf(at) === 'off' ? 'Χαλασμένος' : stOf(at) === 'hold' ? 'Κρατημένος' : at.live.length ? 'Με άτομο' : 'Ελεύθερος';

function lockers({ s }: ThingCtx): LockerRec[] {
  if (!s.roomPlans?.length) return [];
  return placesInOrder(s, false).map(
    (at): LockerRec => ({
      ...recOf(s, at, lockerState(at)),
      // a door of one man opens his card
      ...(at.live.length === 1 ? personOf(at.live[0]) : {}),
      names: at.live.map((who) => whoName(s, who)).join(', ') || null,
    }),
  );
}

const lw = words('lk', 'Φοριαμός');
const lockerCols = (): ThingCol<LockerRec>[] => [
  textCol('locker', lw('room', 'Θάλαμος', 'Ο θάλαμος του φοριαμού', 'Από την κάτοψη'), (r) => r.room, true),
  textCol('locker', lw('no', 'Αριθμός', 'Ο αριθμός του φοριαμού', 'Από την κάτοψη'), (r) =>
    slotCode(r.at.item, r.at.i),
  ),
  numCol(
    'locker',
    lw('places', 'Θέσεις', 'Πόσες πόρτες έχει το έπιπλο του φοριαμού', 'Από την κάτοψη'),
    (r) => r.at.item.slots!.length,
    { add: false },
  ),
  textCol(
    'locker',
    lw('state', 'Κατάσταση', 'Με άτομο, ελεύθερος, χαλασμένος ή κρατημένος', 'Από την κάτοψη'),
    (r) => r.state,
    true,
  ),
  numCol('locker', lw('count', 'Πόσοι', 'Πόσα άτομα έχουν τον φοριαμό', 'Από την κάτοψη'), (r) => r.at.live.length),
  textCol('locker', lw('who', 'Ποιοι', 'Τα άτομα του φοριαμού', 'Από την κάτοψη'), (r) => r.names),
  setCol('locker', lw('cadre', 'Με στέλεχος', 'Αν τον έχει και στέλεχος', 'Από την κάτοψη'), (r) =>
    r.at.live.some((who) => who.startsWith('c:')),
  ),
];

/** «Φοριαμός». */
export const LOCKER_THING = source<LockerRec>('locker', lockerCols, lockers);
