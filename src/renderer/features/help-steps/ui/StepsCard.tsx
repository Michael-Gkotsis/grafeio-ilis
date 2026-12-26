// The steps card: the steps of one job, at a bottom corner of the window, while the clerk does the job.
// Purpose: `StepsCard` = title, steps and «Σύμπτυξη», «Άλλη πλευρά», «Βοήθεια», «Κλείσε»; a press inside it never
//   closes a window or a menu.
//   The card is at the right, and at the left while a window is open (`WINDOWS`).
// Does NOT: keep the card open or closed (app/HelpStepsProvider.tsx) or save anything.
// Owner layer: renderer/features/help-steps; loaded only when a card opens, so the job texts stay out of the first chunk.
// Why: @decision Michael approved the mockup of «Βοήθεια»: the steps stay on the screen where the job is done.
// Covering test: test/help-screen.test.ts.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { helpRoute } from '../../../guideTopic';
import { HELP_TASKS } from '../../../help';
import { hkText, jobSteps } from '../../../help/view';
import { cx } from '../../../shared/lib/cx';
import { isShown } from '../../../shared/lib/shown';
import { useNav, useStore } from '../../../shared/model';
import { Button, useToast } from '../../../shared/ui';
import { StepList } from './StepList';

/** Props of `StepsCard`. */
export interface StepsCardProps {
  taskId: string;
  folded: boolean;
  onFold: () => void;
  onClose: () => void;
}

/**
 * A press inside the card must not reach the rules «a press outside closes this» of the menus, lists and windows: they
 * listen on the document, so it stops at the window before them. A press on a button also keeps the cursor where it was.
 */
function useKeepOpen() {
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    const press = (e: Event) => {
      const target = e.target as Element;
      if (!card.current?.contains(target)) return;
      e.stopPropagation();
      if (target.closest?.('button')) e.preventDefault();
    };
    window.addEventListener('mousedown', press, true);
    return () => window.removeEventListener('mousedown', press, true);
  }, []);
  return card;
}

/** The windows whose buttons are at the right: a dialog, the card of a person, the page of a form. */
const WINDOWS = '.ui-overlay, .ui-sheet, .rep-page';

/** True while one of `WINDOWS` is open: the card then starts at the left, so it does not cover the button of the step. */
function useWindowOpen(): boolean {
  const [open, setOpen] = useState(() => !!document.querySelector(WINDOWS));
  useEffect(() => {
    const watch = new MutationObserver(() => setOpen(!!document.querySelector(WINDOWS)));
    watch.observe(document.body, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, []);
  return open;
}

/** The card, in a portal on `document.body`, above the windows and below the menus. */
export function StepsCard({ taskId, folded, onFold, onClose }: StepsCardProps) {
  const windowOpen = useWindowOpen();
  // «Άλλη πλευρά» holds until a window opens or closes
  const [moved, setMoved] = useState<boolean | null>(null);
  const left = moved === windowOpen ? !windowOpen : windowOpen;
  const card = useKeepOpen();
  const nav = useNav();
  const toast = useToast();
  const { state } = useStore();
  const task = HELP_TASKS.get(taskId);
  if (!task) return null;
  const toHelp = () => {
    // another screen would drop what is typed in an open window
    if (document.querySelector('.ui-overlay')) toast({ title: 'Κλείσε πρώτα το ανοιχτό παράθυρο.' });
    else nav.go('guide', helpRoute({ task: task.id }));
  };
  return createPortal(
    <aside ref={card} className={cx('helpcard', left && 'helpcard--left')} aria-label="Βήματα">
      <h2 className="helpcard__title">{hkText(task.title)}</h2>
      {!folded && <StepList steps={jobSteps(task.body).steps} />}
      <div className="helpcard__row">
        <Button variant="outline" size="sm" aria-expanded={!folded} onClick={onFold}>
          {folded ? 'Δείξε τα βήματα' : 'Σύμπτυξη'}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setMoved(moved === windowOpen ? null : windowOpen)}>
          Άλλη πλευρά
        </Button>
        {isShown(state.settings, 'guide') && (
          <Button variant="ghost" size="sm" onClick={toHelp}>
            Βοήθεια
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={onClose}>
          Κλείσε
        </Button>
      </div>
    </aside>,
    document.body,
  );
}
