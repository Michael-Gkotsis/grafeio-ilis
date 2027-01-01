// Who can take a seat, for the picker «Ποιος μπαίνει στη θέση;» of the «Θέσεις» tab.
// Purpose: `seatPickRows` splits the people into «Μπορούν» (in the order of the fairness, the first has the turn)
//   and «Δεν μπορούν» (each with the reason), after the text typed in the search box.
// Does NOT: place anybody, decide who is allowed (`unavailable` and `order` come in) or draw (ui/SeatPickDialog.tsx).
// Owner layer: renderer/pages/guard. Why: the split is pure, so a test checks it with no screen.
// Covering test: test/ux-seat-pick.test.ts.
import type { Post } from '../../../../core/model/duty';
import { needWarn, withNeed } from '../../../../core/duty/needRule';
import type { OwnField } from '../../../../core/model/ownField';
import type { AppState, Person, RoomsIn } from '../../../../shared/domain';
import type { ISODate } from '../../../../shared/dates';
import { belowIndex } from '../../../../core/org';
import { strictOnly } from '../../../../shared/rules';
import { searchPeople } from '../../../entities/person';
import { dutyShows } from '../../../shared/lib/dutyShows';

/** A person who cannot take the seat, with the reason the rules give. */
export interface SeatNo {
  p: Person;
  why: string;
}

/** The groups of the picker. `exit` = «Έχουν έξοδο» (PR 2.19): only his exit is in the way, choosing him takes it away. */
export interface SeatRows {
  can: Person[];
  cannot: SeatNo[];
  exit: Person[];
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
  /** PR 2.19: his exit is the only reason he cannot take the seat (`exitOnly`). Missing = nobody. */
  exitOnly?: (p: Person) => boolean;
  /** The order of the fairness as if the exits were not there: the order of «Έχουν έξοδο». Missing = the list order. */
  orderExit?: number[];
  /** Only the people of this room (a cadre member and a man of an office below have none: they show only with no room chosen). Missing = everybody. */
  room?: number | null;
  /** The settings: a room is found by its own name too (PR 2.29). */
  settings?: RoomsIn;
  /** `state.ownFields`: the search finds the words of the own fields too. */
  own?: readonly OwnField[];
}

/**
 * @returns `exit`: only the exit is in the way (PR 2.19, in the order of `orderExit`); `can`: the allowed people, first the ones in `order` (as it is), then any other allowed person in the
 * order of the search; `cannot`: everyone else, with the reason.
 */
export function seatPickRows({
  people,
  order,
  holder,
  unavailable,
  q,
  exitOnly,
  orderExit,
  room,
  settings,
  own,
}: SeatPickInput): SeatRows {
  const rank = new Map(order.map((id, i) => [id, i]));
  const all = searchPeople(people, q, settings, own).filter(
    (p) => p.id !== holder && (room == null || (p.room === room && belowIndex(p.id) === null)),
  );
  const rows = all.map((p) => ({ p, why: unavailable(p) }));
  const can = rows
    .filter((x) => !x.why)
    .map((x) => x.p)
    .map((p, i) => ({ p, i }))
    .sort((a, b) => (rank.get(a.p.id) ?? Infinity) - (rank.get(b.p.id) ?? Infinity) || a.i - b.i)
    .map((x) => x.p);
  const exitIds = new Set(rows.filter((x) => x.why && exitOnly?.(x.p)).map((x) => x.p.id));
  const xr = new Map((orderExit || []).map((id, i) => [id, i]));
  const exit = rows
    .filter((x) => exitIds.has(x.p.id))
    .map((x, i) => ({ p: x.p, i }))
    .sort((a, b) => (xr.get(a.p.id) ?? Infinity) - (xr.get(b.p.id) ?? Infinity) || a.i - b.i)
    .map((x) => x.p);
  const cannot = rows.flatMap((x) => (x.why && !exitIds.has(x.p.id) ? [{ p: x.p, why: x.why }] : []));
  return { can, cannot, exit };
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
  post: { only?: 'unarmed'; loose?: true } | undefined,
): boolean => !post?.loose && strictOnly(s, date, p.id, post) != null;

/** The warning in the row of an unarmed man on a «Χαλαρά» armed seat (PD.1): he is in «Μπορούν», at the end. */
export const LOOSE_ROW_TXT = '⚠ Χαλαρά ένοπλη: άοπλος';

/** The warning shown in the row BEFORE the choice: the strict one (with a question after), the loose one, or nothing. */
export const rowWarn = (
  s: AppState,
  date: ISODate,
  p: Person,
  post: Pick<Post, 'only' | 'loose' | 'need' | 'k'> | undefined,
): string | undefined => {
  const arms = strictHit(s, date, p, post)
    ? dutyShows(s.settings).weapons
      ? STRICT_ROW_TXT
      : '⚠ Αυστηρά άοπλη: είναι ένοπλος'
    : post?.loose && strictOnly(s, date, p.id, post)
      ? LOOSE_ROW_TXT
      : null;
  const need = needWarn(s, date, p.id, post);
  return withNeed(need && '⚠ ' + need, arms) ?? undefined;
};
