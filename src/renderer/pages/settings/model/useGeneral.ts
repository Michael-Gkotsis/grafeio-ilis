// State of the row «Γενικό πρότυπο υπηρεσιών της μονάδας»: the picker, the remove and the choice of each set.
// Purpose: `useGeneral(openMap)` gives the row its sets, the file and the three actions; every change is ONE `setSettings`.
// Does NOT: draw anything (ui/sections/GeneralRow.tsx), decide the rules (generalView.ts) or fill a file.
// Owner layer: renderer/pages/settings. Why: the picker is the same `formPick` as «Το Excel της μονάδας…»; only where the
//   answer is saved differs (`Settings.svcGeneral`).
// Covering test: test/pc5-general-screen.test.ts.
import { knownSay } from '../../../../core/excel-in/cellMapKnown';
import type { SvcFrom } from '../../../../core/forms/svcSource';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { base } from '../../../widgets/sources-alert';
import { generalPatch, generalSets, withFrom } from './generalView';

/**
 * @param openMap opens the map screen of the services form on a file (the card's `setCellDlg`)
 * @param pickOwn asks the file of a form («Δικό του αρχείο…»)
 */
export function useGeneral(
  openMap: (form: 'froura' | 'frouraSpen', file: string) => void,
  pickOwn: (f: 'froura' | 'frouraSpen') => void,
) {
  const { state, run } = useStore();
  const toast = useToast();
  const general = state.settings.svcGeneral;
  const sets = generalSets(state.settings);
  const pick = async () => {
    const r = await window.api.formPick('froura');
    if (!r) return;
    if (!r.ok) return toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
    if (/\.xls$/i.test(r.file))
      return toast({
        tone: 'bad',
        title: 'Δεν έγινε.',
        text: 'Το γενικό πρότυπο θέλει αρχείο .xlsx: αποθήκευσέ το ως .xlsx.',
      });
    const say = knownSay(r.map ?? null);
    const done = await run(
      { t: 'setSettings', settings: generalPatch(r.file, r.sheet), text: 'γενικό πρότυπο υπηρεσιών: ' + base(r.file) },
      say || 'Γενικό πρότυπο υπηρεσιών: ' + base(r.file),
    );
    if (done && !say) openMap(sets[0]?.form ?? 'froura', r.file);
  };
  const remove = () =>
    run(
      { t: 'setSettings', settings: generalPatch(''), text: 'γενικό πρότυπο υπηρεσιών: αφαιρέθηκε' },
      'Το γενικό πρότυπο αφαιρέθηκε',
    );
  const choose = (setId: string, from: SvcFrom) => {
    const set = sets.find((x) => x.id === setId);
    void run(
      {
        t: 'setSettings',
        settings: { svcFrom: withFrom(state.settings, setId, from) },
        text: 'σετ ' + (set?.name ?? setId) + ': από πού βγαίνει',
      },
      false,
    );
    if (from === 'own' && set && !set.ownFile) pickOwn(set.form);
  };
  return { state, general, sets, pick, remove, choose };
}
