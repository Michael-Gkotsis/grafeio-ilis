// What «Δικά μου πεδία» add to the «Δυναμολόγιο»: the menu rows with their dialogs, and the headings of own columns.
//
// Purpose: `ownMenu` (the rows of «⋯»), `heading` (a sortable heading) and `ownCells` (a row's cells).
// Does NOT: filter, sort or choose (model/ and features/own-find).
// Owner layer: renderer/pages/people. Why: kept out of PeopleList.tsx for its size.
// Covering test: test/own-fields-find-ui.test.ts.
import { ownFilterText, isOwnFilter } from '../../../../core/people/ownFilter';
import { ownLine } from '../../../../core/people/ownValues';
import type { Person } from '../../../../shared/domain';
import { OwnColsDialog, OwnFilterSelect, withColsRow } from '../../../features/own-find';
import type { useOwnMenu } from '../../../features/own-fields';
import { Caps, MoreMenu } from '../../../shared/ui';
import type { usePeople } from '../model/usePeople';
import { OWN_COL, ariaSort, nextSort, sortArrow } from '../model/view';

type OwnSection = ReturnType<typeof useOwnMenu>['section'];
type PeopleModel = ReturnType<typeof usePeople>;

/** The section of the own fields in the menu, with «Στήλες…» last when a field exists. */
export const ownMenu = (m: PeopleModel, section: OwnSection) =>
  withColsRow(section, m.own.fields.length, () => m.nav.set({ ownc: '1' }));

/** The window of «Στήλες…» (the other rows open theirs through `useOwnMenu`). */
export function ownDialogs(m: PeopleModel) {
  const { nav, own } = m;
  if (nav.params.ownc !== '1') return null;
  return (
    <OwnColsDialog
      fields={own.fields}
      shown={own.cols.map((f) => f.id)}
      onSave={own.choose}
      onClose={() => nav.set({ ownc: undefined })}
    />
  );
}

/** In a read only view there is no «Προσθήκη», but the columns of this PC can still be chosen. */
export function ownReadMenu(m: PeopleModel) {
  if (!m.own.fields.length) return null;
  const rows = [{ key: 'ownc', label: 'Στήλες…', onClick: () => m.nav.set({ ownc: '1' }) }];
  return <MoreMenu sections={[{ key: 'own', title: 'Η λίστα', rows }]} />;
}

/** The select «Δικά μου πεδία» of the toolbar (nothing while no field has a value). */
export const ownSelect = (m: PeopleModel) => (
  <OwnFilterSelect
    groups={m.ownGroups}
    value={isOwnFilter(m.filter) ? m.filter : ''}
    onChange={(key) => m.setFilter(key || 'all')}
  />
);

/** The tip of a saved list: says when its own field is not there any more (it then matches nobody). */
export function viewTip(m: PeopleModel, filter: string): string {
  const gone = isOwnFilter(filter) && ownFilterText(m.own.fields, filter, 'p') === ownFilterText([], filter, 'p');
  return gone ? 'Αποθηκευμένη λίστα: το πεδίο της δεν υπάρχει πια' : 'Αποθηκευμένη λίστα';
}

/** The own columns as `[key, heading]` for the grid. */
export const ownHeads = (m: PeopleModel): [string, string][] => m.own.cols.map((f) => [OWN_COL + f.id, f.name]);

/** A sortable heading button; the name of an own field is cut with an ellipsis and has a tip. */
export function heading(m: PeopleModel, k: string, label: string) {
  const { sort, nav } = m;
  return (
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: frozen DOM, aria-sort on the heading button as before
    <button key={k} type="button" aria-sort={ariaSort(sort, k)} onClick={() => nav.set({ sort: nextSort(sort, k) })}>
      {k.startsWith(OWN_COL) ? (
        <span data-tip={label}>
          <Caps text={label} />
        </span>
      ) : (
        label
      )}
      {sortArrow(sort, k)}
    </button>
  );
}

/** The texts of the own cells of one soldier, one per line, so the memo row gets a plain string. */
export const ownCells = (m: PeopleModel, p: Person): string | undefined =>
  m.own.cols.length ? m.own.cols.map((f) => ownLine(f, 'p:' + p.id)).join('\n') : undefined;
