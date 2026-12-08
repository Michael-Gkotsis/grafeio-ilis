// The state and the actions of the dialog «Αντιστοίχιση…» of the roster of another unit.
//
// Purpose: `useRosterMap` builds the model of the file from the choices, runs the trial and saves the profile (command
//   `adaptTpl`) and the binding of the file (`own`), and returns what the body shows.
// Does NOT: draw anything or read a file (the book comes from the caller, read by main).
// Owner layer: renderer/features/roster-map. Imports shared/ and core only.
// Why: ported from main (#372, src/renderer/screens/rosterMap.ts).
// Covering test: test/roster-unit.test.ts.
import { useMemo, useState } from 'react';
import { rosterProfileOf } from '../../../../core/excel-in/rosterUnit';
import {
  buildRosterModel,
  ownBinding,
  rosterProfileFrom,
  rosterTrial,
  type Trial,
} from '../../../../core/excel-in/rosterUnitModel';
import { rosterChanges } from '../../../../core/commands';
import type { SourceBinding } from '../../../../core/model/bindings';
import { PROFILE_VERSION } from '../../../../core/model/tplStore';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import type { BookIn, Step } from './rosterNow';
import { useRosterEdits } from './useRosterEdits';

/** The hook of the dialog. `onSaved` runs after a successful save (with the binding), before the dialog closes. */
export function useRosterMap(
  book: BookIn,
  b: Partial<SourceBinding>,
  onSaved: ((b: SourceBinding) => void) | undefined,
  onClose: () => void,
) {
  const { state, run, refresh } = useStore();
  const toast = useToast();
  const saved = rosterProfileOf(state.settings);
  const [step, setStep] = useState<Step>('sheets');
  const [trial, setTrial] = useState<Trial | null>(null);
  const e = useRosterEdits(saved?.ros, b.sheet || '', () => setTrial(null));
  const model = useMemo(
    () => buildRosterModel({ settings: state.settings, people: state.people, sheets: book.sheets, ros: e.ros }),
    [e.ros, state.settings, state.people, book],
  );
  const runTrial = () => {
    try {
      setTrial(
        rosterTrial({
          settings: state.settings,
          sheets: book.sheets,
          ros: { ...e.ros, sheet: model.master },
          state,
          rosterChanges,
        }),
      );
    } catch (err) {
      toast({ tone: 'bad', title: 'Δεν έγινε.', text: String(err instanceof Error ? err.message : err) });
    }
  };
  const goStep = (s: Step) => {
    setStep(s);
    if (s === 'try' && !trial && model.found) runTrial();
  };
  const save = async () => {
    const prof = rosterProfileFrom(model, e.ros, saved);
    const done = await run({
      t: 'adaptTpl',
      profile: { ...prof, v: PROFILE_VERSION },
      create: Object.values(e.creates),
      text: 'Δυναμολόγιο της μονάδας',
    });
    if (!done || !model.read) return;
    const nb = ownBinding(model.read, book.file, b);
    const sv = await window.api.srcSave('people', nb);
    if (!sv.ok) {
      toast({ tone: 'bad', title: 'Δεν έγινε.', text: sv.error });
      return;
    }
    await refresh();
    e.setDirty(false);
    toast({ text: 'Αποθηκεύτηκε. Η εφαρμογή θα διαβάζει και θα γράφει το Δυναμολόγιο με τη δική σου διάταξη.' });
    onSaved?.(nb);
    onClose();
  };
  return { step, goStep, model, trial, save, edits: e };
}
