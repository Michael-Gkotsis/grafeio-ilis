// «Δύο υπηρεσίες την ίδια μέρα» of the «Κανόνες» dialog (unit mode only): when a soldier may get a 2nd duty, and the
//   gap between the two.
// Purpose: `TwoPerDayRules` (nothing outside unit mode) and `restZeroLabel` (the «0 days rest» option text).
// Does NOT: save (the dialog saves the rules) or decide who gets a 2nd duty (core/duty/twoPerDay.ts).
// Owner layer: renderer/features/two-per-day. Why: Michael 13/11; kept out of screens/guard.ts for its size.
// Covering test: test/unit-duties.test.ts.
import type { Rules, Settings } from '../../../../shared/domain';
import { isUnit } from '../../../../shared/mode';
import { Select, type ValueEvent } from '../../../shared/ui';

/** Props of `TwoPerDayRules`. */
export interface TwoPerDayRulesProps {
  st: Settings;
  r: Pick<Rules, 'twoPerDay' | 'twoGap'>;
  /** Sets one rule; `undefined` = the default (not saved). */
  set: (k: 'twoPerDay' | 'twoGap', v: unknown) => void;
}

const MODES = [
  ['never', 'Ποτέ'],
  ['last', 'Μόνο αν δεν υπάρχει άλλος'],
  ['free', 'Όποτε χρειαστεί'],
] as const;

/** «Χωρίς» rest; in unit mode «Καμία: μπορεί και κάθε μέρα». */
export const restZeroLabel = (st: Settings) => (isUnit(st) ? 'Καμία: μπορεί και κάθε μέρα' : 'Χωρίς');

/**
 * The block; default «last» (only when nobody else can) with a gap of 2 hours.
 * @decision Michael 13/11: never in hours that overlap; the auto-fill first gives one duty to everybody.
 */
export function TwoPerDayRules({ st, r, set }: TwoPerDayRulesProps) {
  if (!isUnit(st)) return null;
  const gap = r.twoGap ?? 2;
  return (
    <div className="rl-two2">
      <h4>
        Δύο υπηρεσίες την ίδια μέρα <small className="muted">(μόνο στη Λειτουργία μονάδας)</small>
      </h4>
      {/* biome-ignore lint/a11y/useSemanticElements: same markup as the other chip groups of the dialog */}
      <div className="rl-chips" role="group" aria-label="Δύο υπηρεσίες την ίδια μέρα">
        {MODES.map(([v, l]) => (
          <button
            key={v}
            type="button"
            className="rl-chip"
            aria-pressed={(r.twoPerDay || 'last') === v}
            onClick={() => set('twoPerDay', v === 'last' ? undefined : v)}
          >
            {l}
          </button>
        ))}
      </div>
      <div className="field">
        <label className="field__label" htmlFor="rgap">
          Κενό ανάμεσα στις δύο
        </label>
        <Select
          id="rgap"
          className="ui-input"
          disabled={r.twoPerDay === 'never'}
          value={gap}
          onChange={(e: ValueEvent) => set('twoGap', +e.target.value === 2 ? undefined : +e.target.value)}
        >
          {[...new Set([0, 1, 2, 3, 4, 6, gap])]
            .sort((a, b) => a - b)
            .map((n) => (
              <option key={n} value={n}>
                {n ? 'Τουλάχιστον ' + n + (n === 1 ? ' ώρα' : ' ώρες') : 'Χωρίς κενό (όχι επικάλυψη)'}
              </option>
            ))}
        </Select>
      </div>
      <span className="note">
        Ποτέ σε ώρες που πέφτουν μαζί. Η αυτόματη συμπλήρωση δίνει πρώτα μία σε όλους· 2η παίρνει μόνο όποιος είναι
        πρώτος στη σειρά δικαιοσύνης, με ⚠ στη θέση, στο «Γιατί αυτός;» και στον έλεγχο πριν από το Excel.
      </span>
    </div>
  );
}
