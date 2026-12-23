// «Ρυθμίσεις › Λίστες» card: the lists the forms and the Excel drop-downs offer (ranks, specialties…).
// Purpose: `ListsCard` puts the shared list editor on the general lists and says, under it, where the five lists of the
//   statuses went (PA.1, Michael 15/12): Ιατρικά, Είδη ποινής, Είδη άδειας, Καταστάσεις στελεχών, Λόγοι κίνησης.
// Does NOT: hold state or rules (features/list-edit does).
// Owner layer: renderer/pages/settings. Why: a page may not import another page, so the editor lives in a feature.
// Covering test: test/pa1-lists-tab.test.ts, test/screens-settings-guide.test.ts.
import { Fragment } from 'react';
import type { Settings } from '../../../../../core/model/settings';
import { ListEditor, SETTINGS_LISTS, listsRoute } from '../../../../features/list-edit';
import { fnShown, tabShown } from '../../../../shared/lib/functions';
import { joinWords } from '../../../../shared/lib/joinWords';
import { useStore } from '../../../../shared/model';
import { GoLink } from '../../../../shared/ui';

const MOVED_LINKS = [
  ['med', 'Ιατρικά'],
  ['pun', 'Ποινές'],
  ['leave', 'Άδειες'],
  ['kin', 'Κινήσεις'],
] as const;

/** The names of the moved lists whose status page is open; with all five open the sentence reads as before. */
function movedNames(st: Pick<Settings, 'hide'>): string {
  const names = [
    fnShown(st, 'records.med') && 'Ιατρικά',
    fnShown(st, 'records.pun') && 'Είδη ποινής',
    fnShown(st, 'records.leave', 'p') && 'Είδη άδειας',
    fnShown(st, 'cadre') && fnShown(st, 'records.leave') && 'Καταστάσεις στελεχών',
    fnShown(st, 'records.kin') && 'Λόγοι κίνησης',
  ];
  return joinWords(names, 'και');
}

/** The «Λίστες» card of «Ρυθμίσεις», and the grey line that points to the new place of the five status lists. */
export function ListsCard() {
  const { state } = useStore();
  const names = movedNames(state.settings);
  const links = MOVED_LINKS.filter(([kind]) => tabShown(state.settings, 'records', kind));
  return (
    <>
      <ListEditor ids={SETTINGS_LISTS} />
      {names && (
        <p className="note" data-lists-moved="">
          {names} είναι τώρα στη σελίδα κάθε κατάστασης › Λίστες.
          {links.map(([kind, label]) => (
            <Fragment key={kind}>
              {' '}
              <GoLink view="records" params={listsRoute(kind).params}>
                {label} ›
              </GoLink>
            </Fragment>
          ))}
        </p>
      )}
    </>
  );
}
