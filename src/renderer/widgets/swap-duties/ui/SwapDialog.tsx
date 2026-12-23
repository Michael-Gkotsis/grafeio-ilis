// The dialog of «Ανταλλαγή υπηρεσιών» (main #436, Michael 1/12, 7b): who goes where, holidays/weekends, rules, and the reason.
// Purpose: `SwapDialog`: with `pick` the user chooses the day and the soldier (Θέσεις); the plan of `swapPlan`; the unlock of
//   a past day and the reason; «Κάνε την ανταλλαγή» calls `onSwap`.
// Does NOT: write (model/useSwapDuties.tsx runs the command) or decide what changes (core/duty/swapDuties.ts).
// Owner layer: renderer/widgets/swap-duties. Why: ported from main #436 in the rewrite design (shared Dialog, Alert, Button).
// Covering test: test/swap-duties-7b.test.ts.
import { useMemo, useState } from 'react';
import { seatMap } from '../../../../core/duty/indexes';
import { swapPlan, type SwapCell, type SwapPlan } from '../../../../core/duty/swapDuties';
import { dm } from '../../../../core/lib/dates';
import { shortName } from '../../../../core/model/person';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { useStore } from '../../../shared/model';
import { Alert, Button, Dialog } from '../../../shared/ui';
import { blockWhy, planLines, seatTxt } from '../model/view';
import { SwapPick } from './SwapPick';

/** Props of {@link SwapDialog}. `first` = the second cell when it is known; `unlocked` = the past day is unlocked already. */
export interface SwapDialogProps {
  a: SwapCell;
  first: SwapCell | null;
  pick: boolean;
  unlocked: boolean;
  onClose: () => void;
  onSwap: (b: SwapCell, why: string, unlock: boolean) => Promise<void>;
}

interface SwapWhyProps {
  plan: SwapPlan;
  why: string;
  setWhy: (v: string) => void;
  unlock: boolean;
  setUnlock: (v: boolean) => void;
}

/** The unlock of a past day and the reason (required when a rule breaks). */
function SwapWhy({ plan, why, setWhy, unlock, setUnlock }: SwapWhyProps) {
  return (
    <div className="swp__why">
      {plan.past.length > 0 && (
        <Alert tone="info">
          <label className="check">
            <input type="checkbox" checked={unlock} onChange={(e) => setUnlock(e.target.checked)} />
            <span>Περασμένη μέρα ({plan.past.map(dm).join(', ')}): ξεκλείδωσέ την για διόρθωση</span>
          </label>
        </Alert>
      )}
      <div className="field">
        <label className="field__label" htmlFor="sw-why">
          {plan.soft.length
            ? 'Λόγος (απαραίτητος, σπάει κανόνας· μπαίνει στο Ιστορικό)'
            : 'Λόγος (προαιρετικά, μπαίνει στο Ιστορικό)'}
        </label>
        <input id="sw-why" className="ui-input" value={why} onChange={(e) => setWhy(e.target.value)} />
      </div>
    </div>
  );
}

/** The dialog. */
export function SwapDialog({ a, first, pick, unlocked, onClose, onSwap }: SwapDialogProps) {
  const { state, today } = useStore();
  const [b, setB] = useState<SwapCell | null>(first);
  const [why, setWhy] = useState('');
  const [unlock, setUnlock] = useState(unlocked);
  const [busy, setBusy] = useState(false);
  const seats = useMemo(() => seatMap(state), [state]);
  const who = (id: number) => {
    const p = seats.get(id);
    return p ? shortName(p) : '?';
  };
  const plan = useMemo(() => (b ? swapPlan(state, a, b, today) : null), [state, a, b, today]);
  const grey = blockWhy(plan, why, unlock);
  const go = async () => {
    if (!b || busy) return;
    setBusy(true);
    try {
      await onSwap(b, why.trim(), unlock);
    } finally {
      setBusy(false);
    }
  };
  const footer = (
    <>
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button data-autofocus="" disabled={!plan || !!plan.hard || !!grey || busy} why={grey} onClick={go}>
        Κάνε την ανταλλαγή
      </Button>
    </>
  );
  return (
    <Dialog title="Ανταλλαγή υπηρεσιών" onClose={onClose} footer={footer}>
      {pick && <SwapPick a={a} b={b} onPick={setB} />}
      {plan?.hard && (
        <Alert tone="bad">
          <span>{plan.hard}</span>
        </Alert>
      )}
      {plan && !plan.hard && (
        <div className="swp">
          <div className="swp__mv">
            {plan.moves.map((m) => (
              <div key={m.pid} className="swp__card">
                <b>{who(m.pid)}</b>
                <span>
                  <small>είχε</small> {seatTxt(m.from)}
                </span>
                <span>
                  <small>παίρνει</small> <b>{seatTxt(m.to)}</b>
                </span>
              </div>
            ))}
          </div>
          <ul className="swp__ls">
            {planLines(plan, who, dutyShows(state.settings)).map((l) => (
              <li key={l.key}>
                <span className={l.ok ? 'swp__ok' : 'swp__w'}>{l.ok ? '✓' : '⚠'}</span> {l.text}
              </li>
            ))}
          </ul>
          <SwapWhy plan={plan} why={why} setWhy={setWhy} unlock={unlock} setUnlock={setUnlock} />
        </div>
      )}
    </Dialog>
  );
}
