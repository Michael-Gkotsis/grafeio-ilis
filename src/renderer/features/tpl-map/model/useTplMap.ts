// The state and the actions of the mapping dialog «Πρότυπο μονάδας».
//
// Purpose: `useTplMap` loads the model of the file, holds the choices of the user (and what «Δημιουργία» made), runs the
//   trial fill, saves the mapping and writes the copy with the formulas back; it returns what `TplMapBody` shows.
// Does NOT: draw anything or read a file (main reads it, through window.api).
// Owner layer: renderer/features/tpl-map. Imports shared/ and core only.
// Why: ported from main (#349–#351, src/renderer/screens/tplMap.ts). Every change of a choice clears the trial, so the
//   trial table is never older than the choices.
// Covering test: test/tpl-map-screen.test.ts (the body); the dialog is driven by hand.
import { useEffect, useMemo, useState } from 'react';
import { duplicates, type Choices, type ModelRes, type TplReq, type TryRes } from '../../../../core/excel-in/tplMap';
import type { FormKind } from '../../../../shared/sources';
import { useStore } from '../../../shared/model';
import { fileWhere } from '../../../shared/lib/folderTail';
import { useToast } from '../../../shared/ui';
import type { BodyProps } from '../ui/TplMapBody';
import type { Step } from './tplNow';
import { useChoices } from './useChoices';

/** Where the file is: the form, the file (empty = the bound template) and the sheet. */
export interface TplMapTarget {
  form: FormKind;
  file?: string;
  sheet?: string;
}

/** What the dialog needs: the body props, the load state and the two buttons of the footer. */
export interface TplMapState {
  err: string;
  model: ModelRes | null;
  dirty: boolean;
  blocked: string;
  body: BodyProps | null;
  goStep: (s: Step) => void;
  save: () => Promise<void>;
}

/** Loads the model of the file once; the choices the engine made become the first choices of the user. */
function useLoadedModel(t: TplMapTarget, setCh: (c: Choices) => void): { model: ModelRes | null; err: string } {
  const [model, setModel] = useState<ModelRes | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let live = true;
    void window.api
      .tplModel(t.form, t.file, t.sheet)
      .then((m) => {
        if (!live) return;
        if ('error' in m) setErr(m.error);
        else {
          setModel(m);
          setCh(m.choices);
        }
      })
      .catch((x: unknown) => {
        if (live) setErr('Δεν διαβάστηκε το αρχείο: ' + (x instanceof Error ? x.message : String(x)));
      });
    return () => {
      live = false;
    };
  }, []);
  return { model, err };
}

/** The hook of the dialog. `onSaved` runs after a successful save, before the dialog closes. */
export function useTplMap(t: TplMapTarget, onSaved: (() => void) | undefined, onClose: () => void): TplMapState {
  const { refresh } = useStore();
  const toast = useToast();
  const [trial, setTrial] = useState<TryRes | null>(null);
  const c = useChoices(() => setTrial(null));
  const { model, err } = useLoadedModel(t, c.setCh);
  const { ch, creates, dirty } = c;
  const [step, setStep] = useState<Step>('cols');
  const [sel, setSel] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const req = (): TplReq => ({
    ...(t.file ? { file: t.file } : {}),
    ...(model ? { sheet: model.sheet } : {}),
    choices: ch,
    creates: Object.values(creates),
  });
  const dups = useMemo(() => (model ? duplicates(model, ch) : []), [model, ch]);
  const runTry = async () => {
    setBusy(true);
    const r = await window.api.tplTry(t.form, req());
    setBusy(false);
    if ('error' in r) toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
    else setTrial(r);
  };
  const goStep = (s: Step) => {
    setStep(s);
    if (s === 'try' && !trial && !busy) void runTry();
  };
  const restore = async () => {
    const r = await window.api.tplRestore(t.form, req());
    if (!r) return;
    if (!r.ok) toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
    else toast({ text: 'Αποθηκεύτηκε το αντίγραφο με τους τύπους (' + r.applied + ' κελιά): ' + fileWhere(r.file) });
  };
  const save = async () => {
    const r = await window.api.tplSave(t.form, req());
    if (!r.ok) {
      toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
      return;
    }
    await refresh();
    toast({ text: 'Αποθηκεύτηκε το πρότυπο της μονάδας. Ό,τι έμαθε η εφαρμογή θα το ξέρει και στα επόμενα αρχεία.' });
    c.setDirty(false);
    onSaved?.();
    onClose();
  };
  const blocked = dups.length
    ? 'Δύο στήλες μετρούν το ίδιο'
    : !model || model.noFront
      ? 'Δεν υπάρχει πίνακας στο αρχείο'
      : '';
  const body: BodyProps | null = model && {
    model,
    ch,
    creates,
    step,
    sel,
    trial,
    busy,
    onStep: goStep,
    onSel: setSel,
    setCol: c.setCol,
    setRow: c.setRow,
    setWord: c.setWord,
    setSkip: c.setSkip,
    setBack: c.setBack,
    accept: c.accept,
    setCreate: c.setCreate,
    onTry: runTry,
    onRestore: restore,
  };
  return { err, model, dirty, blocked, body, goStep, save };
}
