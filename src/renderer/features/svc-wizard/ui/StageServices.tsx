// Stage 2 «Υπηρεσίες» of the wizard «Οδηγός υπηρεσιών» (mockups A17-A20): a loop of services.
//
// Purpose: `StageServices` draws the list of the services made so far (each opens again) and, at its right, the editor of the
//   open one with the three buttons of its last step: «+ Πρόσθεσε κι άλλη υπηρεσία», «Φτιάξε άλλη μία σαν αυτή…» and
//   «Τελείωσα ›». The editor itself comes from the page (`editor`): a feature may not import another feature.
// Does NOT: save (the end of the wizard sends ONE command) or know the fields of a service.
// Owner layer: renderer/features/svc-wizard. Why: PB.3a. Under 1280 px the list folds over the steps (a row of buttons).
// Covering test: test/pb3-svc-wizard-ui.test.ts.
import type { ComponentType, ReactNode } from 'react';
import { phaseName } from '../../../../core/model/settingsAccess';
import { cx } from '../../../shared/lib/cx';
import { Button } from '../../../shared/ui';
import { entryLine, targetOf, type EditorReport } from '../model/draft';
import type { WizardModel } from '../model/useWizard';

/** What the wizard asks of the editor of one service (`ServiceEditor` of features/duty-blocks fits). */
export interface EditorProps {
  phase: string;
  phaseLabel: string;
  initial?: unknown;
  onReport: (r: EditorReport) => void;
  actions?: ReactNode;
}

/** The list at the left: done services with ✓, the open one marked. */
function list(m: WizardModel) {
  const { entries, open, setOpen } = m;
  return (
    <aside className="sw-list" aria-label="Υπηρεσίες του σετ">
      <h3 className="sw-list__title">Υπηρεσίες του σετ</h3>
      <ul className="sw-list__ul">
        {entries.map((e, i) => (
          <li key={e.id}>
            <button
              type="button"
              className={cx('sw-list__item', e.id === open && 'is-on')}
              aria-current={e.id === open ? 'true' : undefined}
              onClick={() => setOpen(e.id)}
            >
              <span className="sw-list__mark">{e.report?.service ? '✓' : i + 1}</span>
              {e.report?.name ? entryLine(e.report) : 'Νέα υπηρεσία'}
            </button>
          </li>
        ))}
      </ul>
      <Button variant="outline" onClick={() => m.add()}>
        + Πρόσθεσε κι άλλη
      </Button>
    </aside>
  );
}

/** The three buttons of the last step of a service. */
function actions(m: WizardModel) {
  const cur = m.entries.find((e) => e.id === m.open);
  const why = cur?.report?.why || (cur?.report?.service ? '' : 'Συμπλήρωσε την υπηρεσία');
  return (
    <div className="sw-actions">
      <Button variant="outline" disabled={!!why} why={why} onClick={() => m.add()}>
        + Πρόσθεσε κι άλλη υπηρεσία
      </Button>
      <Button variant="outline" disabled={!!why} why={why} onClick={() => m.add(cur?.report?.like)}>
        Φτιάξε άλλη μία σαν αυτή…
      </Button>
      <Button disabled={!!why} why={why} onClick={m.toCheck}>
        Τελείωσα ›
      </Button>
    </div>
  );
}

/** Stage 2. */
export function StageServices({ m, Editor }: { m: WizardModel; Editor: ComponentType<EditorProps> }) {
  const cur = m.entries.find((e) => e.id === m.open) ?? m.entries[0];
  const phase = targetOf(m.choice);
  return (
    <div className="sw-svc">
      {list(m)}
      <div className="sw-svc__main">
        <Editor
          key={cur.id}
          phase={phase}
          phaseLabel={m.choice.where === 'current' ? phaseName(m.st, phase) : m.choice.name.trim().toUpperCase()}
          initial={cur.start ?? cur.report?.snap}
          onReport={(r) => m.report(cur.id, r)}
          actions={actions(m)}
        />
      </div>
    </div>
  );
}
