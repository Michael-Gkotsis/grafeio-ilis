// Day columns of «Οπλισμός» and «Οχήματα».
//
// Purpose: `weaponColumns(lists)` (also the families of weapon types and exit reasons) and `vehicleColumns()`.
// Does NOT: decide who has a weapon out: it uses `weaponInfo`, as the page «Οπλισμός» does (soldiers only).
// Owner layer: core/tableview (pure). Texts: the approved list of the page (Michael).
// Covering tests: test/tableview-catalogue-equality.test.ts, test/tableview-catalogue-who.test.ts.
import { armoryNow } from '../armory/paper';
import type { Armory } from '../armory/places';
import { norm } from '../lib/text';
import type { Person } from '../model/person';
import { vehicleRows } from '../assets/vehicles';
import { hmOf } from '../weapons/armed';
import {
  AUTO_KEY,
  REPAIR_KEY,
  isAbsent,
  outReasonOf,
  weaponInfo,
  weaponMatch,
  weaponOutOf,
  type WeaponInfo,
} from '../weapons/weaponInfo';
import { noSeat, weaponKey } from '../weapons/weaponKeys';
import { listOf, itemKey, type UserLists } from '../people/ranks';
import { dayNum, nowNum, nowSet, type Spec } from './colHelpers';
import { PAGE } from './columnsMeta';
import type { ColDef } from './colDef';
import type { DayCtx } from './ctx';

/** Who has a weapon out now (today's hour), once for each question. */
const info = (c: DayCtx): WeaponInfo =>
  c.c.once('weapons', () => weaponInfo(c.c.s, c.c.when.today, hmOf(c.c.when.now)));

const people = (c: DayCtx, test: (p: Person) => boolean): Set<number> =>
  new Set(c.c.s.people.filter(test).map((p) => p.id));

const has = (p: Person): boolean => p.active && !!weaponKey(p.weapon);
const out = (c: DayCtx, p: Person): boolean => p.active && weaponOutOf(info(c), p);
const reasonWord = (c: DayCtx, pid: number): string => {
  const r = outReasonOf(info(c), pid);
  return r === AUTO_KEY ? 'Ένοπλη υπηρεσία' : r === REPAIR_KEY ? 'Επισκευή ή ακινησία' : r;
};

const spec = (id: string, name: string, means: string, how: string, not?: string): Spec => ({
  id,
  name,
  section: 'Οπλισμός',
  means,
  how,
  ...(not ? { not } : {}),
  page: PAGE.weapons,
});

const test = (x: Spec, f: (c: DayCtx, p: Person) => boolean, more: Partial<ColDef> = {}): ColDef => ({
  ...nowSet(x, (c) => people(c, (p) => f(c, p))),
  ...more,
});

const why: Partial<ColDef> = { reason: (c, p) => reasonWord(c, p.id) };

const inOut = (): ColDef[] => [
  test(
    spec(
      'wp.with',
      'Με όπλο',
      'Οι στρατιώτες που έχουν αριθμό όπλου',
      'Ο αριθμός όπλου της καρτέλας τους',
      'Τα όπλα χωρίς στρατιώτη',
    ),
    (_c, p) => has(p),
  ),
  test(
    spec('wp.in', 'Όπλα εντός', 'Τα όπλα που είναι στον οπλοβαστό', 'Με όπλο μείον όπλα εκτός'),
    (c, p) => has(p) && !out(c, p),
  ),
  test(
    spec(
      'wp.out',
      'Όπλα εκτός',
      'Τα όπλα που δεν είναι στον οπλοβαστό τώρα',
      'Έξοδοι όπλων, ένοπλες υπηρεσίες, υπηρεσίες εκτός στρατοπέδου και επισκευή. Κάθε όπλο μετρά μία φορά',
      'Όπλο στελέχους',
    ),
    out,
    why,
  ),
  test(
    spec(
      'wp.man',
      'Εκτός με έξοδο όπλου',
      'Τα όπλα που βγήκαν με γραμμένη έξοδο',
      'Οι έξοδοι όπλων που δεν έχουν είσοδο ακόμα',
    ),
    (c, p) => p.active && info(c).moves.has(p.id),
    why,
  ),
  test(
    spec(
      'wp.duty',
      'Εκτός σε ένοπλη υπηρεσία',
      'Τα όπλα που είναι τώρα σε ένοπλη υπηρεσία',
      'Οι ώρες της υπηρεσίας, χωρίς όσα έχουν και γραμμένη έξοδο',
    ),
    (c, p) => out(c, p) && outReasonOf(info(c), p.id) === AUTO_KEY,
  ),
  test(
    spec(
      'wp.away',
      'Όπλα εκτός στρατοπέδου',
      'Τα όπλα που είναι σε υπηρεσία εκτός στρατοπέδου',
      'Μέρος του «Όπλα εκτός»',
    ),
    (c, p) => has(p) && isAbsent(info(c), p.id),
  ),
  test(
    spec(
      'wp.repair',
      'Όπλα σε επισκευή ή ακινησία',
      'Τα όπλα που το Μητρώο γράφει «Προς επισκευή» ή «Ακινησία»',
      'Μέρος του «Όπλα εκτός»',
    ),
    (c, p) => out(c, p) && outReasonOf(info(c), p.id) === REPAIR_KEY,
  ),
];

const checks = (): ColDef[] => [
  test(
    spec(
      'wp.without',
      'Ένοπλοι χωρίς όπλο',
      'Όσοι μπορούν να έχουν όπλο και δεν έχουν αριθμό',
      'Η Σ.Ι. τους δεν είναι άοπλη και ο αριθμός όπλου είναι κενός',
    ),
    (c, p) => weaponMatch('without', p, info(c)),
  ),
  test(
    spec(
      'wp.unarmed',
      'Άοπλοι με όπλο',
      'Όσοι έχουν άοπλη Σ.Ι. αλλά έχουν αριθμό όπλου',
      'Η Σ.Ι. και ο αριθμός όπλου της καρτέλας τους',
    ),
    (c, p) => weaponMatch('unarmed', p, info(c)),
  ),
  test(
    spec(
      'wp.dup',
      'Ίδιος αριθμός ή θέση',
      'Όσοι έχουν ίδιο αριθμό όπλου ή ίδια θέση με άλλον',
      'Σύγκριση των αριθμών και των θέσεων του οπλοβαστού',
    ),
    (c, p) => weaponMatch('dup', p, info(c)),
  ),
  test(
    spec(
      'wp.noseat',
      'Χωρίς θέση στον οπλοβαστό',
      'Όσοι έχουν όπλο αλλά όχι θέση στον οπλοβαστό',
      'Ο οπλοβαστός ή η θέση είναι κενά',
    ),
    (_c, p) => noSeat(p),
  ),
  test(
    {
      ...spec(
        'wp.return',
        'Να παραδώσουν όπλο',
        'Όσοι είναι εκτός δύναμης και έχουν ακόμα όπλο',
        'Ο αριθμός όπλου έμεινε στην καρτέλα τους',
      ),
      noCut: true,
    },
    (c, p) => weaponMatch('return', p, info(c)),
  ),
];

const moves = (): ColDef[] => {
  const n = (id: string, name: string, means: string, how: string) =>
    dayNum(spec(id, name, means, how, 'Τις ένοπλες υπηρεσίες: δεν γράφονται ως κίνηση'), (c) => c.num(id));
  return [
    n(
      'w.moves.out',
      'Έξοδοι όπλων της μέρας',
      'Πόσα όπλα βγήκαν εκείνη τη μέρα',
      'Οι κινήσεις όπλων με έξοδο εκείνη τη μέρα',
    ),
    n(
      'w.moves.in',
      'Είσοδοι όπλων της μέρας',
      'Πόσα όπλα γύρισαν εκείνη τη μέρα',
      'Οι κινήσεις όπλων με είσοδο εκείνη τη μέρα',
    ),
  ];
};

const typeFamily = (lists: UserLists | undefined): ColDef[] =>
  listOf(lists, 'weaponTypes').map((t) =>
    test(
      {
        ...spec(
          'wt:' + itemKey(t),
          t,
          'Οι στρατιώτες που έχουν όπλο τύπου «' + t + '»',
          'Ο τύπος όπλου της καρτέλας τους',
        ),
        family: { id: 'wtype', label: 'Μία στήλη για κάθε τύπο όπλου' },
      },
      (c, p) => weaponMatch('with', p, info(c)) && norm(p.wtype) === norm(t),
    ),
  );

const reasonFamily = (lists: UserLists | undefined): ColDef[] =>
  listOf(lists, 'weaponOut').map((r) =>
    test(
      {
        ...spec(
          'wr:' + itemKey(r),
          'Εκτός: ' + r,
          'Τα όπλα που βγήκαν για «' + r + '»',
          'Οι έξοδοι όπλων με αυτόν τον λόγο που δεν έχουν είσοδο ακόμα',
        ),
        family: { id: 'wwhy', label: 'Μία στήλη για κάθε λόγο εξόδου όπλου' },
      },
      (c, p) => p.active && norm(info(c).moves.get(p.id)?.reason) === norm(r),
    ),
  );

/** The places of the κατόψεις now; null when the office has no κάτοψη. Once for each question. */
const armory = (c: DayCtx): Armory | null =>
  c.c.once('armory', () =>
    c.c.s.weaponPlans?.length ? armoryNow(c.c.s, c.c.when.today, hmOf(c.c.when.now)) : null,
  );

const places = (): ColDef[] => {
  const n = (x: Spec, count: (a: Armory) => number): ColDef =>
    nowNum(x, (c) => {
      const a = armory(c);
      return a ? count(a) : null;
    });
  return [
    n(
      spec(
        'wp.free',
        'Κενές θέσεις όπλων',
        'Οι θέσεις των οπλοβαστών που δεν έχουν όπλο',
        'Από την «Κάτοψη» του Οπλισμού',
      ),
      (a) => a.racks.reduce((t, r) => t + r.free, 0),
    ),
    n(
      spec(
        'wp.noplace',
        'Όπλα χωρίς θέση στην κάτοψη',
        'Τα όπλα που δεν έχουν θέση σε κανέναν οπλοβαστό της κάτοψης',
        'Χωρίς θέση ή με θέση που δεν είναι στην κάτοψη, όπως η προειδοποίηση της εκτύπωσης',
      ),
      (a) => a.noPlace.length + a.off.length,
    ),
  ];
};

/** The columns of «Οπλισμός»: soldiers only, but the two numbers of the κατόψεις count every weapon. */
export const weaponColumns = (lists: UserLists | undefined): ColDef[] => [
  ...inOut(),
  ...checks(),
  ...places(),
  ...moves(),
  ...typeFamily(lists),
  ...reasonFamily(lists),
];

/** The columns of «Οχήματα». */
export const vehicleColumns = (): ColDef[] => {
  const v = (id: string, name: string, means: string, how: string, state: (s: string) => boolean) =>
    nowNum(
      { id, name, section: 'Οχήματα', means, how, page: PAGE.vehicles },
      (c) => c.c.once('vehicles', () => vehicleRows(c.c.s)).filter((r) => state(r.a.state)).length,
    );
  return [
    v(
      'veh.ok',
      'Οχήματα διαθέσιμα',
      'Τα οχήματα που μπορούν να κινηθούν',
      'Όσα δεν είναι προς επισκευή, σε ακινησία ή προς διαγραφή',
      (s) => s === 'ok',
    ),
    v(
      'veh.repair',
      'Οχήματα προς επισκευή',
      'Τα οχήματα που το Μητρώο γράφει «Προς επισκευή»',
      'Η κατάσταση της καρτέλας του οχήματος',
      (s) => s === 'repair',
    ),
    v(
      'veh.immobile',
      'Οχήματα σε ακινησία',
      'Τα οχήματα που το Μητρώο γράφει «Ακινησία»',
      'Η κατάσταση της καρτέλας του οχήματος',
      (s) => s === 'immobile',
    ),
  ];
};
