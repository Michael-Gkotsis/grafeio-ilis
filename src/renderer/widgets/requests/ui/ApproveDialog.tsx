// «Έγκριση: …, άδεια …»: asks again before a leave request that needs attention is approved.
// Purpose: `ApproveDialog`, the same messages as the declaration (Λ1, Λ2), the leave-overlap question and
//   «Έγκριση παρ' όλα αυτά» / «Άκυρο».
// Does NOT: approve anything by itself (`onGo` does) or compute the plan (shared/rules.ts `approvalPlan` does).
// Owner layer: renderer/widgets/requests. Why: moved verbatim from screens/other.ts (Phase 6.0).
// Covering test: test/screens-dialogs-forms.test.ts, test/requests.test.ts, test/proanaxorisi-overlap.test.ts.
import { useState } from 'react';
import { dm } from '../../../../shared/dates';
import type { PersonRequest } from '../../../../shared/domain';
import { statusLbl } from '../../../../shared/ranks';
import { personMap, type StatusPlan } from '../../../../shared/rules';
import { HK } from '../../../../shared/unit';
import { RkName, rkShort } from '../../../entities/person';
import { ChangePlanList, OverlapPick, daysRange, newOldOpts } from '../../../entities/status';
import { isAbsence } from '../../../../core/statuses/overlap';
import { useStore } from '../../../shared/model';
import { Alert, Button, Dialog } from '../../../shared/ui';

/** Props of `ApproveDialog`. */
export interface ApproveDialogProps {
  /** The leave request (`r.leave` is set). */
  r: PersonRequest;
  plan: StatusPlan;
  onClose: () => void;
  /** «Έγκριση παρ' όλα αυτά»; `top`: the new leave shows in the grids where it overlaps another. */
  onGo: (top: boolean) => void;
}

export function ApproveDialog({ r, plan, onClose, onGo }: ApproveDialogProps) {
  const { state } = useStore();
  const pm = personMap(state.people);
  const lv = r.leave!;
  const files = plan.files.filter((f) => f.fn.startsWith('Υπηρεσίες'));
  // overlap with another leave: which one the grids show (Michael, 28/11), the new one by default
  const ov = plan.overlaps.filter((o) => isAbsence(o.status));
  const [topNew, setTopNew] = useState(true);
  const mine = lv.type === 'HON' ? 'Τιμητική' : lv.kind || 'Κανονική';
  const oFrom = ov.map((o) => (o.status.from > lv.from ? o.status.from : lv.from)).sort()[0];
  const oTo = ov.map((o) => (o.status.to < lv.to ? o.status.to : lv.to)).sort().reverse()[0];
  return (
    <Dialog
      role="alertdialog"
      title={
        'Έγκριση: ' +
        rkShort(pm.get(r.pid)!) +
        ', άδεια ' +
        (lv.from === lv.to ? dm(lv.from) : dm(lv.from) + '–' + dm(lv.to))
      }
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={() => onGo(ov.length > 0 && topNew)}>Έγκριση παρ' όλα αυτά</Button>
        </>
      }
    >
      {plan.overlaps.length > 0 && (
        <Alert tone="warn">
          <span>
            {plan.overlaps.map((o, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the overlaps have no id; the list never reorders
              <span key={i}>
                {i > 0 && <br />}
                <b>
                  <RkName p={pm.get(o.pid)!} />
                </b>{' '}
                έχει ήδη {statusLbl(o.status, state.settings.lists)} {dm(o.status.from)}–{dm(o.status.to)}. Αν εγκριθεί,
                θα έχει δύο άδειες μαζί· στην {HK()} θα μετρά μόνο η μία.
              </span>
            ))}
          </span>
        </Alert>
      )}
      {ov.length > 0 && (
        <OverlapPick
          range={daysRange(oFrom, oTo)}
          value={topNew ? 'new' : 'old'}
          onChange={(k: string) => setTopNew(k === 'new')}
          opts={newOldOpts(
            mine,
            ov.map((o) => statusLbl(o.status, state.settings.lists)),
          )}
        />
      )}
      {files.length > 0 && <ChangePlanList plan={{ files }} />}
      <span className="note">Με την έγκριση γίνεται άδεια· στην {HK()} μένει μόνο η αίτηση.</span>
    </Dialog>
  );
}
