// The register of a sample office: extra weapons, material and vehicles.
//
// Purpose: `addAssets`.
// Does NOT: give soldiers their rifles (samplePeople.ts).
// Owner layer: scripts (dev tool only).
// Why: the numbers come from the office slot, so no weapon number is in two offices.
// Covering test: test/dev-offices-sample.test.ts.
import { addDays } from '../../src/core/lib/dates';
import { numbersOf, ROOMS } from './samplePeople';
import { run, type World } from './sampleRun';

type Asset = Record<string, unknown>;
const add = (w: World, asset: Asset) => run(w, { t: 'saveAsset', asset: asset as never, date: w.start }, w.start);

const ARMOUR: Record<World['kind'], [string, string][]> = {
  ili: [
    ['erpystr', 'M113'],
    ['erpystr', 'LEOPARD 1A5'],
  ],
  lochos: [
    ['erpystr', 'M113'],
    ['erpystr', 'M113'],
  ],
  pyr: [
    ['erpystr', 'Μ109Α5'],
    ['erpystr', 'Μ109Α5'],
  ],
};

function vehicles(w: World): void {
  const list: [string, string][] = [
    ['troxofora', 'ΤΖΙΠ 1/4 ΤΟΝΟΥ'],
    ['troxofora', 'ΜΑΝ 6t'],
    ['troxofora', 'ΜΑΝ 6t'],
    ['troxofora', 'HUMMER'],
    ...ARMOUR[w.kind],
  ];
  for (const [i, [cat, type]] of list.entries())
    add(w, {
      cat,
      type,
      no: 'ΟΧ' + (w.slot * 100 + i),
      plate: 'ΕΣ ' + (w.slot * 1000 + 30 + i),
      km: 4000 + w.rnd.int(100_000),
      state: i === 2 ? 'repair' : 'ok',
      ...(i === 2 ? { why: 'ΒΛΑΒΗ ΣΥΜΠΛΕΚΤΗ' } : {}),
      maint: { last: addDays(w.start, -170 + i * 20), every: 6 },
    });
}

export function addAssets(w: World): void {
  const n = numbersOf(w.slot);
  const many = (count: number, make: (i: number) => Asset) => Array.from({ length: count }, (_, i) => add(w, make(i)));
  many(12, (i) => ({
    cat: 'tyfekia',
    type: 'G3A3',
    no: n.extra(i),
    state: i === 3 ? 'repair' : 'ok',
    rack: 'Ε' + (ROOMS * 2 + 5 + (i % 4)),
  }));
  many(4, (i) => ({
    cat: 'polyvola',
    type: 'MG3A1',
    no: n.machine(i),
    state: 'ok',
    extra: { barrel: 'Κ' + (900 + i) },
  }));
  many(6, (i) => ({
    cat: 'asyrm',
    type: 'ΑΣΥΡΜΑΤΟΣ',
    no: 'Α' + (w.slot * 100 + i),
    state: 'ok',
    maint: { last: addDays(w.start, -150 - i * 10), every: 6 },
  }));
  many(3, (i) => ({
    cat: 'diopt',
    type: 'ΔΙΟΠΤΡΑ',
    no: 'Δ' + (w.slot * 100 + i),
    state: 'ok',
    holder: { k: 'person', pid: w.s.people[i * 5].id },
  }));
  add(w, { cat: 'imatismos', type: 'ΧΛΑΙΝΗ', no: '', qty: 140, state: 'ok' });
  add(w, { cat: 'imatismos', type: 'ΚΡΑΝΟΣ', no: '', qty: 125, state: 'ok' });
  vehicles(w);
}
