// The Σ.Ι. line of the soldier card (tab «Στοιχεία»). Pure; it does NOT read the state.
// Owner layer: renderer/widgets/person-sheet. Test: test/pf1-si-once.test.ts.
import type { SiOf } from '../../../../core/people/si';

/**
 * The Σ.Ι. text the card shows: `si.text` as every other screen shows it, or «—» with no Σ.Ι.
 * Why: `siOf(...).text` already ends with the condition category, so the category is never added again (PF.1).
 */
export const siLine = (si: Pick<SiOf, 'text'> | null): string => (si ? si.text : '—');
