// The ready list items that are not stored: the move reasons «ΣΧΟΛΕΙΟ» and «ΔΙΑΘΕΣΗ», the leave kind «ΤΑΠ» and nine more leave kinds.
//
// Purpose: `SCHOOL_MOVE`, `TAP_LEAVE`, `READY_LEAVES`, `readyFor` (which ready items a list shows) and `readyNamed`.
//   Moved out of ranks.ts (file size limit).
// Does NOT: read the user's items (ranks.ts `listRows` and hkRows.ts `userItem` let an own item of the same name win).
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: a ready item gives units that already use the app a new choice with no change of stored data.
// @decision Michael 23/12 (ΦΕΚ proposals 16 and 9): the other leaves of the ΚΥΑ and the «Άτυπη» are ready kinds.
// Covering tests: test/pr25-absence-core.test.ts (ΣΧΟΛΕΙΟ), test/leave-rules.test.ts (ΤΑΠ), test/leave-ready-kinds.test.ts.
import { normGreek } from '../lib/text';
import type { ListId, ListItem } from '../model/lists';

/**
 * The ready move reason «ΣΧΟΛΕΙΟ» (Michael 8/12, P-058): an OWN reason (not a base one: it must not take the man out of the
 * strength) that keeps him in, absent, in the ΗΚΑΙ column «Αποσπασμένοι σε άλλη μονάδα» (`allh`): it counts as «Απόσπαση».
 * It is not stored: `listRows` and `userItem` add it while the user has no item of that name, so units that already use
 * the app have it without any change of stored data. A user's own item of the same name wins (that is «changed»); «Απόκρυψη»
 * hides it from the choices.
 */
export const SCHOOL_MOVE: ListItem = { name: 'ΣΧΟΛΕΙΟ', col: 'allh', code: 'ΣΧΟΛ' };
/**
 * The ready move reason «ΔΙΑΘΕΣΗ» (ν. 5265/2026, άρθρο 258): like `SCHOOL_MOVE`, not stored, keeps him in and absent. Its
 * days have their own limit (core/statuses/awayDays.ts).
 */
export const DIA_MOVE: ListItem = { name: 'ΔΙΑΘΕΣΗ', col: 'allh', code: 'ΔΙΑΘ' };
/**
 * The ready leave kind «ΤΑΠ» (G1, τιμητική άδεια παραμεθορίου): like `SCHOOL_MOVE` it is not stored. `listRows` and `userItem`
 * add it to `leaveKinds` only when the caller says the unit is in a border area (`border`, from `settings.border`) and the
 * user has no item of that name. It counts in the ΗΚΑΙ column of the Τιμητική (`eid`).
 */
export const TAP_LEAVE: ListItem = { name: 'ΤΑΠ', col: 'eid', code: 'Τ.Α.Π' };
/**
 * The ready penalty kind «Επίπληξη» (ΠΔ 48/2022, ΦΕΚ Α΄ 120/2022): only a record, it takes nobody out of anything
 * (reprimand.ts). `ready` stays on a stored copy; the user's own item of the same name behaves as any other kind.
 */
export const REPRIMAND: ListItem = { name: 'Επίπληξη', ready: true };

/** A ready leave kind of the ΚΥΑ: the list item, the short words on its badge and whether it is under «Σπάνιες». */
export interface ReadyLeave {
  item: ListItem;
  badge: string;
  rare: boolean;
}

const leave = (name: string, col: string, code: string, badge: string, rare = true): ReadyLeave => ({
  item: { name, col, code, ready: true }, // `ready` stays on the stored copy: the ΦΕΚ rule holds only for that one
  badge,
  rare,
});

/**
 * The nine other ready leave kinds, in the order of the lists. Not stored until the user changes one. «Άτυπη» has the column
 * '-a' (away in the app, in no column of the ΗΚΑΙ); the others count in the column of the Τιμητική and Ειδικές (`eid`).
 */
export const READY_LEAVES: readonly ReadyLeave[] = [
  leave('Άτυπη', '-a', 'ΑΤΥΠ', 'Άτ.', false),
  leave('Αιμοδοσίας', 'eid', 'ΑΙΜ', 'Τιμ.'),
  leave('Ορκωμοσίας', 'eid', 'ΟΡΚ', 'Τιμ.'),
  leave('Αγροτική', 'eid', 'ΑΓΡ', 'Ειδ.'),
  leave('Φοιτητική', 'eid', 'ΦΟΙΤ', 'Ειδ.'),
  leave('Θεομηνίας', 'eid', 'ΘΕΟΜ', 'Ειδ.'),
  leave('Προσωπική', 'eid', 'ΠΡΟΣ', 'Ειδ.'),
  leave('Γονική', 'eid', 'ΓΟΝΙΚΗ', 'Ειδ.'),
  leave('Επικίνδυνης εργασίας', 'eid', 'ΕΠΙΚ', 'Ειδ.'),
];

/** The rule a ready cadre leave kind follows (core/cadre/leaveRules.ts). */
export type ReadyCadreRule =
  | 'move'
  | 'marriage'
  | 'birth'
  | 'death'
  | 'blood'
  | 'study'
  | 'school'
  | 'sick';

/** A ready cadre leave kind: the list item (ΗΚΑΙ column «Ειδικές»), its code of the leave plan and its rule. */
export interface ReadyCadreLeave {
  item: ListItem;
  rule: ReadyCadreRule;
}

const cadreLeave = (name: string, code: string, rule: ReadyCadreRule): ReadyCadreLeave => ({
  item: { name, col: 'eid', code, ready: true }, // `ready` stays on the stored copy: the ΚΥΑ rule holds only for that one
  rule,
});

/**
 * The eight ready leave kinds of the cadre (list `cadreAbs`), not stored until the user changes one.
 * @decision Michael 23/12 (ΦΕΚ proposal 15)
 */
export const READY_CADRE_LEAVES: readonly ReadyCadreLeave[] = [
  cadreLeave('Άδεια μετάθεσης', 'ΜΤΘ', 'move'),
  cadreLeave('Άδεια γάμου', 'ΓΑΜ', 'marriage'),
  cadreLeave('Άδεια γέννησης τέκνου', 'ΓΕΝ', 'birth'),
  cadreLeave('Άδεια θανάτου συγγενούς', 'ΘΑΝ', 'death'),
  cadreLeave('Άδεια αιμοδοσίας', 'ΑΙΜ', 'blood'),
  cadreLeave('Φοιτητική άδεια', 'ΦΟΙ', 'study'),
  cadreLeave('Σχολική παρακολούθηση', 'ΣΧΠ', 'school'),
  cadreLeave('Άδεια ασθένειας τέκνου', 'ΑΤΚ', 'sick'),
];

/** Which ready leave kinds a list shows: the nine, and ΤΑΠ when `border`. Missing = none of them (Excel, lexicon). */
export interface ReadyOpts {
  border: boolean;
}

/** The ready items of list `id`, first in `listRows`: ΣΧΟΛΕΙΟ and ΔΙΑΘΕΣΗ (move reasons), Επίπληξη (penalties), the ready leave kinds
 * (soldiers' and, for `cadreAbs`, the eight of the cadre). */
export function readyFor(id: ListId, ready?: ReadyOpts): ListItem[] {
  if (id === 'moveWhys') return [SCHOOL_MOVE, DIA_MOVE];
  if (id === 'punKinds') return [REPRIMAND];
  if (id === 'cadreAbs' && ready) return READY_CADRE_LEAVES.map((r) => r.item);
  if (id !== 'leaveKinds' || !ready) return [];
  return [...(ready.border ? [TAP_LEAVE] : []), ...READY_LEAVES.map((r) => r.item)];
}

const plain = (v: string): string => normGreek(v).replace(/\./g, '').replace(/\s+/g, ' ').trim();
let readyNames: Set<string> | undefined;

/** True for the name of a ready leave kind (ΤΑΠ too), stored or not. A Set: it is asked for every person on every count. */
export function isReadyKind(name: string | undefined): boolean {
  readyNames ||= new Set([TAP_LEAVE, ...READY_LEAVES.map((r) => r.item)].map((x) => plain(x.name)));
  return !!name && readyNames.has(plain(name));
}
