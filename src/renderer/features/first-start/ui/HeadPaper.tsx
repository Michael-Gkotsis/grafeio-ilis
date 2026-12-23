// The small paper of step 4: the header as the typed values write it. A picture only.
//
// Purpose: `HeadPaper` (plain HTML like mockup A4; capitals through `upper`).
// Does NOT: read the saved settings, render a real form or change any output. The real papers are made by the exports.
// Owner layer: renderer/features/first-start. Why: PB.1a; it follows the typed values while the user types.
// Covering test: test/pb1-first-start-ui.test.ts.
import { upper } from '../../../../core/lib/text';
import { fnShown } from '../../../shared/lib/functions';
import { paperCode } from '../model/texts';
import { shownOf, type FirstDraft } from '../model/draft';

/** The paper with the three lines on the left, the place on the right and the signers at the bottom. */
export function HeadPaper({ d }: { d: FirstDraft }) {
  return (
    <figure className="fs-paper">
      <div className="fs-paper__sheet">
        <div className="fs-paper__head">
          <span>
            {d.unit.map((x, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: three fixed header lines, the line number is the identity
              <span key={i} className="fs-paper__line">
                {upper(x) || ' '}
              </span>
            ))}
          </span>
          <span>{upper(d.place)}</span>
        </div>
        <div className="fs-paper__title">
          {fnShown(shownOf(d), 'hkai') ? paperCode(d.kind) + ' ' : ''}
          {upper(d.unitName)}
        </div>
        <div className="fs-paper__lines" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <div className="fs-paper__sig">
          <span>Ο ΛΟΧΙΑΣ {upper(d.sergeant) || '—'}</span>
          <span>Ο ΔΙΟΙΚΗΤΗΣ {upper(d.commander) || '—'}</span>
        </div>
      </div>
      <figcaption className="fs-help">Έτσι βγαίνει το χαρτί με αυτά που γράφεις</figcaption>
    </figure>
  );
}
