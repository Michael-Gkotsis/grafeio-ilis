// Έντυπα › Επιλογή › «Θρήσκευμα»: one button per religion that somebody has (Michael, 18/11). Kept out of reports.ts for its size.
import { html } from '../ui';
import { useStore } from '../store';
import { isPicked, religionOptions, toggleReligion } from '../../core/reports/religions';
import type { RepPick } from '../../shared/reports';

/** The religion buttons of the pick step; nothing when nobody has a religion declared. */
export function ReligionChips({ pk, set }: { pk: RepPick; set: (x: Partial<RepPick>) => void }) {
  const { state } = useStore();
  const opts = religionOptions(state.people, state.settings.lists, pk.religions);
  if (!opts.length) return null;
  return html`<div><span className="field__label">Θρήσκευμα <small className="muted">(κανένα = όλα)</small></span><div className="rep-chips">${opts.map((g) => html`<button key=${g} type="button" className="ui-chip ui-chip--sm" aria-pressed=${isPicked(pk.religions, g)} onClick=${() => set({ religions: toggleReligion(pk.religions, g) })}>${g}</button>`)}</div></div>`;
}
