// State and actions of the «Οδηγός ΗΚΑΙ»: the step, the day of the paper, the unit kind, the hour of the count, the form.
//
// Purpose: `useHkWizard` gives the dialog everything it reads and calls. It writes the SAME settings with the SAME
//   commands as the cards: `switchUnitKind` / `setSettings` (unit kind, as «Μονάδα και έντυπα»), `setRules` (the hour of
//   the ΗΚΑΙ, as Κανόνες › Ώρες) and `formSave` (the form, as Ρυθμίσεις › Αρχεία Excel › Έντυπα).
// Does NOT: draw anything, hold the cards of the steps (they save by themselves) or add a setting.
// Owner layer: renderer/pages/hkai. Why: PB.2a (Michael 15/12, mockups A11-A15).
// Covering test: test/pb2-hk-wizard-ui.test.ts.
import { useState } from 'react';
import { normTime } from '../../../../shared/hours';
import type { UnitKind } from '../../../../shared/unit';
import { unitKindOf } from '../../../../shared/unit';
import { swapList } from '../../../features/unit-kind';
import { useNav, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { useHkForm } from './useHkForm';
import { kindPatch, paperFolder, WIZ_LAST, WIZ_TEST } from './wizard';

/** Everything the dialog reads and calls. */
export function useHkWizard(first: number) {
  const { state, run, today, boot, undoMark } = useStore();
  const nav = useNav();
  const toast = useToast();
  const [step, setStep] = useState(first);
  const [date, setDate] = useState<string>(nav.params.hkaiDate || today);
  const [askKind, setAskKind] = useState<UnitKind | null>(null);
  const st = state.settings;
  const kind = unitKindOf(st);
  const go = (i: number) => setStep(Math.max(0, Math.min(WIZ_LAST, i)));

  const kindOnly = async (k: UnitKind) => {
    setAskKind(null);
    const { patch, text } = kindPatch(st, k);
    if (await run({ t: 'setSettings', settings: patch, text }, false)) toast({ text: 'Αλλάζει ο τύπος της μονάδας' });
  };
  // nothing says the old unit = no question (the same rule as the card «Μονάδα και έντυπα»)
  const chooseKind = (k: UnitKind) => {
    if (k === kind) return;
    if (swapList(state, k).length) setAskKind(k);
    else kindOnly(k);
  };
  const switchAll = async (k: UnitKind) => {
    setAskKind(null);
    const { patch } = kindPatch(st, k);
    const ok = await run({ t: 'switchUnitKind', kind: k, all: true, settings: patch }, false);
    if (ok) toast({ text: 'Άλλαξαν η μονάδα και τα κείμενα', actions: [undoMark()] });
  };
  const setHkTime = async (v: string) => {
    const t = normTime(v);
    if (!t || t === (state.rules.hkTime || '')) return;
    if (await run({ t: 'setRules', rules: { ...state.rules, hkTime: t }, text: 'ώρα της αναφοράς: ' + t }, false))
      toast({ text: 'Η αναφορά μετρά στις ' + t });
  };
  const form = useHkForm(() => setStep(WIZ_TEST));
  const folder = paperFolder(st, boot.outputDir);
  return {
    state,
    today,
    kind,
    step,
    go,
    date,
    setDate,
    askKind,
    setAskKind,
    chooseKind,
    kindOnly,
    switchAll,
    setHkTime,
    ...form,
    folder,
    own: !!st.forms?.hkai?.file,
  };
}
