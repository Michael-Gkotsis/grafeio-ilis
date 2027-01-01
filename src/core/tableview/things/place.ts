// The records of «Θέση όπλου»: one place of a rack of the κατόψεις of the weapons room.
//
// Purpose: `PLACE` = columns and records (plan order, rack order, place order).
// Does NOT: match weapons to places (core/armory/places.ts) or count the two day numbers (catalogueWeapons.ts).
// Owner layer: core/tableview/things (pure).
// Why: a table and a form must say what the page «Οπλισμός › Κάτοψη» says, so it reads the same `armoryOf`. A place
//   that two weapons name keeps both: no weapon is dropped.
// Covering test: test/tableview-places.test.ts.
import { armoryOf, planWeapons, type PlanWeapon, type WeaponSlot } from '../../armory/places';
import { rackName } from '../../armory/words';
import { holderParts, registry } from '../../assets/assets';
import { nowReader } from '../../assets/weaponNow';
import { personMap } from '../../duty/indexes';
import type { Person } from '../../model/person';
import type { AppState } from '../../model/state';
import { hmOf } from '../../weapons/armed';
import { seatTxt } from '../../weapons/weaponKeys';
import { weaponInfo } from '../../weapons/weaponInfo';
import { PAGE } from '../columnsMeta';
import type { CellV } from '../types';
import { numCol, source, textCol, type Words } from './make';
import { factOf } from './people';
import type { ThingCol, ThingCtx, ThingRec } from './types';

/** One weapon of a place with who has it. */
interface Held {
  w: PlanWeapon;
  rank: string;
  name: string;
  /** Set when a soldier has it. */
  p?: Person;
}

interface PlaceRec extends ThingRec {
  rack: string;
  kind: string;
  room: string;
  no: number;
  /** The slot as the κάτοψη shows it; null on another day than today. */
  slot: WeaponSlot | null;
  held: Held[];
}

/** The texts of every weapon of the place, joined; null when there is none. */
const joined = (list: (string | undefined)[]): CellV => list.filter(Boolean).join(', ') || null;

const stateWord = (slot: WeaponSlot): string =>
  slot.w ? joined([slot.w, ...(slot.rest ?? [])].map((w) => (w.out ? 'Εκτός' : 'Στη θέση του')))!.toString() : 'Κενή';

function placeItems({ s, when, ref }: ThingCtx): PlaceRec[] {
  const day = when.today;
  const hm = hmOf(when.now);
  const rows = registry(s, { day, hm });
  const weapons = planWeapons(s, rows, nowReader(s, weaponInfo(s, day, hm)));
  const holders = new Map(rows.map((r) => [r.key, r.a.holder]));
  const pm = personMap(s.people);
  const held = (w: PlanWeapon): Held => {
    const h = holders.get(w.assetKey);
    return { w, ...holderParts(s, h), ...(h?.k === 'person' ? { p: pm.get(h.pid) } : {}) };
  };
  const rooms = new Map((s.weaponPlans ?? []).map((p) => [p.id, p.name]));
  return armoryOf(s.weaponPlans ?? [], weapons).racks.flatMap((r) =>
    r.sides.flat().map((slot): PlaceRec => {
      const list = slot.w ? [slot.w, ...(slot.rest ?? [])].map(held) : [];
      const first = slot.w?.holder;
      return {
        key: r.planId + '|' + r.item.id + '|' + slot.no,
        label: seatTxt(r.item.rack, slot.no),
        // the name of the row opens the card of who has the (first) weapon
        ...(first?.cid ? { cid: first.cid } : first?.pid != null ? { pid: first.pid } : {}),
        rack: r.item.rack ?? '',
        kind: rackName({ ...r.item, rack: '' }),
        room: rooms.get(r.planId) ?? '',
        no: slot.no,
        slot: ref === when.today ? slot : null,
        held: list,
      };
    }),
  );
}

const w = (id: string, name: string, means: string, how = 'Από την κάτοψη'): Words => ({
  id: 'place.' + id,
  name,
  section: 'Θέση όπλου',
  means,
  how,
  page: PAGE.weapons,
});
const now = (words: Words): Words => ({ ...words, now: true });
const text = (words: Words, get: (r: PlaceRec) => CellV, split?: true): ThingCol<PlaceRec> =>
  textCol('place', words, get, split);

function placeCols(s: AppState): ThingCol<PlaceRec>[] {
  const room = factOf(s, 'room');
  const REG = 'Από το μητρώο';
  return [
    text(w('rack', 'Οπλοβαστός', 'Το γράμμα του οπλοβαστού'), (r) => r.rack || null, true),
    text(w('kind', 'Είδος', 'Το είδος του επίπλου'), (r) => r.kind, true),
    text(w('room', 'Χώρος', 'Η κάτοψη της θέσης'), (r) => r.room || null, true),
    numCol('place', w('no', 'Αριθμός θέσης', 'Ο αριθμός της θέσης'), (r) => r.no, { add: false }),
    text(
      now(w('state', 'Κατάσταση θέσης', 'Αν το όπλο είναι στη θέση του', 'Όπως στην «Κάτοψη»')),
      (r) => r.slot && stateWord(r.slot),
      true,
    ),
    text(
      now(w('why', 'Γιατί είναι εκτός', 'Γιατί το όπλο δεν είναι στη θέση του', 'Όπως στην «Κάτοψη»')),
      (r) => r.slot && joined(r.held.filter((h) => h.w.out).map((h) => h.w.why)),
      true,
    ),
    text(w('weapon', 'Αριθμός όπλου', 'Το όπλο της θέσης', REG), (r) => joined(r.held.map((h) => h.w.weapon))),
    text(w('type', 'Τύπος όπλου', 'Ο τύπος του όπλου', REG), (r) => joined(r.held.map((h) => h.w.type)), true),
    text(w('holder', 'Χρεωμένο σε', 'Ποιος το έχει χρεωμένο', REG), (r) => joined(r.held.map((h) => h.name)), true),
    text(w('rank', 'Βαθμός κατόχου', 'Ο βαθμός του κατόχου', REG), (r) => joined(r.held.map((h) => h.rank)), true),
    text(
      w('proom', 'Θάλαμος κατόχου', 'Ο θάλαμος του στρατιώτη που το έχει', 'Από την καρτέλα του'),
      (r) => joined(r.held.map((h) => room(h.p)?.toString())),
      true,
    ),
  ];
}

/** «Θέση όπλου». */
export const PLACE = source<PlaceRec>('place', placeCols, placeItems);
