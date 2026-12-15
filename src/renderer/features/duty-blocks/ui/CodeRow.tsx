// «Κωδικός» of a new service: the field under the name in the step «Όνομα και θέσεις».
// Purpose: `CodeRow` shows the code the service will get (a proposal from its name) and lets the clerk change it.
// Does NOT: check the code (`core/duty/newCode.ts` does) or save it (`addBlock` does).
// Owner layer: renderer/features/duty-blocks. Why: P-016: each new service got «Υ1, Υ2…» and the check grid could not
//   tell two services apart.
// Covering test: test/pr217-new-service.test.ts.
import type { ChangeEvent } from 'react';
import type { BlockFormState } from '../model/useBlockForm';
import { tipProps } from '../../../shared/lib/fieldTips';

/** The field «Κωδικός στον Έλεγχο υπηρεσιών»: empty = the proposal; red text when the code cannot be used. */
export function CodeRow({ form, id }: { form: BlockFormState; id: string }) {
  const { f, set, proposal, codeErr } = form;
  return (
    <div className="field" style={{ maxWidth: '260px' }}>
      <label className="field__label" htmlFor={id + '-code'} {...tipProps('block.code')}>
        Κωδικός στον Έλεγχο υπηρεσιών
      </label>
      <input
        id={id + '-code'}
        className="ui-input"
        placeholder={proposal}
        aria-invalid={codeErr ? true : undefined}
        value={f.code}
        onChange={(e: ChangeEvent<HTMLInputElement>) => set({ code: e.target.value })}
      />
      <span className="field__help">
        {codeErr || 'Κενό = «' + proposal + '». Με πολλές θέσεις ο αριθμός μεγαλώνει (' + proposal + ', …).'}
      </span>
    </div>
  );
}
