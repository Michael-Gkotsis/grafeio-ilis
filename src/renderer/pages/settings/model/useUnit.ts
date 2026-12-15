// State of the «Μονάδα και έντυπα» card: the form, the save and the unsaved-changes registration.
// Purpose: `useUnit`, the hooks of `SettingsCard`, in the order the card always called them.
// Does NOT: draw anything (ui/sections/SettingsCard.tsx) or hold the rules (model/unitView.ts).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/settings.ts (Phase 6, S4); hook order is
//   unchanged.
// Covering test: test/settings-unit-view.test.ts, test/screens-settings-guide.test.ts.
import { useState } from 'react';
import { swapList } from '../../../features/unit-kind';
import { usePending } from '../../../shared/lib/pending';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { unitDirty, unitFormOf, unitSavePlan, withUnitKind, type UnitForm } from './unitView';
import type { UnitKind } from '../../../../shared/unit';
import { isUnit } from '../../../../shared/mode';

/**
 * Everything `SettingsCard` reads and calls.
 * @returns `state`, `boot`, `toast`, the form `s` with its setter `setS`, `setKind` and `save` (resolves to the new
 *   state or `null` when the command was refused); `mode` and `setMode` (training centre or unit)
 */
export function useUnit() {
  const { state, run, boot, undoMark } = useStore();
  const toast = useToast();
  const [s, setS] = useState<UnitForm>(() => unitFormOf(state.settings));
  const dirty = unitDirty(s, unitFormOf(state.settings));
  // The kind the user chose and has not answered yet: the dialog «Αλλαγή σε …» is open while it is set (PR 2.24).
  const [askKind, setAskKind] = useState<UnitKind | null>(null);
  const kindOnly = (k: UnitKind) => setS(withUnitKind(s, k));
  // Nothing says the old unit = no question; the list is made only here, when the user presses.
  const setKind = (k: UnitKind) => {
    if (k === s.unitKind) return;
    if (swapList(state, k).length) setAskKind(k);
    else kindOnly(k);
  };
  // «Άλλαξέ τα όλα»: the kind, the form and every old text in ONE command = one undo.
  const switchAll = async (k: UnitKind) => {
    setAskKind(null);
    const { patch } = unitSavePlan(withUnitKind(s, k), state.settings);
    const ok = await run({ t: 'switchUnitKind', kind: k, all: true, settings: patch }, false);
    if (ok) {
      setS(unitFormOf(ok.settings));
      toast({ text: 'Άλλαξαν η μονάδα και τα κείμενα', actions: [undoMark()] });
    }
  };
  const save = async () => {
    const { patch, text } = unitSavePlan(s, state.settings);
    const ok = await run({ t: 'setSettings', settings: patch, text }, false);
    // The form shows what was stored (blanks in the head are gone), or the «Δεν αποθηκεύτηκαν» bar stays.
    if (ok) {
      setS(unitFormOf(ok.settings));
      toast({ text: 'Αποθηκεύτηκαν οι ρυθμίσεις' });
    }
    return ok;
  };
  usePending(dirty, { label: 'Μονάδα και έντυπα', save, discard: () => setS(unitFormOf(state.settings)) });
  // Λειτουργία κέντρου ή μονάδας: ισχύει αμέσως, δεν σβήνει τίποτα (Michael, 13/11)
  const mode: 'centre' | 'unit' = isUnit(state.settings) ? 'unit' : 'centre';
  const setMode = async (m: 'centre' | 'unit') => {
    if (m === mode) return;
    const text = m === 'unit' ? 'λειτουργία μονάδας' : 'λειτουργία κέντρου εκπαίδευσης';
    if (await run({ t: 'setSettings', settings: { mode: m }, text }, false))
      toast({ text: m === 'unit' ? 'Λειτουργία μονάδας' : 'Λειτουργία κέντρου εκπαίδευσης' });
  };
  return { state, boot, toast, s, setS, setKind, save, mode, setMode, askKind, setAskKind, kindOnly, switchAll };
}
