// «Πού μπαίνει» of step 5: the papers that take the own header, as ticks (the 4 main ones, «+ N ακόμα» for the rest).
//
// Purpose: `HeadWhere` ticks `draft.headForms`. The same papers and names as the table of «Επικεφαλίδες εγγράφων › Πού μπαίνει».
// Does NOT: save. The command `firstSetup` makes the tick the first header (★) of each paper through `starAll`.
// Owner layer: renderer/features/first-start. Why: PB.1b, mockup A5.
// Covering test: test/pb1-first-start-ui.test.ts.
import { useState } from 'react';
import type { SigForm } from '../../../../core/model/documents';
import { formLabel } from '../../../entities/doc-head';
import { Button } from '../../../shared/ui';
import type { FirstDraft } from '../model/draft';
import { formRows } from '../model/headDraft';
import { paperCode } from '../model/texts';

/** The name of a paper as the table of the settings says it, but the ΗΚΑΙ / ΗΚΑΛ follows the kind chosen in step 3. */
const nameOf = (f: SigForm, d: FirstDraft): string => (f === 'hkai' ? paperCode(d.kind) : formLabel(f));

/** The ticks. */
export function HeadWhere({ d, onToggle }: { d: FirstDraft; onToggle: (f: SigForm) => void }) {
  const [more, setMore] = useState(false);
  const rows = formRows(d);
  const shown = more ? [...rows.main, ...rows.rest] : rows.main;
  return (
    <fieldset className="fs-where">
      <legend className="field__label">Πού μπαίνει</legend>
      <div className="fs-where__list">
        {shown.map((f) => (
          <label key={f} className="fs-where__item">
            <input
              type="checkbox"
              className="ui-check"
              checked={d.headForms.includes(f)}
              onChange={() => onToggle(f)}
            />{' '}
            {nameOf(f, d)}
          </label>
        ))}
        {!more && rows.rest.length > 0 && (
          <Button size="sm" variant="outline" onClick={() => setMore(true)}>
            + {rows.rest.length} ακόμα
          </Button>
        )}
      </div>
      <span className="fs-help">Όσα δεν τσεκάρεις μένουν «Όπως σήμερα».</span>
    </fieldset>
  );
}
