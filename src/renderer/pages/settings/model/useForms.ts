// State of the «Έντυπα: το Excel της μονάδας και ο φάκελος» card: the template dialog and what each row's buttons do.
// Purpose: `useForms`, the hooks of `FormsCard`, in the order the card always called them.
// Does NOT: draw anything (ui/sections/FormsCard.tsx) or hold the rules (model/formsView.ts).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/sources.ts (Phase 6); hook order is unchanged.
// Covering test: test/screens-settings-guide.test.ts, test/screens-dialogs-forms.test.ts.
import { useState } from 'react';
import type { FormInfo } from '../../../../shared/api';
import type { FormBinding, FormKind } from '../../../../shared/sources';
import { usePrintFile, useStore } from '../../../shared/model';
import { useToast, type ToastIn } from '../../../shared/ui';
import { knownSay } from '../../../../core/excel-in/cellMapKnown';
import { formSaveText, pickedBinding } from './formsView';
import { formList } from './sourcesView';

/**
 * Everything `FormsCard` reads and calls.
 * @returns the store `state` and `boot`, the bindings `forms`, `printFile`, the open template dialog `dlg` with
 *   `setDlg`, the open mapping screen `mapDlg` with `setMapDlg`, the open list mapping `listDlg` with `setListDlg` (#371), the open template map `cellDlg` with `setCellDlg`, and the actions `save`, `pickTpl`, `editTpl`, `pickDir` and `saveTemplate` (the dialog's save)
 */
export function useForms() {
  const { state, boot, refresh } = useStore();
  const toast = useToast();
  const printFile = usePrintFile();
  const [dlg, setDlg] = useState<{ form: FormKind; info: FormInfo } | null>(null);
  const [mapDlg, setMapDlg] = useState<{ form: FormKind; file?: string; sheet?: string } | null>(null);
  const [listDlg, setListDlg] = useState<{ form: FormKind; file?: string; sheet?: string } | null>(null);
  const [cellDlg, setCellDlg] = useState<{ form: FormKind; file?: string } | null>(null);
  const forms = state.settings.forms || {};
  const save = async (f: FormKind, b: FormBinding | null, text: string, actions?: ToastIn['actions']) => {
    const r = await window.api.formSave(f, b);
    if (!r.ok) {
      toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
      return false;
    }
    await refresh();
    toast({ text, ...(actions ? { actions } : {}) });
    return true;
  };
  // the unit's file: «Χάρτης…» opens first; an old .xls has no map and keeps the old window
  const pickTpl = async (f: FormKind) => {
    const r = await window.api.formPick(f);
    if (!r) return;
    if (!r.ok) {
      toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
      return;
    }
    if (/\.xls$/i.test(r.file)) {
      setDlg({ form: f, info: r });
      return;
    }
    const b = pickedBinding(f, r, forms[f] || {});
    const label = formList(state.settings).find((x) => x[0] === f)![1];
    const open = () => setCellDlg({ form: f, file: r.file });
    const say = knownSay(r.map ?? null);
    // a file the app knows says so (P-091); a file it does not know goes straight to the map
    const actions = say ? [{ label: 'Χάρτης…', fn: open }] : undefined;
    if (!(await save(f, b, say || formSaveText(label, b), actions))) return;
    if (!say) open();
  };
  const editTpl = async (f: FormKind) => {
    const r = await window.api.formInfo(f);
    if (!r.ok) {
      toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
      return;
    }
    setDlg({ form: f, info: r });
  };
  const pickDir = async (f: FormKind) => {
    const d = await window.api.formDir(f);
    if (d) await save(f, { ...(forms[f] || {}), dir: d }, 'Το έντυπο θα βγαίνει στο ' + d);
  };
  // a unit's own ΗΚΑΙ/ΗΚΑΛ the engine did not understand fully: the mapping screen opens by itself after the save
  const saveTemplate = async (form: FormKind, b: FormBinding) => {
    if (!(await save(form, b, formSaveText(formList(state.settings).find((x) => x[0] === form)![1], b)))) return;
    const a = dlg?.info.adapt;
    setDlg(null);
    if (form === 'hkai' && b.file && a && a.needs && !a.saved) setMapDlg({ form, file: b.file, sheet: b.sheet });
  };
  return {
    state,
    boot,
    forms,
    printFile,
    dlg,
    setDlg,
    mapDlg,
    setMapDlg,
    listDlg,
    setListDlg,
    cellDlg,
    setCellDlg,
    save,
    pickTpl,
    editTpl,
    pickDir,
    saveTemplate,
  };
}
