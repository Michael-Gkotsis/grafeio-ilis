// Έντυπα: the small dialogs of the list. «Επικεφαλίδα την επόμενη φορά» of a form, and the question before a form or a
// file is deleted.
// Purpose: `headDialog`, `delDialog`, plain functions called as `{headDialog(m)}`.
// Does NOT: delete anything itself (`del` / `delTpl` of model/useReportsList.ts, with their «Αναίρεση») or keep the
//   picked header (`hids` of the same model, only for the next output).
// Owner layer: renderer/pages/reports. Why: the header picker of a row and the ✕ of a row moved into «Περισσότερα ▾»
//   (Έντυπα redesign, plan section 5; UX v2 rule R15: a named question says what goes, what stays and how to get it
//   back).
// Covering test: test/reports-list.test.ts.
import { isShown } from '../../../shared/lib/shown';
import { HK } from '../../../../shared/unit';
import { HeadPick } from '../../../entities/doc-head';
import { Button, Dialog } from '../../../shared/ui';
import { staleAskText } from '../model/staleOwn';
import type { ReportsList } from '../model/useReportsList';

/** «Επικεφαλίδα την επόμενη φορά: <form>»: the picker every export uses, for the next output of this form only. */
export function headDialog({ headFor, setHeadFor, hids, setHids }: ReportsList) {
  if (!headFor) return null;
  const r = headFor;
  return (
    <Dialog
      title={'Επικεφαλίδα την επόμενη φορά: ' + r.name}
      description="Ισχύει μόνο για την επόμενη φορά που θα βγει αυτό το έντυπο. Μετά ισχύει ξανά η αρχική (★)."
      onClose={() => setHeadFor(null)}
      footer={
        <Button data-autofocus="" onClick={() => setHeadFor(null)}>
          Εντάξει
        </Button>
      }
    >
      <HeadPick
        form="reports"
        own={r.hdId}
        value={hids[r.id]}
        onChange={(v) => setHids((h) => ({ ...h, [r.id]: v }))}
        id={'hp-' + r.id}
      />
    </Dialog>
  );
}

/** «Να σβηστεί το έντυπο …;» / «Να σβηστεί το αρχείο …;»: what goes, what stays, and that «Αναίρεση» brings it back. */
export function delDialog({ delAsk, setDelAsk, del, delTpl, state }: ReportsList) {
  if (!delAsk) return null;
  const isForm = 'r' in delAsk;
  const name = isForm ? delAsk.r.name : delAsk.t.name;
  const yes = () => {
    setDelAsk(null);
    if (isForm) del(delAsk.r);
    else delTpl(delAsk.t);
  };
  return (
    <Dialog
      role="alertdialog"
      title={(isForm ? 'Να σβηστεί το έντυπο «' : 'Να σβηστεί το αρχείο «') + name + '»;'}
      onClose={() => setDelAsk(null)}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={() => setDelAsk(null)}>
            Όχι
          </Button>
          <Button variant="destructive" onClick={yes}>
            {isForm ? 'Ναι, σβήσε το έντυπο' : 'Ναι, σβήσε το αρχείο'}
          </Button>
        </>
      }
    >
      <p className="replist-ask">
        {isForm
          ? 'Φεύγει από τη λίστα «Τα έντυπά μου». Τα αρχεία που έχει ήδη βγάλει μένουν στον φάκελό τους.'
          : 'Φεύγει από τη λίστα «Τα Excel που έφερα». Το δικό σου αρχείο στον υπολογιστή δεν αλλάζει.'}{' '}
        Μπορείς να το πάρεις πίσω αμέσως μετά με «Αναίρεση».
      </p>
      {isForm && state.settings.hkaiOwn === delAsk.r.id && isShown(state.settings, 'hkai') && (
        <p className="replist-ask">{'Η ' + HK() + ' θα βγαίνει ξανά με το έντυπο της εφαρμογής.'}</p>
      )}
    </Dialog>
  );
}

/** «Να πάρουν τα τωρινά;»: lists the forms with an old signature or header; «Αναίρεση» brings the old ones back. */
export function staleDialog({ staleAsk, setStaleAsk, staleReset, state }: ReportsList) {
  if (!staleAsk) return null;
  const list = staleAsk;
  const yes = () => {
    setStaleAsk(null);
    void staleReset(list);
  };
  return (
    <Dialog
      role="alertdialog"
      title={'Να πάρουν τα τωρινά ' + list.length + (list.length === 1 ? ' έντυπο;' : ' έντυπα;')}
      onClose={() => setStaleAsk(null)}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={() => setStaleAsk(null)}>
            Όχι
          </Button>
          <Button onClick={yes}>Ναι, βάλε τα τωρινά</Button>
        </>
      }
    >
      <p className="replist-ask">
        Παίρνουν τις υπογραφές από τις Ρυθμίσεις και την επικεφαλίδα που ισχύει τώρα. Μπορείς να τα πάρεις πίσω αμέσως
        μετά με «Αναίρεση».
      </p>
      <ul className="replist-ask">
        {staleAskText(list, state.settings).map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </Dialog>
  );
}
