// State of «Φάκελος…» of a form row: the pick and the question about the other papers of the day.
// Purpose: `useFolderAsk`, used by `useForms`.
// Does NOT: decide who differs (sameFolder.ts) or draw the question (ui/sections/FolderAsk.tsx).
// Owner layer: renderer/pages/settings. Why: P-172, Michael 15/12: nothing changes without his yes; split from
//   `useForms` to keep it under the function-size limit.
// Covering test: test/pr227b-same-folder.test.ts.
import { useState } from 'react';
import type { FormBinding, FormKind } from '../../../../shared/sources';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { movedForms, movedHistory, movedText, otherPapers, type PaperNow } from './sameFolder';
import { paperShown } from '../../../shared/lib/sectionRules';
import { formList } from './sourcesView';

type Save = (f: FormKind, b: FormBinding | null, text: string) => Promise<boolean>;

/**
 * @param save the form save of `useForms` (the one paper, as before)
 * @returns `pickDir` (the button), `ask` (the open question or null) and `answerAsk` (true = all papers, false = this one)
 */
export function useFolderAsk(save: Save) {
  const { state, boot, run } = useStore();
  const toast = useToast();
  const [ask, setAsk] = useState<{ form: FormKind; dir: string; papers: PaperNow[] } | null>(null);
  const forms = state.settings.forms || {};
  const saveDir = (f: FormKind, d: string) => save(f, { ...(forms[f] || {}), dir: d }, 'Το έντυπο θα βγαίνει στο ' + d);
  const pickDir = async (f: FormKind) => {
    const d = await window.api.formDir(f);
    if (!d) return;
    const open = formList(state.settings).filter(([k]) => paperShown(state.settings, k));
    const papers = otherPapers(forms, open, f, d, state.settings.outputDir || boot.outputDir);
    if (papers.length) setAsk({ form: f, dir: d, papers });
    else await saveDir(f, d);
  };
  const answerAsk = async (all: boolean) => {
    if (!ask) return;
    const { form, dir, papers } = ask;
    setAsk(null);
    if (!all) {
      await saveDir(form, dir);
      return;
    }
    const n = papers.length + 1;
    const settings = { forms: movedForms(forms, form, papers, dir) };
    const ok = await run({ t: 'setSettings', settings, text: movedHistory(n, dir) }, false);
    if (ok) toast({ text: movedText(n, dir) });
  };
  return { pickDir, ask, answerAsk };
}
