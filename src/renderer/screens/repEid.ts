// Έντυπα › Επιλογή › «Ειδικότητα»: one button per specialty that somebody has (Michael, 24/11). Kept out of reports.ts for its size.
import { html } from '../ui';
import { useStore } from '../store';
import { eidOptions } from '../../core/reports/eids';
import { isPicked, toggleReligion } from '../../core/reports/religions';
import { isUnit } from '../../shared/mode';
import type { RepPick } from '../../shared/reports';

/** The specialty buttons of the pick step (the cadre in the cadre forms, else the soldiers); nothing when nobody has one. */
export function EidChips({ pk, set, cadre }: { pk: RepPick; set: (x: Partial<RepPick>) => void; cadre: boolean }) {
  const { state } = useStore();
  const opts = eidOptions(cadre ? state.cadreList : state.people, state.settings.lists, pk.eids);
  if (!opts.length) return null;
  return html`<div><span className="field__label">Ειδικότητα <small className="muted">(καμία = όλες)</small></span><div className="rep-chips">${opts.map((g) => html`<button key=${g} type="button" className="ui-chip ui-chip--sm" aria-pressed=${isPicked(pk.eids, g)} onClick=${() => set({ eids: toggleReligion(pk.eids, g) })}>${g}</button>`)}</div></div>`;
}

/** The ΕΚΕ buttons of the pick step: only for soldiers, only in unit mode; judged on the day of the form (Michael 24/11). */
export function EkeChips({ pk, set, on }: { pk: RepPick; set: (x: Partial<RepPick>) => void; on: boolean }) {
  const { state } = useStore();
  if (!on || !isUnit(state.settings)) return null;
  const opts: [RepPick['eke'], string][] = [
    [undefined, 'Όλοι'],
    ['in', 'Μόνο σε ΕΚΕ'],
    ['out', 'Χωρίς ΕΚΕ'],
  ];
  return html`<div data-eke=""><span className="field__label">ΕΚΕ <small className="muted">(κρίνεται για τη μέρα του εντύπου)</small></span><div className="rep-chips">${opts.map(([v, l]) => html`<button key=${l} type="button" className="ui-chip ui-chip--sm" aria-pressed=${pk.eke === v} onClick=${() => set({ eke: v })}>${l}</button>`)}</div></div>`;
}
