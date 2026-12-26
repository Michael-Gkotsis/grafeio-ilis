// Step 3 «Μονάδα»: Ίλη or Λόχος, and the box that says what changes.
//
// Purpose: `StepKind` (the kinds the app has: `ili`, `lochos`, `pyr` with a «νέο» badge, PB.2b).
// Does NOT: offer «Άλλο…» (the user writes his own words later). The words change only at «Τέλος», by the command `firstSetup`.
// Owner layer: renderer/features/first-start. Why: PB.1a, mockup A3.
// Covering test: test/pb1-first-start-ui.test.ts.
import { UNIT_KINDS } from '../../../../core/model/unit';
import { fnShown, sideShown } from '../../../shared/lib/functions';
import { shownOf } from '../model/draft';
import { kindBox, kindBoxTitle, paperCode } from '../model/texts';
import type { WizardModel } from '../model/useWizard';
import { Tile } from './Tile';

/** The kind choice. */
export function StepKind({ m }: { m: WizardModel }) {
  const hkai = fnShown(shownOf(m.d), 'hkai');
  return (
    <div className="fs-step">
      <div className="fs-tiles fs-tiles--3">
        {UNIT_KINDS.map((k) => (
          <Tile
            key={k.id}
            title={k.label}
            tag={hkai ? paperCode(k.id) : undefined}
            badge={k.id === 'pyr' ? 'νέο' : undefined}
            on={m.d.kindPicked && m.d.kind === k.id}
            onPick={() => m.setKind(k.id)}
          />
        ))}
      </div>
      {m.d.kindPicked && (
        <div className="fs-card">
          <h3 className="fs-card__title">{kindBoxTitle(m.d.kind)}</h3>
          <dl className="fs-kv">
            {kindBox(m.d.kind, hkai, sideShown(shownOf(m.d), 'c')).map((r) => (
              <div key={r.label} className="fs-kv__row">
                <dt>{r.label}</dt>
                <dd>{r.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
