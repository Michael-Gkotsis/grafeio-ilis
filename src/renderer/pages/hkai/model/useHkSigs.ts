// The signatures of the ΗΚΑΙ form in the wizard: an unsaved list and the save, the same command as Ρυθμίσεις › Υπογραφές.
//
// Purpose: `useHkSigs` keeps the list being edited and saves it with `setSettings` `{ sigs: { hkai } }`; a changed number
//   of signatures drops the dragged places of the form (`dropSigMoves`), as the settings card does.
// Does NOT: draw anything (ui/wizard/StepHead.tsx) or edit the signatures of another form.
// Owner layer: renderer/pages/hkai. Why: PB.2a; a page may not import pages/settings, so the small save is made here.
// Covering test: test/pb2-hk-wizard-ui.test.ts.
import { useState } from 'react';
import { dropSigMoves } from '../../../../core/forms/layout';
import { sameSigs, sigsClean, sigsSaved, sigsText, type Sig } from '../../../../shared/sigs';
import { HK } from '../../../../shared/unit';
import { usePending } from '../../../shared/lib/pending';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';

/** What `useHkSigs` gives. */
export type HkSigs = ReturnType<typeof useHkSigs>;

/** @returns the list shown `list`, `changed`, `setList`, `save` and `reset` («Όπως ήταν») */
export function useHkSigs() {
  const { state, run } = useStore();
  const toast = useToast();
  const saved = sigsSaved(state.settings, 'hkai');
  const [edit, setEdit] = useState<Sig[] | undefined>();
  const list = edit ?? saved;
  const changed = !sameSigs(list, saved);
  const save = async () => {
    const v = sigsClean(list);
    const lay = state.settings.layout?.hkai;
    const layout = lay && v.length !== saved.length ? { ...state.settings.layout, hkai: dropSigMoves(lay) } : undefined;
    const patch = { sigs: { ...(state.settings.sigs || {}), hkai: v }, ...(layout ? { layout } : {}) };
    const ok = await run({ t: 'setSettings', settings: patch, text: 'υπογραφές ' + HK() + ': ' + sigsText(v) }, false);
    if (ok) {
      setEdit(undefined);
      toast({ text: 'Αποθηκεύτηκαν οι υπογραφές: ' + HK() });
    }
    return !!ok;
  };
  usePending(changed, { label: 'Υπογραφές ' + HK(), save, discard: () => setEdit(undefined) });
  return { list, changed, setList: setEdit, save, reset: () => setEdit(undefined) };
}
