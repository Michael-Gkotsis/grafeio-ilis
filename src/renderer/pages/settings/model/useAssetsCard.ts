// State of the «Οπλισμός και υλικό» settings card.
// Purpose: `useAssetsCard` holds the unsaved form of the categories, the place words and the warning days, the chosen
//   category, and saves the form as the `assets` setting; it also tells how many items each category (or type) has.
// Does NOT: draw anything (ui/sections/*), edit the lists of one category (useCatLists.ts) or change the records (a
//   deleted category leaves its items without a category: a warning, never a block).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/assetsSet.ts, #346–#348, #381, Michael 17/11).
// Covering test: test/settings-assets-form.test.ts, test/screens-assets.test.ts.
import { useMemo, useState } from 'react';
import { newAssetCatId, registry } from '../../../../core/assets/assets';
import { normGreek } from '../../../../core/lib/text';
import type { PlaceWord } from '../../../../core/model/assets';
import { usePending } from '../../../shared/lib/pending';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { cfgToForm, defaultsForm, formToCat, formToCfg, type AssetsForm, type CatForm } from './assetsForm';

/** A new, empty category of material. */
const blankCat = (cats: CatForm[]): CatForm => ({
  id: newAssetCatId(cats.map(formToCat)),
  name: '',
  kind: 'material',
  every: '',
  types: [],
  accs: [],
  fields: [],
  everyKm: '',
  hours: false,
});

/** The hook. */
export function useAssetsCard() {
  const { state, run } = useStore();
  const toast = useToast();
  const [f, setF] = useState<AssetsForm>(() => cfgToForm(state.settings));
  const [sel, setSel] = useState(() => f.cats[0]?.id || '');
  const dirty = JSON.stringify(f) !== JSON.stringify(cfgToForm(state.settings));
  const reg = useMemo(() => registry(state), [state]);
  const used = (id: string) => reg.filter((r) => r.a.cat === id).length;
  const usedType = (id: string, t: string) =>
    reg.filter((r) => r.a.cat === id && normGreek(r.a.type) === normGreek(t)).length;
  const bad =
    !f.cats.length ||
    f.cats.some((c) => !c.name.trim()) ||
    f.places.some((p) => !p.word.trim()) ||
    !(Number(f.warn) >= 0);
  const cat = f.cats.find((x) => x.id === sel) || f.cats[0];
  const setC = (id: string, patch: Partial<CatForm>) =>
    setF((p) => ({ ...p, cats: p.cats.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  const setP = (i: number, patch: Partial<PlaceWord>) =>
    setF({ ...f, places: f.places.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const save = async () => {
    if (bad) return false;
    const cfg = formToCfg(f);
    const ok = await run(
      {
        t: 'setSettings',
        settings: { assets: cfg },
        text: 'μητρώο οπλισμού και υλικού (' + cfg.cats.length + ' κατηγορίες)',
      },
      false,
    );
    // The form shows what was stored, or the «Δεν αποθηκεύτηκαν» bar stays.
    if (ok) {
      setF(cfgToForm(ok.settings));
      toast({ text: 'Αποθηκεύτηκαν οι ρυθμίσεις του μητρώου' });
    }
    return ok;
  };
  const discard = () => setF(cfgToForm(state.settings));
  usePending(dirty, { label: 'Οπλισμός και υλικό', save, discard });
  const reset = () => {
    const n = defaultsForm(state.settings.lists);
    setF(n);
    setSel(n.cats[0]?.id || '');
  };
  const addCat = () => {
    const c = blankCat(f.cats);
    setF({ ...f, cats: [...f.cats, c] });
    setSel(c.id);
  };
  const dropCat = (id: string) => {
    const rest = f.cats.filter((x) => x.id !== id);
    setF({ ...f, cats: rest });
    setSel(rest[0]?.id || '');
  };
  const addPlace = () => setF({ ...f, places: [...f.places, { word: '', means: 'other' }] });
  const dropPlace = (i: number) => setF({ ...f, places: f.places.filter((_, j) => j !== i) });
  return {
    f,
    setF,
    sel: cat?.id || '',
    setSel,
    cat,
    dirty,
    bad,
    used,
    usedType,
    setC,
    setP,
    save,
    discard,
    reset,
    addCat,
    dropCat,
    addPlace,
    dropPlace,
    run,
    toast,
    state,
  };
}

/** Everything `AssetsCard` reads from the hook. */
export type AssetsCardModel = ReturnType<typeof useAssetsCard>;
