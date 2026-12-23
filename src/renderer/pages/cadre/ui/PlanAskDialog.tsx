// The question when a new status falls on days that already have one.
// Purpose: `PlanAskDialog` explains the clash (the old status is cut to its other days), shows the ⚠ of the balances, and
//   saves «στη θέση της».
// Does NOT: write anything itself (it calls `onSave`).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadrePlan.ts, Michael 17/11).
// Covering test: test/cadre-leave-screens.test.ts.
import { proposedCadreFree } from '../../../../core/cadre/leaveDays';
import { cadreLeaveNotes } from '../../../../core/cadre/leaveNotes';
import { cadreClash, cadreStatusOf } from '../../../../shared/cadre';
import { daysTxt, leaveOverdraft } from '../../../../shared/cadreBalance';
import { rangeTxt } from '../../../../shared/cadrePlan';
import { dm } from '../../../../shared/dates';
import { rankTxt } from '../../../../shared/ranks';
import { HK } from '../../../../shared/unit';
import { useStore } from '../../../shared/model';
import { Alert, Button, Dialog } from '../../../shared/ui';
import type { PlanAsk } from '../model/usePlanWrite';
import { inText } from '../../../../core/lib/text';
import { cadreShows } from '../model/cadreShows';

/** Props of `PlanAskDialog`. */
export interface PlanAskDialogProps {
  ask: PlanAsk;
  onClose: () => void;
  onSave: (ask: PlanAsk) => void;
}

/** The dialog. */
export function PlanAskDialog({ ask, onClose, onSave }: PlanAskDialogProps) {
  const { state } = useStore();
  const { hkai } = cadreShows(state.settings);
  const { pick } = ask;
  const clash = cadreClash(state, { cid: pick.c.id, from: pick.from, to: pick.to });
  const free = proposedCadreFree(state.settings, ask.kind, pick.from, pick.to);
  const cand = { kind: ask.kind, from: pick.from, to: pick.to, ...(free ? { free } : {}) };
  const over = leaveOverdraft(state, pick.c.id, cand);
  const notes = cadreLeaveNotes(state, pick.c.id, cand);
  const lists = state.settings.lists;
  return (
    <Dialog
      title={'Έχει ήδη κατάσταση: ' + rankTxt(pick.c) + ' ' + pick.c.last}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={() => onSave(ask)}>Αποθήκευση στη θέση της</Button>
        </>
      }
    >
      <Alert tone="warn">
        <span>
          Έχει ήδη{' '}
          {clash
            .map(
              (a) => inText(cadreStatusOf(a, lists).label) + ' ' + dm(a.from) + (a.to !== a.from ? '–' + dm(a.to) : ''),
            )
            .join(', ')}
          . {hkai ? 'Στην ' + HK() + ' μετρά' : 'Μετρά'} μία κατάσταση τη μέρα: η παλιά κόβεται στις {rangeTxt(pick)}{' '}
          και κρατά τις υπόλοιπες μέρες της.
        </span>
      </Alert>
      {over.map((o) => (
        <Alert key={o.name + o.year} tone="warn">
          <span>
            ⚠ {o.name} {o.year}: θα μείνει {daysTxt(o.left)} μέρες (δεν φτάνουν). Αποθηκεύεται κανονικά.
          </span>
        </Alert>
      ))}
      {notes.map((n) => (
        <Alert key={n} tone="warn">
          <span>⚠ {n}</span>
        </Alert>
      ))}
    </Dialog>
  );
}
