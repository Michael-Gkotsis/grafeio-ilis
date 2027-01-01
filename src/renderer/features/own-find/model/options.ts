// The choices of «Δικά μου πεδία» for the bars of the month calendars, and the row «Στήλες…» of a list menu (pure).
//
// Purpose: `findOptions` (the groups → the options of a `FindBar` select) and `withColsRow`.
// Does NOT: count (core/people/ownFilter.ts) or draw.
// Owner layer: renderer/features/own-find. Why: both calendars and both lists use the same words.
// Covering test: test/own-fields-find-ui.test.ts.
import type { OwnGroup } from '../../../../core/people/ownFilter';
import type { MoreSection } from '../../../shared/ui';

/** «όλα» first, then each choice under the name of its field, with its count. */
export const findOptions = (groups: OwnGroup[]) => [
  { value: '', label: 'όλα' },
  ...groups.flatMap((g) => g.options.map((o) => ({ value: o.value, label: `${o.label} (${o.n})`, group: g.name }))),
];

/** The section «Η καρτέλα» of a list menu with the row «Στήλες…» after «Δικά μου πεδία…»; no fields = as it was. */
export const withColsRow = (section: MoreSection, fields: number, open: () => void): MoreSection =>
  fields
    ? {
        ...section,
        rows: [
          ...section.rows,
          { key: 'ownc', label: 'Στήλες…', tip: 'Δικά μου πεδία ως στήλες στη λίστα', onClick: open },
        ],
      }
    : section;
