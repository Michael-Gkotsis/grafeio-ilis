// The state and the actions of the dialog «Αντιστοίχιση…» of the duty check of another unit.
//
// Purpose: `useDutyMap` builds the model of the sheet from the choices, runs the trial (with the profile that the choices
//   would save), saves the profile (command `adaptTpl`) and the binding of the file, and returns what the body shows.
// Does NOT: draw anything or read a file (the book comes from the caller, read by main).
// Owner layer: renderer/features/duty-map. Imports shared/ and core only.
// Why: ported from main (#370, src/renderer/screens/dutyMap.ts). The trial runs the same `adaptTpl` command on a copy of
//   the state, so what it shows is what the save would do.
// Covering test: test/duty-unit-grid.test.ts.
import { useMemo, useState } from 'react';
import {
  buildDutyModel,
  colsByRole,
  dutyProfileFrom,
  dutyTrial,
  type Role,
  type Trial,
} from '../../../../core/excel-in/dutyGrid';
import { dutyProfileOf } from '../../../../core/excel-in/dutyUnit';
import type { RawSheet } from '../../../../core/excel-in/roster';
import type { TplCreate } from '../../../../core/excel-in/tplMap';
import { apply } from '../../../../core/commands';
import type { SourceBinding } from '../../../../core/model/bindings';
import { profilesOf } from '../../../../core/model/tplStore';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import type { Step } from './dutyNow';
import { useDutyChoices } from './useDutyChoices';

/** The file read by main: its path, its name and its sheets. */
export interface DutyBook {
  file: string;
  name: string;
  sheets: RawSheet[];
}

/** The model of the sheet with the columns the user picked (the model of the profile until a pick is made). */
function useModel(book: DutyBook, sheet: RawSheet, picks: Record<number, Role | ''>) {
  const { state, today } = useStore();
  const profile = useMemo(() => dutyProfileOf(state.settings), [state.settings.tplProfiles]);
  const base = useMemo(
    () => buildDutyModel({ settings: state.settings, profile, file: book.file, today, sheet }),
    [sheet, profile, state.settings],
  );
  const hints = Object.keys(picks).length && base.found ? colsByRole(base.cols, picks) : undefined;
  const model = useMemo(
    () =>
      hints ? buildDutyModel({ settings: state.settings, profile, file: book.file, today, sheet, cols: hints }) : base,
    [base, hints && JSON.stringify(hints)],
  );
  return { model, profile, hints };
}

/** The hook of the dialog. `onSaved` runs after a successful save (with the binding), before the dialog closes. */
export function useDutyMap(
  book: DutyBook,
  b: SourceBinding,
  onSaved: ((b: SourceBinding) => void) | undefined,
  onClose: () => void,
) {
  const { state, run, refresh, today } = useStore();
  const toast = useToast();
  const [sheetName, setSheetName] = useState(b.sheet);
  const [step, setStep] = useState<Step>('cols');
  const [trial, setTrial] = useState<Trial | null>(null);
  const c = useDutyChoices(state.settings, () => setTrial(null));
  const sheet = book.sheets.find((s) => s.name === sheetName) || book.sheets[0];
  const { model, profile, hints } = useModel(book, sheet, c.picks);
  // the profile and the new services that the choices would save
  const draft = () => {
    const cols = hints ?? profile?.duty?.cols;
    const prof = dutyProfileFrom(model, {
      prev: profilesOf(state.settings).find((x) => x.kind === 'duties') ?? null,
      choices: c.choices,
      ...(cols ? { cols } : {}),
    });
    const create: TplCreate[] = Object.values(c.creates)
      .filter((x) => x.k === 'service')
      .map((x) => ({ k: 'service' as const, name: x.name }));
    return { prof, create };
  };
  const binding = (): SourceBinding => ({
    ...model.binding!,
    file: b.file,
    sheet: model.sheet,
    write: b.write ?? true,
    scope: b.scope ?? 'active',
    ...(b.month ? { month: b.month } : {}),
  });
  const runTrial = () => {
    try {
      const { prof, create } = draft();
      let n = 0;
      const st = apply(
        state,
        { t: 'adaptTpl', profile: prof, create, text: 'δοκιμή' },
        { today, newId: () => 'x' + ++n },
      ).state;
      setTrial(dutyTrial(sheet, binding(), st, today));
    } catch (e) {
      toast({ tone: 'bad', title: 'Δεν έγινε.', text: String(e instanceof Error ? e.message : e) });
    }
  };
  const goStep = (s: Step) => {
    setStep(s);
    if (s === 'try' && !trial && model.found) runTrial();
  };
  const save = async () => {
    const { prof, create } = draft();
    const st = await run({ t: 'adaptTpl', profile: prof, create, text: 'έλεγχος υπηρεσιών της μονάδας' });
    if (!st) return;
    const sv = await window.api.srcSave('duties', binding());
    if (!sv.ok) {
      toast({ tone: 'bad', title: 'Δεν έγινε.', text: sv.error });
      return;
    }
    await refresh();
    c.setDirty(false);
    toast({ text: 'Αποθηκεύτηκε. Η εφαρμογή θα διαβάζει και θα γράφει τους κωδικούς της μονάδας σου.' });
    onSaved?.(binding());
    onClose();
  };
  const pickSheet = (name: string) => {
    setSheetName(name);
    c.reset();
    setTrial(null);
  };
  return { sheetName, pickSheet, step, goStep, model, trial, save, choices: c, sheets: book.sheets.map((s) => s.name) };
}
