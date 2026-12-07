// The real preview of the day's ΦΡΟΥΡΑ in the «Υπηρεσίες» screen: the note with the empty seats and the pages of the file.
// Purpose: `FrouraPv`.
// Does NOT: fill a form (main does: `formPreview`) or hold the state of the screen (model/useGuard.ts).
// Owner layer: renderer/pages/guard. Why: moved from screens/guardPreview.ts (port of main #377) with the screen
//   (Phase 6); same markup and text. The preview is the SAME file the export writes (@decision Michael 24/11).
// Covering test: test/real-preview.test.ts, test/screens-main.test.ts.
import type { AppState } from '../../../../shared/domain';
import { cx } from '../../../shared/lib/cx';
import { breakPaper } from '../model/breaksView';
import { RealPreview } from '../../../widgets/real-preview';

/** Props of {@link FrouraPv}. */
export interface FrouraPvProps {
  /** The empty seats of the day (their labels go into the note). */
  empty: { label: string }[];
  /** Full seats that break a rule (core/duty/ruleBreaks.ts): with no empty seat they replace «✓ Πλήρης». */
  broken?: number;
  fileName: string;
  date: string;
  /** The document header picked for the export («Επικεφαλίδα:»). */
  headId?: string;
  state: AppState;
}

/** The ΦΡΟΥΡΑ of the day: the empty seats (pink on the screen, empty in the Excel too), the file name and the preview. */
export function FrouraPv({ empty, broken = 0, fileName, date, headId, state }: FrouraPvProps) {
  const msg = empty.length
    ? '⚠ ' +
      empty.length +
      (empty.length === 1 ? ' κενή' : ' κενές') +
      ' · ' +
      empty.map((x) => x.label).join(', ') +
      ' (ροζ στην οθόνη, κενές και στο Excel)'
    : broken
      ? breakPaper(broken)
      : '✓ Πλήρης';
  return (
    <div className="guard__pv">
      <p className={cx('note', 'guard__pvinfo', (empty.length || broken) && 'is-warn')} role="status">
        {msg} · {fileName}
      </p>
      <RealPreview req={{ kind: 'froura', date, headId }} watch={state} />
    </div>
  );
}
