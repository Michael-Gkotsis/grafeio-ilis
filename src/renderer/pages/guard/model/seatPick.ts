// Who can take a seat, for the picker «Ποιος μπαίνει στη θέση;» of the «Θέσεις» tab.
// Purpose: `seatPickRows` splits the people into «Μπορούν» (in the order of the fairness, the first has the turn)
//   and «Δεν μπορούν» (each with the reason), after the text typed in the search box.
// Does NOT: place anybody, decide who is allowed (`unavailable` and `order` come in) or draw (ui/SeatPickDialog.tsx).
// Owner layer: renderer/pages/guard. Why: the split is pure, so a test checks it with no screen.
// Covering test: test/ux-seat-pick.test.ts.
import type { AppState, Person } from '../../../../shared/domain';
import type { ISODate } from '../../../../shared/dates';
import { strictOnly } from '../../../../shared/rules';
import { searchPeople } from '../../../entities/person';

/** A person who cannot take the seat, with the reason the rules give. */
export interface SeatNo {
  p: Person;
  why: string;
}

/** The two groups of the picker. */
export interface SeatRows {
  can: Person[];
  cannot: SeatNo[];
}

/** What {@link seatPickRows} reads. */
export interface SeatPickInput {
  people: Person[];
  /** Ids of the people the rules allow, in the order of the fairness (`orderFor`). */
  order: number[];
  /** Who holds the seat now: he is not in the list. */
  holder?: number | null;
  /** The reason a person cannot take the seat, or nothing (`guardUnavailable`). */
  unavailable: (p: Person) => string | null | undefined;
  /** Text of the search box (surname, name or ΑΣΜ; accents and Latin letters ignored). */
  q: string;
}

/**
 * @returns `can`: the allowed people, first the ones in `order` (as it is), then any other allowed person in the
 * order of the search; `cannot`: everyone else, with the reason.
 */
export function seatPickRows({ people, order, holder, unavailable, q }: SeatPickInput): SeatRows {
  const rank = new Map(order.map((id, i) => [id, i]));
  const all = searchPeople(people, q).filter((p) => p.id !== holder);
  const rows = all.map((p) => ({ p, why: unavailable(p) }));
  const can = rows
    .filter((x) => !x.why)
    .map((x) => x.p)
    .map((p, i) => ({ p, i }))
    .sort((a, b) => (rank.get(a.p.id) ?? Infinity) - (rank.get(b.p.id) ?? Infinity) || a.i - b.i)
    .map((x) => x.p);
  const cannot = rows.flatMap((x) => (x.why ? [{ p: x.p, why: x.why }] : []));
  return { can, cannot };
}

/** The warning in the row of an armed man on a «Αυστηρά άοπλη» seat, shown BEFORE the choice (P-069). */
export const STRICT_ROW_TXT = '⚠ Αυστηρά άοπλη: έχει όπλο';
/** The question when he is chosen anyway. */
export const STRICT_ASK_TXT = 'Η υπηρεσία είναι αυστηρά άοπλη. Να μπει παρ’ όλα αυτά;';

/**
 * Is `p` an armed man on a strict unarmed seat (the same rule as the warning after the choice, `strictOnly`)? The list keeps
 * its order: this only adds the warning and the question.
 */
export const strictHit = (
  s: AppState,
  date: ISODate,
  p: Person,
  post: { only?: 'unarmed' } | undefined,
): boolean => strictOnly(s, date, p.id, post) != null;
