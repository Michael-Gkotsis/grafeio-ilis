// What «Δικά μου πεδία» add to the list of the στελέχη: the menu rows and their dialogs, the select, the columns.
//
// Purpose: `ownRows` (the section of «⋯»), `ownDialogs`, `ownSelect`, `ownHeadCells` and `ownRowCells`.
// Does NOT: filter, count or choose (model/useCadreOwn.ts, features/own-find).
// Owner layer: renderer/pages/cadre. Why: kept out of CadreScreen.tsx and CadreRow.tsx for their size.
// Covering test: test/own-fields-find-ui.test.ts.
import { isOwnFilter } from '../../../../core/people/ownFilter';
import { ownLine } from '../../../../core/people/ownValues';
import { OwnColsDialog, OwnFilterSelect, withColsRow } from '../../../features/own-find';
import type { useOwnMenu } from '../../../features/own-fields';
import { Caps, MoreMenu } from '../../../shared/ui';
import type { useCadre } from '../model/useCadre';

type OwnSection = ReturnType<typeof useOwnMenu>['section'];
type CadreModel = ReturnType<typeof useCadre>;

/** The section of the own fields in the menu, with «Στήλες…» last when a field exists. */
export const ownRows = (m: CadreModel, section: OwnSection) =>
  withColsRow(section, m.own.fields.length, () => m.nav.set({ ownc: '1' }));

/** The window of «Στήλες…» (the other rows open theirs through `useOwnMenu`). */
export function ownDialogs(m: CadreModel) {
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

/** In a read only view there is no «⋯» of the office, but the columns of this PC can still be chosen. */
export function ownReadMenu(m: CadreModel) {
  if (!m.own.fields.length) return null;
  const rows = [{ key: 'ownc', label: 'Στήλες…', onClick: () => m.nav.set({ ownc: '1' }) }];
  return <MoreMenu sections={[{ key: 'own', title: 'Η λίστα', rows }]} />;
}

/** The select «Δικά μου πεδία» of the toolbar. */
export const ownSelect = (m: CadreModel) => (
  <OwnFilterSelect
    groups={m.own.groups}
    value={isOwnFilter(m.filter) ? m.filter : ''}
    onChange={(key) => m.nav.set({ filter: key || undefined })}
  />
);

/** The headings of the own columns, after «Θέση». */
export const ownHeadCells = (m: CadreModel) =>
  m.own.cols.map((f) => (
    <span key={f.id} data-tip={f.name}>
      <Caps text={f.name} />
    </span>
  ));

/** The own cells of one member, after his «Θέση». */
export const ownRowCells = (m: CadreModel, id: string) =>
  m.own.cols.map((f) => {
    const words = ownLine(f, 'c:' + id);
    return (
      <span key={f.id} data-tip={words || undefined}>
        {words}
      </span>
    );
  });
