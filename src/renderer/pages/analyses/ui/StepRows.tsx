// A step as a list of radio rows: a mark, the words, the count at the right, and the reason when a row is off.
//
// Purpose: `StepRows` draws `Choice` rows (model/steps.ts); a press on a row that fits calls `onPick(key)`. A row that does not
//   fit stays in its place, grey, and SAYS WHY at the right (`aria-disabled`, not `disabled`, so the reason is read).
// Does NOT: know what a row means (the step does) or change the question.
// Owner layer: renderer/pages/analyses. Why: one list look for all five steps (mockup b2). The row is a flex line, so no
//   grid child inside the button gets a percent width (Chromium 108 gives it none).
// Covering test: test/analyses-screen.test.ts.
import type { ReactNode } from 'react';
import { cx } from '../../../shared/lib/cx';
import type { Choice } from '../model/steps';

/** The rows of one step; `children` stay under the rows (a field or a button of the step). */
export function StepRows({
  label,
  rows,
  onPick,
  children,
  two,
}: {
  /** Two columns (a long list such as the 16 sources of «Τι μετράς»). */
  two?: boolean;
  label: string;
  rows: Choice[];
  onPick: (key: string) => void;
  children?: ReactNode;
}) {
  return (
    <div className={cx('an__opts', two && 'an__opts--two')} role="radiogroup" aria-label={label}>
      {rows.map((r) => (
        // biome-ignore lint/a11y/useSemanticElements: a radio input cannot hold the count and the reason of a row; the row is a button with role radio
        <button
          key={r.key || '-'}
          type="button"
          role="radio"
          aria-checked={r.on}
          aria-disabled={r.off ? true : undefined}
          className={cx('an__opt', r.on && 'is-on', r.off && 'is-off')}
          onClick={() => !r.off && onPick(r.key)}
        >
          <span className="an__opt-dot" aria-hidden="true" />
          <span className="an__opt-text">{r.label}</span>
          {(r.off ?? r.note) && <small className="an__opt-note">{r.off ?? r.note}</small>}
        </button>
      ))}
      {children}
    </div>
  );
}
