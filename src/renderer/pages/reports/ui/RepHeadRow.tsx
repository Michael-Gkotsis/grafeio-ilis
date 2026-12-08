// Έντυπα › the «Επικεφαλίδα» choice of a form (Michael, 13/11): which designed header the form takes.
// Purpose: `layHead` (the header list and the pictures for the «Θέσεις στο χαρτί…» dialog) and `RepHeadRow` (the
//   select in the form wizard, last step).
// Does NOT: write the header (main/shared/forms/headWrite.ts does) or design it (Ρυθμίσεις › Επικεφαλίδες εγγράφων).
// Owner layer: renderer/pages/reports. Why: moved from screens/reportHeads.ts; htm became TSX with the same markup.
// Covering test: test/head-pick.test.ts, test/report-head-images.test.ts.
import { FOLLOW_DEFAULT, TODAY, headsOf } from '../../../../shared/docHead';
import type { Settings } from '../../../../shared/domain';
import type { Report } from '../../../../shared/reports';
import { GoLink, Select, type ValueEvent } from '../../../shared/ui';

/** Props for `LayoutDialog`: this form's header and pictures, and the headers it may pick from. */
export const layHead = (r: Pick<Report, 'hdId' | 'images'>, st: Settings) => ({
  extra: { hdId: r.hdId, images: r.images || [] },
  heads: withFollow(headsOf(st).map((h) => ({ value: h.id, label: h.name }))),
});

/** The choice «Η ★ των Εντύπων» (`FOLLOW_DEFAULT`) goes right after «Όπως σήμερα». */
const withFollow = (list: { value: string; label: string }[]) => [
  ...list.slice(0, 1),
  { value: FOLLOW_DEFAULT, label: 'Η προεπιλογή των Εντύπων ★' },
  ...list.slice(1),
];

// The link is built before the hint that uses it: test/ux-names.test.ts reads the source text and wants a GoLink,
// never plain «Ρυθμίσεις › …».
const headsLink = () => (
  <GoLink view="templates" params={{ tab: 'heads' }}>
    Ρυθμίσεις › Επικεφαλίδες εγγράφων
  </GoLink>
);

/** Props of `RepHeadRow`: the form, the way to change it and the settings that hold the designed headers. */
export interface RepHeadRowProps {
  r: Pick<Report, 'hdId'>;
  upd: (p: Partial<Report>) => void;
  st: Settings;
}

/** The «Επικεφαλίδα» select; «Όπως σήμερα» is stored as no id, so old forms come out as before; «Η προεπιλογή των Εντύπων ★» is `FOLLOW_DEFAULT`. */
export function RepHeadRow({ r, upd, st }: RepHeadRowProps) {
  const heads = headsOf(st);
  const pick = (e: ValueEvent) => upd({ hdId: e.target.value === TODAY ? undefined : e.target.value });
  return (
    <div className="rep-opts">
      <label className="field__label" htmlFor="rep-head">
        Επικεφαλίδα
      </label>
      <Select
        id="rep-head"
        className="ui-select"
        value={r.hdId && (r.hdId === FOLLOW_DEFAULT || heads.some((h) => h.id === r.hdId)) ? r.hdId : TODAY}
        onChange={pick}
      >
        {withFollow(heads.map((h) => ({ value: h.id, label: h.name }))).map((h) => (
          <option key={h.value} value={h.value}>
            {h.label}
          </option>
        ))}
      </Select>
      <span className="note" style={{ margin: 0 }}>
        {'Σχεδιάζεται στις '}
        {headsLink()}.
      </span>
    </div>
  );
}
