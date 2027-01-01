// «⋯» next to «Πίνακας | Γράφημα»: how the view opens, and «Δείξε τη στο Σήμερα».
//
// Purpose: `OpenAs`.
// Does NOT: hold the choice (model/useOpenAs.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-open-as.test.ts.
import { MoreMenu, type MoreSection } from '../../../shared/ui';
import { useOpenAs } from '../model/useOpenAs';
import type { TableviewModel } from '../model/useTableview';
import type { Shown } from '../model/useTable';

/** The menu of the two choices. */
export function OpenAs({ m, shown }: { m: TableviewModel; shown: Shown | null }) {
  const o = useOpenAs(m, shown);
  const sections: MoreSection[] = [
    {
      key: 'open',
      title: 'Η προβολή ανοίγει ως',
      rows: [
        { key: 'table', label: 'Πίνακας', tick: !o.opensChart, onClick: () => o.openAs(false) },
        { key: 'chart', label: 'Γράφημα', tick: o.opensChart, onClick: () => o.openAs(true) },
      ],
    },
    {
      key: 'today',
      rows: o.offersToday
        ? [
            {
              key: 'today',
              label: 'Δείξε τη στο Σήμερα',
              tick: o.onToday,
              disabled: o.full,
              why: 'Στο Σήμερα χωράνε ως 6 προβολές',
              onClick: o.flipToday,
            },
          ]
        : [],
    },
  ];
  // a table with no view has nothing to keep the choice in
  if (!m.view.id) return null;
  return <MoreMenu small className="tvdots" label="⋯" name="Περισσότερα για την προβολή" sections={sections} />;
}
