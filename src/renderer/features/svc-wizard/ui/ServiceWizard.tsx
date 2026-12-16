// The wizard «Οδηγός υπηρεσιών»: a full-window dialog with a line of 3 stages (mockups A16-A21).
//
// Purpose: `ServiceWizard` draws the line «Σετ · Υπηρεσίες · Έντυπο και έλεγχος», the open stage and the buttons. Nothing is saved
//   before «Τέλος: αποθήκευση» (ONE command `addServices` = one «Αναίρεση»); «×» or Esc closes it with nothing saved.
// Does NOT: edit a service itself (the page gives the editor in `editor`: a feature may not import another feature), decide
//   when it opens (the route parameter `svcwiz` of the page «Υπηρεσίες») or put the set in force.
// Owner layer: renderer/features/svc-wizard. Why: PB.3a (Michael 15/12, mockups A16-A21). Loaded on demand by the page.
// Covering test: test/pb3-svc-wizard-ui.test.ts.
import type { ComponentType } from 'react';
import { cx } from '../../../shared/lib/cx';
import { Button, Dialog, Why } from '../../../shared/ui';
import { STAGES } from '../model/draft';
import { useWizard, type WizardModel } from '../model/useWizard';
import { StageCheck, StageDone } from './StageCheck';
import { StageServices, type EditorProps } from './StageServices';
import { StageSet } from './StageSet';

/** The line of the 3 stages: the reached ones can be pressed. */
function stageLine(m: WizardModel) {
  return (
    <ol className="sw-stages">
      {STAGES.map(([k, title], i) => (
        <li key={k} className={cx('sw-stages__item', i === m.stage && 'is-on', i < m.stage && 'is-done')}>
          <button
            type="button"
            disabled={i > m.top}
            aria-current={i === m.stage ? 'step' : undefined}
            onClick={() => m.go(i)}
          >
            {i < m.stage ? '✓ ' : i + 1 + ' '}
            {title}
          </button>
        </li>
      ))}
    </ol>
  );
}

/** Props of `ServiceWizard`. */
export interface ServiceWizardProps {
  onClose: () => void;
  /** The editor of ONE service (`ServiceEditor` of features/duty-blocks). */
  editor: ComponentType<EditorProps>;
}

/** The window. */
export function ServiceWizard({ onClose, editor: Editor }: ServiceWizardProps) {
  const m = useWizard();
  if (m.saved) {
    return (
      <Dialog
        title="Οδηγός υπηρεσιών · Έτοιμο"
        size="full"
        dirty={false}
        onClose={onClose}
        footer={<Button onClick={onClose}>Κλείσε</Button>}
      >
        <div className="sw">
          <StageDone saved={m.saved} onClose={onClose} />
        </div>
      </Dialog>
    );
  }
  const last = m.stage === STAGES.length - 1;
  return (
    <Dialog
      title={'Οδηγός υπηρεσιών · ' + STAGES[m.stage][1]}
      size="full"
      dirty={false}
      onClose={onClose}
      footer={
        <>
          {m.stage > 0 && (
            <Button variant="outline" onClick={() => m.go(m.stage - 1)}>
              ‹ Πίσω
            </Button>
          )}
          <span className="sw-foot__sp" />
          <span className="sw-foot__note">Τίποτα δεν αποθηκεύεται πριν το τέλος του οδηγού.</span>
          {last ? (
            <>
              <Why text={m.problem} />
              <Button onClick={m.finish} disabled={m.busy || !!m.problem} why={m.problem || undefined}>
                Τέλος: αποθήκευση
              </Button>
            </>
          ) : m.stage === 0 ? (
            <Button onClick={() => m.go(1)} disabled={!!m.problem} why={m.problem || undefined}>
              Επόμενο: η πρώτη υπηρεσία ›
            </Button>
          ) : null}
        </>
      }
    >
      <div className="sw">
        {stageLine(m)}
        {m.stage === 0 && <StageSet m={m} />}
        {m.stage === 1 && <StageServices m={m} Editor={Editor} />}
        {last && <StageCheck m={m} />}
      </div>
    </Dialog>
  );
}
