// The question of the «Ημερολόγιο μήνα» (main #434): «Βγάλ' τον από την υπηρεσία;» when the span has duties, and the
// reason of an exception from duties.
// Purpose: `CalAskDialog`: the seats he leaves (they stay empty; «Βάλε τον επόμενο» comes after) and the reason field.
// Does NOT: write (it calls `onSave`; model/useMonthCal.tsx writes).
// Owner layer: renderer/pages/people. Why: ported from main #434 in the rewrite design (shared Dialog, Alert, Button).
// Covering test: test/month-cal-7a.test.ts.
import { useMemo, useState } from 'react';
import { rangeTxt } from '../../../../core/cadre/plan';
import { allPosts } from '../../../../core/duty/posts';
import { dm } from '../../../../core/lib/dates';
import { postTxt } from '../../../../core/model/blocks';
import { rkShort } from '../../../entities/person';
import { useStore } from '../../../shared/model';
import { Alert, Button, Dialog } from '../../../shared/ui';
import { KIND_TXT, type CalAsk } from '../model/useMonthCal';

/** Props of {@link CalAskDialog}. `onSave(why)` writes with the reason the user typed. */
export interface CalAskDialogProps {
  ask: CalAsk;
  onClose: () => void;
  onSave: (why: string) => void;
}

/** The dialog. */
export function CalAskDialog({ ask, onClose, onSave }: CalAskDialogProps) {
  const { state } = useStore();
  const [why, setWhy] = useState('');
  const posts = useMemo(() => new Map(allPosts(state.settings).map((x) => [x.k, x])), [state.settings]);
  const who = rkShort(ask.pick.p);
  const busy = ask.seats.length > 0;
  const title =
    ask.kind === 'skip' ? 'Εξαίρεση από υπηρεσίες: ' + who : busy ? "Βγάλ' τον από την υπηρεσία;" : KIND_TXT[ask.kind];
  const footer = (
    <>
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button data-autofocus="" onClick={() => onSave(why)}>
        {busy ? "Ναι, βγάλ' τον" : 'Αποθήκευση'}
      </Button>
    </>
  );
  return (
    <Dialog title={title} onClose={onClose} footer={footer}>
      {busy && (
        <>
          <Alert tone="warn">
            <span>
              Ο {who} έχει υπηρεσία στις {rangeTxt(ask.pick)}. Αν συνεχίσεις, βγαίνει από αυτές και οι θέσεις μένουν
              κενές. Μετά μπορείς να βάλεις τον επόμενο στη σειρά.
            </span>
          </Alert>
          <ul className="cal-ask__seats">
            {ask.seats.map((x) => {
              const post = posts.get(x.k);
              return (
                <li key={x.date + x.k}>
                  {dm(x.date)}: {post ? postTxt(post) : x.k}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {ask.kind === 'skip' && (
        <div className="field cal-ask__why">
          <label className="field__label" htmlFor="cal-why">
            Αιτία (προαιρετικά)
          </label>
          <input id="cal-why" className="ui-input" value={why} onChange={(e) => setWhy(e.target.value)} />
        </div>
      )}
    </Dialog>
  );
}
