// The state a duty paper of a unit is made from (L4.2, Phase 4).
//
// Purpose: `dutyState(kind, s)` gives the unit's duty papers (ΦΡΟΥΡΑ, ΦΡΟΥΡΑ ΣΠΕΝ, ΠΣΚ, «Έλεγχος υπηρεσιών») the state with the
//   pools of the offices below laid over it (`withBelow`), so a company soldier in a unit seat has his name.
// Does NOT: touch any other paper (ΗΚΑΙ, Εξοδούχοι, Δυναμολόγιο, Ημερήσια Διαταγή keep the plain state) or load the pools.
// Owner layer: main (architecture), `features/exports`.
// Why: ONE place at the entry of `produce`, so the export, the preview, the print window and the automatic write agree.
//   With no pools it returns `s` itself: a company makes byte-identical papers.
// Covering test: test/levels-pool-main.test.ts.
import { withBelow, withBelowNames, type PoolOffice } from '../../../core/org';
import type { ExportKind } from '../../../core/model/exportKind';
import type { ISODate } from '../../../core/lib/dates';
import type { AppState } from '../../../shared/domain';

/** The export kinds that read the overlay (`froura` follows the phase: ΣΒΕΝ / ΣΠΕΝ). */
export const POOL_KINDS: readonly ExportKind[] = ['froura', 'frouraPsk', 'check'];

/**
 * `s` with the pools over it for a duty paper, else `s` itself. L4.3b: the ΗΚΑΙ gets only the NAMES of company soldiers
 * who hold a seat on `date` (Λ/Υ, Δ/Υ), never their records, so its counts stay those of the unit's strength.
 */
export function dutyState(kind: ExportKind, s: AppState, pools: readonly PoolOffice[], date?: ISODate): AppState {
  if (kind === 'hkai' && date) return withBelowNames(s, pools, date);
  return POOL_KINDS.includes(kind) ? withBelow(s, pools) : s;
}
