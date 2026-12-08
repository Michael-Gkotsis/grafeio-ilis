// The question before «Ως το τέλος της περιόδου» / «Βάλ' τον για τις N μέρες» changes the names of other men (P-196).
// Purpose: `StayPutConfirm`: lists who goes out on which days («22, 23, 24/01 αντί για ΝΙΚΑΣ Α.»), the days that stay
//   with the reason, and «Άκυρο» / «Άλλαξε N μέρες».
// Does NOT: run the command (the caller does it on «Άλλαξε») or decide when to ask (`stayPutNeedsAsk`).
// Owner layer: renderer/features/stay-put. Why: @decision Michael 7/12 (plan sim-fixes-r3 2e): only the user changes a
//   team, so the app shows the change first.
// Covering test: test/stay-put-view.test.ts (the lines), bench:screens.
import { useMemo } from 'react';
import type { ISODate } from '../../../../core/lib/dates';
import type { Post } from '../../../../core/model/duty';
import { useStore } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import { stayPutLines } from '../model/stayPutView';

/** Props of `StayPutConfirm`. */
export interface StayPutConfirmProps {
  x: Post;
  pid: number;
  /** The day the user chose. */
  from: ISODate;
  onYes: () => void;
  onNo: () => void;
}

/** The question. */
export function StayPutConfirm({ x, pid, from, onYes, onNo }: StayPutConfirmProps) {
  const { state } = useStore();
  const l = useMemo(
    () => stayPutLines(state, x, from, pid),
    [state.guards, state.statuses, state.settings, x, pid, from],
  );
  return (
    <Dialog
      size="sm"
      title="Αλλαγή ονομάτων στην περίοδο"
      description={l.title}
      onClose={onNo}
      footer={
        <>
          <Button variant="outline" onClick={onNo}>
            Άκυρο
          </Button>
          <Button onClick={onYes}>{'Άλλαξε ' + l.n + (l.n === 1 ? ' μέρα' : ' μέρες')}</Button>
        </>
      }
    >
      <ul className="stay-put__list">
        {l.groups.map((g) => (
          <li key={g.days + g.who}>
            <b>{g.days}</b> {g.who}
          </li>
        ))}
        {l.stays.map((t) => (
          <li key={t} className="muted">
            {t}
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
