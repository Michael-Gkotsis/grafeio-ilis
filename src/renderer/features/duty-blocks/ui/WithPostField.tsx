// The check box «Μπαίνουν αυτόματα και όσοι έχουν πόστο» of Λ/Υ and Δ/Υ.
//
// Purpose: `WithPostField` shows it under «Ποιοι την κάνουν» in «Βασικά».
// Does NOT: save (the dialog runs `editBlock` with `withPost`) or judge who may take the service
//   (core/model/blocks.ts `postHolderOut`).
// Owner layer: renderer/features/duty-blocks. Why: BlockForm.tsx is near its size limit.
// Covering test: test/ly-dy-screens.test.ts.
import type { ChangeEvent } from 'react';
import { tipProps } from '../../../shared/lib/fieldTips';
import type { BlockFormState } from '../model/useBlockForm';

/** Nothing is drawn for another service, nor for «Μόνο στελέχη» (a post is a soldier's). */
export function WithPostField({ form }: { form: BlockFormState }) {
  const { b, f, set } = form;
  if (b?.kind !== 'ly' || f.who === 'cadre') return null;
  return (
    <div className="field" style={{ marginBottom: '12px' }}>
      <label className="rule">
        <input
          type="checkbox"
          className="ui-check"
          checked={f.withPost}
          onChange={(e: ChangeEvent<HTMLInputElement>) => set({ withPost: e.target.checked })}
        />
        <span>
          <b {...tipProps('block.withPost')}>Μπαίνουν αυτόματα και όσοι έχουν πόστο</b>
          <small>Κλειστό: όποιος έχει πόστο μπαίνει μόνο με το χέρι.</small>
        </span>
      </label>
    </div>
  );
}
