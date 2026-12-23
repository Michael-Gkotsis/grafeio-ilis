// «Έγκριση: …, άδεια …»: asks again before a leave request that needs attention is approved.
// Purpose: `ApproveDialog`, the same messages as the declaration (Λ1, Λ2), the leave-overlap question and
//   «Έγκριση παρ' όλα αυτά» / «Άκυρο».
// Does NOT: approve anything by itself (`onGo` does) or compute the plan (shared/rules.ts `approvalPlan` does).
// Owner layer: renderer/widgets/requests. Why: moved verbatim from screens/other.ts (Phase 6.0).
// Covering test: test/screens-dialogs-forms.test.ts, test/requests.test.ts, test/proanaxorisi-overlap.test.ts.
import { useState } from 'react';
import { FreeDaysField, gateSays, LeaveLines, OverOkDialog } from '../../../entities/leave-limit';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { useApproveGate } from '../model/useApproveGate';
import { useFreeDays } from '../model/useFreeDays';
import { dm } from '../../../../shared/dates';
import type { PersonRequest } from '../../../../shared/domain';
import { statusLbl } from '../../../../shared/ranks';
import { personMap, type StatusPlan } from '../../../../shared/rules';
import { HK } from '../../../../shared/unit';
import { RkName, rkShort } from '../../../entities/person';
import { ChangePlanList, OverlapPick, daysRange, newOldOpts } from '../../../entities/status';
import { isAbsence } from '../../../../core/statuses/overlap';
import { normTime } from '../../../../core/lib/time';
import { useStore } from '../../../shared/model';
import { Alert, Button, Dialog } from '../../../shared/ui';

/** Props of `ApproveDialog`. */
export interface ApproveDialogProps {
  /** The leave request (`r.leave` is set). */
  r: PersonRequest;
  plan: StatusPlan;
  onClose: () => void;
  /** «Έγκριση παρ' όλα αυτά»; `top`: the new leave shows in the grids where it overlaps another; `fromTime`: the departure hour asked (Q1). */
  onGo: (top: boolean, fromTime?: string, free?: number) => void;
  /** PR 2.19 (Q1, P-117): the request has no departure hour; this is the usual one, written in the field. Missing = not asked. */
  hour?: string;
  /** The plan has something to confirm (overlap, empty seats, days in the past): the button says «Έγκριση παρ' όλα αυτά». */
  needsOk?: boolean;
}

/** The first and the last day the new leave shares with the old ones. */
function overlapDays(lv: { from: string; to: string }, ov: { status: { from: string; to: string } }[]) {
  const from = ov.map((o) => (o.status.from > lv.from ? o.status.from : lv.from)).sort()[0];
  const to = ov
    .map((o) => (o.status.to < lv.to ? o.status.to : lv.to))
    .sort()
    .reverse()[0];
  return [from, to] as const;
}

/** «05/01» or «05/01–09/01». */
const daysOf = (lv: { from: string; to: string }) => (lv.from === lv.to ? dm(lv.from) : dm(lv.from) + '–' + dm(lv.to));

/** The duty papers the approval changes; none while «Υπηρεσίες» is closed. */
const dutyFiles = (plan: StatusPlan, guard: boolean) =>
  guard ? plan.files.filter((f) => f.fn.startsWith('Υπηρεσίες')) : [];

export function ApproveDialog({ r, plan, onClose, onGo, hour, needsOk = true }: ApproveDialogProps) {
  const { state } = useStore();
  const lv = r.leave!;
  const { field: freeField, free } = useFreeDays(r);
  const { gate, stop, permit, setPermit } = useApproveGate(r, free);
  const pm = personMap(state.people);
  const { guard, hkai } = dutyShows(state.settings);
  const files = dutyFiles(plan, guard);
  // overlap with another leave: which one the grids show (Michael, 28/11), the new one by default
  const ov = plan.overlaps.filter((o) => isAbsence(o.status));
  const [topNew, setTopNew] = useState(true);
  const [hh, setHh] = useState(hour || '');
  const hhOk = !hour || !hh.trim() || !!normTime(hh);
  const mine = lv.type === 'HON' ? 'Τιμητική' : lv.kind || 'Κανονική';
  const [oFrom, oTo] = overlapDays(lv, ov);
  return (
    <Dialog
      role="alertdialog"
      title={'Έγκριση: ' + rkShort(pm.get(r.pid)!) + ', άδεια ' + daysOf(lv)}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={onClose}>
            Άκυρο
          </Button>
          <Button
            disabled={!hhOk || !!stop}
            why={stop || 'Η ώρα δεν διαβάζεται'}
            onClick={() => onGo(ov.length > 0 && topNew, hour ? normTime(hh) || undefined : undefined, free)}
          >
            {needsOk || (!stop && gate && gateSays(gate)) ? "Έγκριση παρ' όλα αυτά" : 'Έγκριση'}
          </Button>
        </>
      }
    >
      {hour != null && <HourField value={hh} onChange={setHh} guard={guard} />}
      {freeField && <FreeDaysField id="ap-free" {...freeField} />}
      {gate && <LeaveLines gate={gate} onPermit={setPermit} />}
      {permit !== null && <OverOkDialog pid={permit} onClose={() => setPermit(null)} />}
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
                θα έχει δύο άδειες μαζί{hkai ? '· στην ' + HK() + ' θα μετρά μόνο η μία' : ''}.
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
      <span className="note">
        {hkai
          ? 'Με την έγκριση γίνεται άδεια· στην ' + HK() + ' μένει μόνο η αίτηση.'
          : 'Με την έγκριση γίνεται άδεια.'}
      </span>
    </Dialog>
  );
}

/** «Ώρα αναχώρησης» of the approval (PR 2.19, Q1): the usual hour is written in; empty = no hour. */
function HourField({ value, onChange, guard }: { value: string; onChange: (v: string) => void; guard: boolean }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor="ap-hour">
        Ώρα αναχώρησης
      </label>
      <input
        id="ap-hour"
        className="ui-input"
        value={value}
        placeholder="π.χ. 14:00"
        onChange={(e) => onChange(e.target.value)}
      />
      <span className="note">
        {guard && 'Χωρίς ώρα, ο έλεγχος «όχι υπηρεσία πριν από άδεια» δεν δουλεύει. '}
        Άφησέ την κενή μόνο αν δεν ξέρεις πότε φεύγει.
      </span>
    </div>
  );
}
