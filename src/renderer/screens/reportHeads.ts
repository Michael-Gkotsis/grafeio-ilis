// features/reports · the «Επικεφαλίδα» choice of a report (Michael, 13/11): which designed header the form takes.
// Purpose: `layHead` (the header list and the pictures for the «Θέσεις στο χαρτί…» dialog) and `RepHeadRow` (the
//   select in the form wizard, step 5).
// Does NOT: write the header (main/shared/forms/headWrite.ts does) or design it (Settings › Επικεφαλίδες εγγράφων).
// Owner layer: renderer/screens (htm, like reports.ts). Why: ported from main; kept out of reports.ts, which may only shrink.
// Covering test: test/head-pick.test.ts, test/report-head-images.test.ts.
import { html } from '../ui';
import { Select } from '../select';
import { GoLink } from '../common';
import { TODAY, headsOf } from '../../shared/docHead';
import type { Report } from '../../shared/reports';
import type { Settings } from '../../shared/domain';

/** Props for `LayoutDialog`: this form's header and pictures, and the headers it may pick from. */
export const layHead = (r: Pick<Report, 'hdId' | 'images'>, st: Settings) => ({
  extra: { hdId: r.hdId, images: r.images || [] },
  heads: headsOf(st).map((h) => ({ value: h.id, label: h.name })),
});

/** The «Επικεφαλίδα» select; «Όπως σήμερα» is stored as no id, so old forms come out as before. */
export function RepHeadRow({
  r,
  upd,
  st,
}: {
  r: Pick<Report, 'hdId'>;
  upd: (p: Partial<Report>) => void;
  st: Settings;
}) {
  const heads = headsOf(st);
  const pick = (e: { target: { value: string } }) =>
    upd({ hdId: e.target.value === TODAY ? undefined : e.target.value });
  return html`<div className="rep-opts"><label className="field__label" htmlFor="rep-head">Επικεφαλίδα</label><${Select} id="rep-head" className="ui-select" value=${r.hdId && heads.some((h) => h.id === r.hdId) ? r.hdId : TODAY} onChange=${pick}>${heads.map((h) => html`<option key=${h.id} value=${h.id}>${h.name}</option>`)}<//>
    <span className="note" style=${{ margin: 0 }}>Σχεδιάζεται στις <${GoLink} view="templates" params=${{ tab: 'heads' }}>Ρυθμίσεις › Επικεφαλίδες εγγράφων<//>.</span></div>`;
}
