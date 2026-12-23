// The small «ΦΕΚ» button next to a rule: it opens the guide page «ΦΕΚ» on the row of that rule.
//
// Purpose: `FekLink`.
// Does NOT: hold the ΦΕΚ names (core/fek) or the page (renderer/guideFek.ts). The look is shared/ui/FekLink.css.
// Owner layer: renderer/shared/model (it reads the route and the store). Why: one link for every screen with a rule.
// @decision Michael 23/12 (proposal 17): in a window with unsaved input, or with the guide closed, it is only the tip.
// Covering test: test/fek-screen.test.ts.
import { fekRule, fekTip } from '../../../core/fek/rules';
import { isShown } from '../lib/shown';
import { useNav } from './nav';
import { useStore } from './store';

/** Props of {@link FekLink}: `id` = a row of `FEK_RULES`; `tipOnly` = never leave the page. */
export interface FekLinkProps {
  id: string;
  tipOnly?: boolean;
}

/** Nothing for an unknown id. */
export function FekLink({ id, tipOnly }: FekLinkProps) {
  const nav = useNav();
  const { state } = useStore();
  const r = fekRule(id);
  if (!r) return null;
  const label = 'ΦΕΚ: ' + r.topic;
  if (tipOnly || !isShown(state.settings, 'guide'))
    return (
      <span className="fek fek--tip" role="note" aria-label={label + '. ' + fekTip(r)} data-tip={fekTip(r)}>
        ΦΕΚ
      </span>
    );
  return (
    <button
      type="button"
      className="fek"
      aria-label={label}
      data-tip={fekTip(r)}
      onClick={() => nav.go('guide', { topic: 'fek', fek: id })}
    >
      ΦΕΚ
    </button>
  );
}
