// The form of the «Οδηγός ΗΚΑΙ»: the app's own form or the unit's Excel, saved with the same call as Ρυθμίσεις › Αρχεία Excel.
//
// Purpose: `useHkForm` gives `pickOwn` («Το Excel της μονάδας μου…»: pick the file, save it as the ΗΚΑΙ form, open the
//   «Χάρτης…» of the ΗΚΑΙ), `useApp` («Το έντυπο της εφαρμογής»: the folder choice stays) and `ownMap`. When the map is
//   saved (`settings.cellMaps` changes) after `pickOwn`, `onMapSaved` runs: the wizard goes to its test (A11).
// Does NOT: draw anything or add a setting: `formPick`, `formSave` and the map screen are the ones of the settings.
// Owner layer: renderer/pages/hkai. Why: PB.2a; kept out of useHkWizard.ts for its size.
// Covering test: test/pb2-hk-wizard-ui.test.ts.
import { useEffect, useRef } from 'react';
import { useMapOpen, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { HK } from '../../../../shared/unit';
import { ownFileBinding } from './wizard';

type FormBindingOrNull = Parameters<typeof window.api.formSave>[1];

/** @param onMapSaved runs once, when the map of the file picked here has been saved */
export function useHkForm(onMapSaved: () => void) {
  const { state, refresh } = useStore();
  const toast = useToast();
  const openMap = useMapOpen();
  const st = state.settings;
  // after «Το Excel της μονάδας μου…» the wizard waits for the map to be saved, then goes to the test (A11)
  const waiting = useRef<string | null>(null);
  const maps = JSON.stringify(st.cellMaps || []);
  useEffect(() => {
    if (waiting.current === null || waiting.current === maps) return;
    waiting.current = null;
    onMapSaved();
  }, [maps]);

  const fail = (error: string) => toast({ tone: 'bad', title: 'Δεν έγινε.', text: error });
  const saveForm = async (b: FormBindingOrNull) => {
    const r = await window.api.formSave('hkai', b);
    if (!r.ok) {
      fail(r.error);
      return false;
    }
    await refresh();
    return true;
  };
  // «Το Excel της μονάδας μου…»: the file is saved as the form, then the map of the ΗΚΑΙ opens (the same as the row of the settings)
  const pickOwn = async () => {
    const r = await window.api.formPick('hkai');
    if (!r) return;
    if (!r.ok) return fail(r.error);
    if (/\.xls$/i.test(r.file))
      return fail('Το παλιό αρχείο .xls δεν έχει χάρτη. Αποθήκευσέ το ως .xlsx από το Excel.');
    if (!(await saveForm(ownFileBinding(r, st.forms?.hkai || {})))) return;
    waiting.current = maps;
    openMap('hkai');
  };
  // «Το έντυπο της εφαρμογής»: the folder choice stays (as «Προεπιλογή»)
  const useApp = async () => {
    const b = st.forms?.hkai;
    const keep = b && (b.dir || b.monthly === false) ? { dir: b.dir, monthly: b.monthly } : null;
    if (await saveForm(keep)) toast({ text: 'Η ' + HK() + ' βγαίνει με το έντυπο της εφαρμογής' });
  };
  return { pickOwn, useApp, ownMap: () => openMap('hkai') };
}
