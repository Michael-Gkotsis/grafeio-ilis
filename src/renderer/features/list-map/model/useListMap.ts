// The state and the actions of the dialog «Αντιστοίχιση…» of the lists of another unit.
//
// Purpose: `useListMap` loads the model of the file (main reads it), keeps the choices of the session, runs the trial with the
//   profile the choices would save, and saves the profile (command `adaptTpl`; one for the list, one for the rooms).
// Does NOT: draw anything or read a file (the window API does, in main).
// Owner layer: renderer/features/list-map. Imports shared/ and core only.
// Why: ported from main (#371, src/renderer/screens/listMap.ts). The trial runs the same `adaptTpl` command on a copy of the
//   state in main, so what it shows is what the save would do.
// Covering test: test/unit-lists.test.ts (`listTry`); the dialog is driven by hand.
import { useEffect, useState } from 'react';
import type { ListModel, ListTryRes } from '../../../../core/excel-in/listMap';
import { profilesOf, type ListAdd } from '../../../../core/model/tplStore';
import type { FormKind } from '../../../../shared/sources';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { listReq, saveCommands, type Step } from './listNow';
import { useListEdits } from './useListEdits';

/** The hook of the dialog. `onSaved` runs after a successful save, before the dialog closes. */
export function useListMap(
  form: FormKind,
  file: string | undefined,
  sheet: string | undefined,
  onSaved: (() => void) | undefined,
  onClose: () => void,
) {
  const { state, run, refresh } = useStore();
  const toast = useToast();
  const [model, setModel] = useState<ListModel | null>(null);
  const [err, setErr] = useState('');
  const [step, setStep] = useState<Step>('posts');
  const [trial, setTrial] = useState<ListTryRes | null>(null);
  const ed = useListEdits(() => setTrial(null));
  const { e } = ed;
  const load = async (sh?: string) => {
    try {
      const m = await window.api.listModel(form, file, sh);
      if (!m.ok) setErr(m.error);
      else {
        setErr('');
        setModel(m);
        setStep(m.svc ? 'posts' : 'cols');
      }
    } catch (x) {
      setErr('Δεν διαβάστηκε το αρχείο: ' + (x instanceof Error ? x.message : String(x)));
    }
  };
  useEffect(() => {
    void load(sheet);
  }, []);
  const kind = form === 'outs' ? 'outs' : 'services';
  const prev = profilesOf(state.settings).find((p) => p.kind === kind && p.lst) ?? null;
  const req = () => listReq(file, model, prev, e);
  const runTrial = async () => {
    const r = await window.api.listTry(form, req());
    if ('error' in r) toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
    else setTrial(r);
  };
  const goStep = (s: Step) => {
    setStep(s);
    if (s === 'try' && !trial) void runTrial();
  };
  const save = async () => {
    if (!model) return;
    for (const c of saveCommands(form, state.settings, model, e)) if (!(await run(c))) return;
    await refresh();
    ed.setDirty(false);
    toast({ text: 'Αποθηκεύτηκε. Το έντυπο θα γεμίζει το αρχείο της μονάδας σου.' });
    onSaved?.();
    onClose();
  };
  const pickSheet = (name: string) => {
    ed.reset();
    setTrial(null);
    void load(name);
  };
  return {
    model,
    err,
    e,
    step,
    trial,
    dirty: ed.dirty,
    goStep,
    setPost: ed.setPost,
    setCreate: ed.setCreate,
    setShow: ed.setShow,
    addSvc: (a: ListAdd) => ed.addSvc(a, model?.svc?.adds ?? []),
    dropAdd: (value: string) => ed.dropAdd(value, model?.svc?.adds ?? []),
    skipSvc: ed.skipSvc,
    setCol: ed.setCol,
    setName: ed.setName,
    setFit: ed.setFit,
    setRoom: ed.setRoom,
    save,
    pickSheet,
  };
}
