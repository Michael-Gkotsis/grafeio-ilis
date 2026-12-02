// The state and the actions of the dialog «Αντιστοίχιση…» of the weapons file of another unit.
//
// Purpose: `useWeaponMap` builds the model of the file from the choices, saves the profile (command `adaptTpl`, with the
//   categories, types and place words the user made) and imports into the register (command `importWeapons`).
// Does NOT: draw anything or read a file (the book comes from the caller, read by main). The file of the unit is never written.
// Owner layer: renderer/features/weapon-map. Imports shared/ and core only.
// Why: ported from main (#373, src/renderer/screens/weaponMap.ts). The import plans again from the state after the save, so
//   what it puts in is what the new categories and words allow.
// Covering test: test/weapon-unit.test.ts.
import { useMemo, useState } from 'react';
import { weaponProfileOf } from '../../../../core/excel-in/weaponUnit';
import { buildWeaponModel, planWeapons, weaponProfileFrom } from '../../../../core/excel-in/weaponUnitPlan';
import type { TplCreate } from '../../../../core/excel-in/tplMap';
import type { AppState } from '../../../../core/model/state';
import { PROFILE_VERSION } from '../../../../core/model/tplStore';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import type { BookIn, Step } from './weaponNow';
import { useWeaponEdits } from './useWeaponEdits';

/** A new category goes first: the type that is made for it needs it. */
const categoriesFirst = (list: TplCreate[]): TplCreate[] => [
  ...list.filter((x) => x.k === 'assetCat'),
  ...list.filter((x) => x.k !== 'assetCat'),
];

/** The hook of the dialog. `onClose` runs after a save or an import. */
export function useWeaponMap(book: BookIn, onClose: () => void) {
  const { state, run, today } = useStore();
  const toast = useToast();
  const saved = weaponProfileOf(state.settings);
  const e = useWeaponEdits(saved?.wpn);
  const [step, setStep] = useState<Step>('sheets');
  const [busy, setBusy] = useState(false);
  const model = useMemo(
    () =>
      buildWeaponModel({
        settings: state.settings,
        people: state.people,
        cadreList: state.cadreList,
        sheets: book.sheets,
        prof: e.prof,
        state,
      }),
    [e.prof, state, book],
  );
  const save = async (): Promise<AppState | null> => {
    const p = weaponProfileFrom(e.prof, saved);
    const create = categoriesFirst(Object.values(e.creates));
    const s1 = await run(
      { t: 'adaptTpl', profile: { ...p, v: PROFILE_VERSION }, create, text: 'Αρχείο οπλισμού της μονάδας' },
      false,
    );
    if (!s1) return null;
    e.setDirty(false);
    e.setCreates({});
    return s1;
  };
  const saveOnly = async () => {
    if (await save()) {
      toast({ text: 'Αποθηκεύτηκε η αντιστοίχιση.' });
      onClose();
    }
  };
  const doImport = async () => {
    setBusy(true);
    try {
      const s1 = await save();
      if (!s1) return;
      const plan = planWeapons({
        settings: s1.settings,
        people: s1.people,
        cadreList: s1.cadreList,
        sheets: book.sheets,
        prof: e.prof,
        state: s1,
      });
      if (!plan.apply.primary.length && !plan.apply.assets.length) {
        toast({ text: 'Αποθηκεύτηκε. Δεν υπάρχει κάτι νέο να μπει στο Μητρώο.' });
        onClose();
        return;
      }
      const s2 = await run({ t: 'importWeapons', apply: plan.apply, source: book.name, date: today }, false);
      if (s2) {
        toast({
          text: `Μπήκαν στο Μητρώο ${plan.apply.primary.length} κύρια όπλα στο Δυναμολόγιο και ${plan.apply.assets.length} νέες εγγραφές. Η αναίρεση τα βγάζει.`,
        });
        onClose();
      }
    } finally {
      setBusy(false);
    }
  };
  const n = model.plan.apply.primary.length + model.plan.apply.assets.length;
  return { step, setStep, model, busy, n, saveOnly, doImport, edits: e };
}
