// A small world for the tests of the «Πίνακας ατόμων»: fake soldiers, two leaves and a week of duties (no real data).
import { postsOf } from '../../src/core/duty/posts';
import type { Person } from '../../src/core/model/person';
import { emptyState, type AppState } from '../../src/core/model/state';
import type { Status } from '../../src/core/model/status';

export const person = (id: number, o: Partial<Person> = {}): Person => ({
  id,
  rank: 'ΣΤΡ',
  spec: '',
  last: 'ΕΠΩΝΥΜΟ' + id,
  first: 'ΟΝΟΜΑ',
  father: 'ΠΑΤΕΡΑΣ',
  asm: '10000' + id,
  phone: '690000000' + id,
  room: 1,
  si: 'Ι1',
  post: null,
  role: null,
  essos: '2026 Γ΄',
  attached: false,
  active: true,
  notes: '',
  ...o,
});
const status = (id: string, pid: number, type: Status['type'], from: string, to: string): Status => ({
  id,
  pid,
  type,
  from,
  to,
});

/** Soldiers 1-2 in room 1, 3-4 in room 2, 5 with no room; 1 has 5 days of leave, 2 has 2; duties: 1→2, 2→2, 3→2, 4→1, 5→2. */
export function world(n = 5): AppState {
  const s = emptyState();
  s.people = [
    person(1, { room: 1, si: 'Ι3 ΕΝΟΠΛΟΣ' }),
    person(2, { room: 1 }),
    person(3, { room: 2 }),
    person(4, { room: 2 }),
    person(5, { room: null }),
    ...Array.from({ length: Math.max(0, n - 5) }, (_, i) => person(i + 6, { room: 3 })),
  ];
  s.statuses = [
    status('a', 1, 'LEAVE', '2026-12-01', '2026-12-05'),
    status('b', 2, 'LEAVE', '2026-11-28', '2026-12-02'),
  ];
  const seats = postsOf(s.settings).map((p) => p.k);
  ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'].forEach((d, i) => {
    s.guards[d] = { [seats[0]]: [1, 2, 3, 4, 1, 2, 3][i] };
    if (i === 0 || i === 6) s.guards[d][seats[1]] = 5;
  });
  return s;
}
