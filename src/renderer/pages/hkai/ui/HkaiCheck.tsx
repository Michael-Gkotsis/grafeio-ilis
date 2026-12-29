// The line of «ΗΚΑΙ» that says whether the numbers of the day add up.
//
// Purpose: `HkaiCheck`: «Δύναμη − Απόντες = Διαθέσιμοι», green or red.
// Does NOT: count (`hkaiCounts` does); the screen of one office puts its button in `actions`.
// Owner layer: renderer/pages/hkai. Why: the screen of one office and the body of a total say the same line.
// Covering test: test/levels-17-readonly.test.ts, test/screens-main.test.ts.
import type { ReactNode } from 'react';
import { NextStep } from '../../../shared/ui';
import { hkaiBalanced, type HkaiDay } from '../model/view';

export function HkaiCheck({ h, actions }: { h: HkaiDay; actions?: ReactNode }) {
  const ok = hkaiBalanced(h);
  return (
    <NextStep
      tone={ok ? 'ok' : 'bad'}
      title={
        ok
          ? 'Οι αριθμοί βγαίνουν σωστά: ' + h.total + ' − ' + h.apo + ' = ' + h.avail
          : 'Οι αριθμοί δεν βγαίνουν: ' + h.total + ' − ' + h.apo + ' ≠ ' + h.avail
      }
      actions={actions}
    />
  );
}
