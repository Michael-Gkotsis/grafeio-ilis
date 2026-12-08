// The two short questions of «Υπηρεσία…» in the «Ημερολόγιο μήνα» (main #438, Michael 1/12).
// Purpose: `CalDutyAsks`: «Αλλαγή μέσα στην περίοδο» (a seat of «Ίδια άτομα»: only this day, or to the end of the
//   period) and «Βγάλ' τον από την υπηρεσία;» on a past day (it needs the unlock).
// Does NOT: write (model/useCalDuty.tsx).
// Owner layer: renderer/pages/people. Why: the same question as the Θέσεις (pages/guard StayAskDialog); a page cannot
//   import another page, so it is drawn here with the same words.
// Covering test: test/monthcal-assign.test.ts.
import { useState } from 'react';
import { postBy } from '../../../../core/duty/posts';
import type { ISODate } from '../../../../core/lib/dates';
import { postTxt } from '../../../../core/model/blocks';
import { StayPutConfirm, stayPutNeedsAsk } from '../../../features/stay-put';
import { useStore } from '../../../shared/model';
import { Alert, Button, Dialog } from '../../../shared/ui';
import { dayTxt, nameOf } from '../model/calDutyView';

/** Props of {@link CalDutyAsks}. `onStay(toEnd)`; `onDel()` after the unlock. */
export interface CalDutyAsksProps {
  stay: { k: string; left: number; pid: number; date: ISODate } | null;
  onStay: (toEnd: boolean) => void;
  del: { pid: number; date: ISODate; k: string } | null;
  onDel: () => void;
  onClose: () => void;
}

// «Βγάλ' τον από την υπηρεσία;» on a past day.
function DelAsk({
  del,
  onDel,
  onClose,
}: {
  del: { pid: number; date: ISODate; k: string };
  onDel: () => void;
  onClose: () => void;
}) {
  const { state } = useStore();
  const [unlock, setUnlock] = useState(false);
  const footer = (
    <>
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button variant="destructive" disabled={!unlock} why="Περασμένη μέρα: ξεκλείδωσέ την πρώτα" onClick={onDel}>
        Ναι, βγάλ' τον
      </Button>
    </>
  );
  return (
    <Dialog size="sm" role="alertdialog" title="Βγάλ' τον από την υπηρεσία;" onClose={onClose} footer={footer}>
      <p className="cd__q">
        {nameOf(state, del.pid)}: {postTxt(postBy(state, del.k)!)} {dayTxt(del.date)}
      </p>
      <Alert tone="info">
        <label className="check">
          <input type="checkbox" className="ui-check" checked={unlock} onChange={(e) => setUnlock(e.target.checked)} />
          <span>Περασμένη μέρα: ξεκλείδωσέ την για διόρθωση</span>
        </label>
      </Alert>
    </Dialog>
  );
}

/** The open question, or nothing. */
export function CalDutyAsks({ stay, onStay, del, onDel, onClose }: CalDutyAsksProps) {
  const { state } = useStore();
  const [conf, setConf] = useState(false); // P-196: the names that go out are shown first
  if (del) return <DelAsk del={del} onDel={onDel} onClose={onClose} />;
  if (!stay) return null;
  const post = postBy(state, stay.k);
  const days = post?.stay?.days || 0;
  const close = () => {
    setConf(false);
    onClose();
  };
  const go = (toEnd: boolean) => {
    setConf(false);
    onStay(toEnd);
  };
  if (conf && post)
    return <StayPutConfirm x={post} pid={stay.pid} from={stay.date} onYes={() => go(true)} onNo={close} />;
  const footer = (
    <>
      <Button variant="outline" onClick={close}>
        Άκυρο
      </Button>
      <Button variant="outline" onClick={() => go(false)}>
        Μόνο αυτή τη μέρα
      </Button>
      <Button
        data-autofocus=""
        onClick={() => (post && stayPutNeedsAsk(state, post, stay.date, stay.pid) ? setConf(true) : go(true))}
      >
        Ως το τέλος της περιόδου
      </Button>
    </>
  );
  const left = stay.left + (stay.left === 1 ? ' μέρα' : ' μέρες');
  return (
    <Dialog
      size="sm"
      title="Αλλαγή μέσα στην περίοδο"
      description={'Η υπηρεσία έχει ίδια άτομα για ' + days + ' μέρες. Έμειναν ' + left + ' ως το τέλος της περιόδου.'}
      onClose={close}
      footer={footer}
    >
      <p className="cd__q">
        «Ως το τέλος» βάζει τον ίδιο στη θέση όλες τις επόμενες μέρες της περιόδου, όποιος κι αν είναι εκεί. Πρώτα
        δείχνει ποιοι βγαίνουν. Δεν μπαίνει τις μέρες που λείπει ή έχει άλλη θέση.
      </p>
    </Dialog>
  );
}
