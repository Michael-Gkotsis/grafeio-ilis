// The people and the state made from the list of an office with no app (L6.6, pure).
//
// Purpose: `listPeople` (a minimal `Person` for each row of the kept list) and `listState` (the unit's own settings with those people:
//   the state «Δυναμολόγιο ανά λόχο» is made from).
// Does NOT: read the file (main/shared/facts/peopleList.ts), judge who is in the strength or set a status: ΚΩΛΥΟΜΕΝΟΣ and ΑΠΩΝ are
//   words of the list, not records, so the Δυναμολόγιο is the list of names.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: the ΑΣΜ check and the Δυναμολόγιο read a state; an office with no app has none, so a small one is made from its list.
// Covering test: test/levels-noapp-list.test.ts.
import type { Person } from '../model/person';
import type { Settings } from '../model/settings';
import { emptyState, type AppState } from '../model/state';
import type { ListRow } from './xlList';

/** One minimal soldier for each row: `id` = place in the list + 1, in the strength, no room, no Σ.Ι. */
export const listPeople = (rows: readonly ListRow[]): Person[] =>
  rows.map((r, i) => ({
    id: i + 1,
    rank: r.rank,
    spec: '',
    last: r.last,
    first: r.first,
    father: '',
    asm: r.asm,
    phone: '',
    room: null,
    si: '',
    post: null,
    role: null,
    essos: '',
    attached: false,
    active: true,
    notes: '',
  }));

/** The state of the list: the settings of the unit and the people of the rows. */
export function listState(settings: Settings, rows: readonly ListRow[]): AppState {
  return { ...emptyState(), settings, people: listPeople(rows) };
}
