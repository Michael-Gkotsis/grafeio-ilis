// The ready list items that are not stored: the move reason «ΣΧΟΛΕΙΟ» and the leave kind «ΤΑΠ».
//
// Purpose: `SCHOOL_MOVE`, `TAP_LEAVE` and `readyFor` (which ready items a list shows). Moved out of ranks.ts (file size limit).
// Does NOT: read the user's items (ranks.ts `listRows` and hkRows.ts `userItem` let an own item of the same name win).
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: a ready item gives units that already use the app a new choice with no change of stored data.
// Covering tests: test/pr25-absence-core.test.ts (ΣΧΟΛΕΙΟ), test/leave-rules.test.ts (ΤΑΠ).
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
 * The ready leave kind «ΤΑΠ» (G1, τιμητική άδεια παραμεθορίου): like `SCHOOL_MOVE` it is not stored. `listRows` and `userItem`
 * add it to `leaveKinds` only when the caller says the unit is in a border area (`border`, from `settings.border`) and the
 * user has no item of that name. It counts in the ΗΚΑΙ column of the Τιμητική (`eid`).
 */
export const TAP_LEAVE: ListItem = { name: 'ΤΑΠ', col: 'eid', code: 'Τ.Α.Π' };

/** The ready items of list `id`, in the order `listRows` puts them first: ΣΧΟΛΕΙΟ for the move reasons, ΤΑΠ for the leave kinds in a border unit. */
export const readyFor = (id: ListId, border: boolean): ListItem[] =>
  id === 'moveWhys' ? [SCHOOL_MOVE] : border && id === 'leaveKinds' ? [TAP_LEAVE] : [];
