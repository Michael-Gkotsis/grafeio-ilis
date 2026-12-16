// «Έλεγχοι της εφαρμογής»: what the formula really does, in ✓ lines.
//
// Purpose: `FieldChecks` lists the lines of `fieldChecks` (division by 0, how «Όλοι» is made, the units).
// Does NOT: make the lines (model/fieldChecks.ts).
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-own-field-screen.test.ts.
import { Card } from '../../../shared/ui';
import type { FieldPage } from '../model/useFieldPage';

/** The card; nothing before the first trial. */
export function FieldChecks({ f }: { f: FieldPage }) {
  if (f.checks.length === 0) return null;
  return (
    <Card title="Έλεγχοι της εφαρμογής">
      <ul className="an__checks">
        {f.checks.map((c) => (
          <li key={c.text} className={c.ok ? 'an__check' : 'an__check is-bad'}>
            <i className="an__check-i" aria-hidden="true">
              {c.ok ? '✓' : '!'}
            </i>
            {c.text}
          </li>
        ))}
      </ul>
    </Card>
  );
}
