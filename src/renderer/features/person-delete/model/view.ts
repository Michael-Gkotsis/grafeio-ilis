// The texts of the «Διαγραφή…» dialog: what stays, what goes, and whether the typed surname matches.
//
// Purpose: `goRows` (the «Φεύγουν» lines with a count above zero) and `nameMatches`.
// Does NOT: compute the counts (core/people/personDelete.ts `deleteImpact` does) or change the state.
// Owner layer: renderer/features/person-delete.
// Why: ported from main #429 (screens/personDelete.ts): the same lines and the same order as main.
// Covering test: test/person-delete.test.ts.
import type { DeleteImpact } from '../../../../core/people/personDelete';
import { norm } from '../../../../shared/text';
import { joinWords } from '../../../shared/lib/joinWords';

/** One line of a list: the text and the count (shown in bold). */
export interface DeleteRow {
  /** Stable key for React. */
  key: string;
  text: string;
  n: number;
}

/** What the dialog may speak about («Ρυθμίσεις › Λειτουργίες»); all of it by default. */
export interface DeleteOpen {
  /** The duties of this person: the seats of a soldier, also the cadre schedule of a cadre member. */
  duty: boolean;
  /** «Μόνο στελέχη»: «δεν θέλει» and the duty schedule of the cadre. */
  cadreDuty: boolean;
  leave: boolean;
  requests: boolean;
  notes: boolean;
}

const ALL_OPEN: DeleteOpen = { duty: true, cadreDuty: true, leave: true, requests: true, notes: true };

/** «Άδειες, «δεν θέλει» και πρόγραμμα υπηρεσιών», by what is open. */
function extraText(open: DeleteOpen): string {
  const words = joinWords(
    [open.leave && 'Άδειες', open.cadreDuty && '«δεν θέλει»', open.cadreDuty && 'πρόγραμμα υπηρεσιών'],
    'και',
  );
  return words;
}

/**
 * The «Φεύγουν» lines in main's order; a line with a zero count, or of a closed function, is left out.
 * @see test/person-delete.test.ts
 */
export function goRows(go: DeleteImpact['go'], open: DeleteOpen = ALL_OPEN): DeleteRow[] {
  const all: DeleteRow[] = [
    { key: 'duties', text: 'Μελλοντικές υπηρεσίες (οι θέσεις μένουν κενές)', n: go.duties },
    { key: 'statuses', text: 'Καταστάσεις', n: go.statuses },
    { key: 'requests', text: 'Αιτήσεις', n: go.requests },
    { key: 'skips', text: 'Εξαιρέσεις', n: go.skips },
    { key: 'caps', text: 'Περιορισμοί «δεν κάνει»', n: go.caps },
    { key: 'imer', text: 'Κελιά του Ημερολογίου', n: go.imer },
    { key: 'notes', text: 'Σύνδεσμοι σε σημειώσεις', n: go.notes },
    { key: 'fixed', text: 'Μόνιμες θέσεις (' + go.fixed.join(', ') + ')', n: go.fixed.length },
    { key: 'hand', text: 'Υπηρεσίες με το χέρι και «μετρά για 1» επόμενων μηνών ή ημερών', n: go.hand + go.once },
    { key: 'extra', text: extraText(open), n: go.extra },
  ];
  const closed: Record<string, boolean> = {
    duties: !open.duty,
    requests: !open.requests,
    skips: !open.duty,
    caps: !open.duty,
    notes: !open.notes,
    fixed: !open.duty,
    hand: !open.duty,
    extra: !open.leave && !open.cadreDuty,
  };
  return all.filter((r) => r.n > 0 && !closed[r.key]);
}

/** The typed surname is the same as his (no accents, case or extra spaces count). */
export const nameMatches = (typed: string, last: string): boolean => norm(typed.trim()) === norm(last.trim());
