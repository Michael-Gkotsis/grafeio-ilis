// A made-up linked Δυναμολόγιο with its sheet «ΕΚΤΟΣ ΔΥΝΑΜΗΣ», written again and again the way the app does it.
import { planSource, type SyncMeta } from '../../src/core/excel-in/planSource';
import type { AppState, Person } from '../../src/shared/domain';
import { bestFor, type SourceBinding } from '../../src/shared/sources';
import type { CellValue, RawSheet } from '../../src/shared/roster';
import { fakeState } from '../fixtures';

export const HEAD = [
  'Α/Α',
  'Βαθμός',
  'Ο/Σ',
  'Επώνυμο',
  'Όνομα',
  'Πατρώνυμο',
  'ΑΣΜ',
  'Κινητό Τηλέφωνο',
  'ΘΑΛΑΜΟΣ',
  'Σ.Ι',
  'ΠΑΡΑΤΗΡΗΣΕΙΣ',
];
export const OUT_HEAD = ['ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΠΑΤΡΩΝΥΜΟ', 'ΑΣΜ', 'ΠΑΡΑΤΗΡΗΣΕΙΣ'];
const row = (p: Person, i: number): CellValue[] => [
  i + 1,
  p.rank,
  p.spec,
  p.last,
  p.first,
  p.father,
  p.asm,
  p.phone,
  p.room,
  p.si,
  null,
];

export function linkedRoster(men = 4) {
  let s: AppState = fakeState(men);
  s = { ...s, people: s.people.map((p) => ({ ...p, moves: [], notes: '' })) };
  const main: RawSheet = { name: 'ΣΥΝΟΛΙΚΟ', rows: [['ΔΥΝΑΜΟΛΟΓΙΟ'], ['ΣΥΝΟΛΙΚΟ'], [...HEAD], ...s.people.map(row)] };
  const out: RawSheet = { name: 'ΕΚΤΟΣ ΔΥΝΑΜΗΣ', rows: [[...OUT_HEAD]] };
  const x = bestFor('people', [main])!;
  const b: SourceBinding = { file: 'Δ.xlsx', sheet: x.sheet, header: x.header, cols: x.cols, write: true };
  let meta: SyncMeta | undefined;
  const put = (sh: RawSheet, cells: { r: number; c: number; v: unknown }[]) => {
    for (const c of cells) {
      sh.rows[c.r] ||= [];
      sh.rows[c.r][c.c] = c.v as CellValue;
    }
  };
  const set = (id: number, f: Partial<Person>) => {
    s = { ...s, people: s.people.map((p) => (p.id === id ? { ...p, ...f } : p)) };
  };
  return {
    main,
    out,
    set,
    bind: b,
    state: () => s,
    add(p: Partial<Person>) {
      s = { ...s, people: [...s.people, { ...s.people[0], ...p } as Person] };
    },
    leave(id: number, why: string, on: string) {
      const p = s.people.find((q) => q.id === id)!;
      set(id, {
        active: false,
        notes: 'Εκτός δύναμης: ' + why,
        moves: [...(p.moves || []), { id: why + on, dir: 'out', why, on, done: true }],
      });
    },
    back(id: number) {
      const p = s.people.find((q) => q.id === id)!;
      set(id, {
        active: true,
        notes: '',
        moves: [...(p.moves || []), { id: 'in' + id, dir: 'in', why: 'ΕΠΙΣΤΡΟΦΗ', on: '2026-12-05', done: true }],
      });
    },
    write() {
      const plan = planSource('people', main, b, s, meta, '2026-12-08', [main, out]);
      for (const st of plan.inserts || [])
        main.rows.splice(st.after + 1, 0, ...Array.from({ length: st.n }, () => [] as CellValue[]));
      put(main, plan.sets);
      for (const d of plan.deletes || []) main.rows.splice(d, 1);
      put(out, plan.other || []);
      meta = { snap: plan.snap, keys: plan.keys };
      return plan;
    },
    mainNames: () =>
      main.rows
        .slice(3)
        .map((r) => r?.[3])
        .filter(Boolean),
    outRows: () => out.rows.slice(1).filter((r) => r?.some((v) => v != null && v !== '')),
    /** A man's row of the main sheet deleted by hand. */
    deleteByHand: (last: string) =>
      main.rows.splice(
        main.rows.findIndex((r) => r?.[3] === last),
        1,
      ),
  };
}
