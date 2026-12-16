// «Πού μπαίνει › Όλα τα χαρτιά»: one press ticks a header, or makes it the first one (★), on every paper.
// Purpose: `tickAll`, `starAll`, `allState` = pure changes of `settings.headUse` made of the one-paper rules
//   `toggleUse` / `setDefault` of core/forms/docHead.ts (so «the last tick stays» and «the star follows» still hold).
// Does NOT: save anything (WhereTab.tsx saves the result in ONE `setSettings`, so one undo) or draw.
// Owner layer: core/forms (pure). Moved from renderer/pages/settings/model by PB.1b so the first-start wizard can use it in the command `firstSetup`. Why: P-040 a, Michael 15/12: 15 papers took 2 presses each.
// Covering test: test/pr33-heads-all.test.ts.
import type { SigForm } from './sigs';
import { headUseOf, setDefault, toggleUse } from './docHead';
import type { Settings } from '../model/settings';

type Heads = Pick<Settings, 'heads' | 'headUse'>;

/** How many of the papers have the header ticked, and how many have it as the first one. */
export interface AllState {
  on: number;
  def: number;
  total: number;
}

/** Counts for the header `id` over `forms`. */
export function allState(st: Heads, forms: SigForm[], id: string): AllState {
  const uses = forms.map((f) => headUseOf(st, f));
  return {
    on: uses.filter((u) => u.on.includes(id)).length,
    def: uses.filter((u) => u.def === id).length,
    total: forms.length,
  };
}

/**
 * Tick the header on every paper; when it is already on every paper, take it off every paper where it is not the last
 * one (a paper keeps at least one header).
 * @returns the new `headUse`
 */
export function tickAll(st: Heads, forms: SigForm[], id: string): Settings['headUse'] {
  const everywhere = allState(st, forms, id).on === forms.length;
  return forms.reduce<Settings['headUse']>((cur, f) => {
    const isOn = headUseOf({ ...st, headUse: cur }, f).on.includes(id);
    return isOn === everywhere ? toggleUse({ ...st, headUse: cur }, f, id) : cur;
  }, st.headUse);
}

/** Make the header the first one (★) on every paper; it is ticked where it was not. */
export function starAll(st: Heads, forms: SigForm[], id: string): Settings['headUse'] {
  return forms.reduce<Settings['headUse']>((cur, f) => {
    const ticked = headUseOf({ ...st, headUse: cur }, f).on.includes(id)
      ? cur
      : toggleUse({ ...st, headUse: cur }, f, id);
    return setDefault({ ...st, headUse: ticked }, f, id);
  }, st.headUse);
}
