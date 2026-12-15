// «Ρυθμίσεις › Λίστες» card: the lists the forms and the Excel drop-downs offer (ranks, specialties…).
// Purpose: `ListsCard` puts the shared list editor on the general lists and says, under it, where the five lists of the
//   statuses went (PA.1, Michael 15/12): Ιατρικά, Είδη ποινής, Είδη άδειας, Καταστάσεις στελεχών, Λόγοι κίνησης.
// Does NOT: hold state or rules (features/list-edit does).
// Owner layer: renderer/pages/settings. Why: a page may not import another page, so the editor lives in a feature.
// Covering test: test/pa1-lists-tab.test.ts, test/screens-settings-guide.test.ts.
import { Fragment } from 'react';
import { ListEditor, SETTINGS_LISTS, listsRoute } from '../../../../features/list-edit';
import { GoLink } from '../../../../shared/ui';

const MOVED_LINKS = [
  ['med', 'Ιατρικά'],
  ['pun', 'Ποινές'],
  ['leave', 'Άδειες'],
  ['kin', 'Κινήσεις'],
] as const;

/** The «Λίστες» card of «Ρυθμίσεις», and the grey line that points to the new place of the five status lists. */
export function ListsCard() {
  return (
    <>
      <ListEditor ids={SETTINGS_LISTS} />
      <p className="note" data-lists-moved="">
        Ιατρικά, Είδη ποινής, Είδη άδειας, Καταστάσεις στελεχών και Λόγοι κίνησης είναι τώρα στη σελίδα κάθε κατάστασης
        › Λίστες.
        {MOVED_LINKS.map(([kind, label]) => (
          <Fragment key={kind}>
            {' '}
            <GoLink view="records" params={listsRoute(kind).params}>
              {label} ›
            </GoLink>
          </Fragment>
        ))}
      </p>
    </>
  );
}
