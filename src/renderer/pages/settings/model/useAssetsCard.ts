// State of the «Οπλισμός και υλικό» settings card.
// Purpose: `useAssetsCard` holds the unsaved form of the categories, the place words and the warning days, the chosen
//   category, and saves the form as the `assets` setting; it also tells how many items each category (or type) has.
// Does NOT: draw anything (ui/sections/*), edit the lists of one category (useCatLists.ts) or change the records (a
//   deleted category leaves its items without a category: a warning, never a block).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/assetsSet.ts, #346–#348, #381, Michael 17/11).
// Covering test: test/settings-assets-form.test.ts, test/screens-assets.test.ts.
import { fnShown } from '../../../shared/lib/functions';
import { useMemo, useState } from 'react';
import { newAssetCatId, registry } from '../../../../core/assets/assets';
import { normGreek } from '../../../../core/lib/text';
import type { PlaceWord } from '../../../../core/model/assets';
import { usePending } from '../../../shared/lib/pending';
import type { Settings } from '../../../../core/model/settings';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { CAT_KINDS, cfgToForm, defaultsForm, formToCat, formToCfg, type AssetsForm, type CatForm } from './assetsForm';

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

/** The function of each half of the registry. */
const KIND_FN: Record<CatForm['kind'], string> = {
  weapon: 'weapons.mitroo',
  material: 'weapons.yliko',
  vehicle: 'vehicles',
};

/** Add, delete and reset of categories; a category of a closed half stays in the form as it is. */
function catActions(a: {
  st: Settings;
  f: AssetsForm;
  setF: (f: AssetsForm) => void;
  setSel: (id: string) => void;
  kinds: typeof CAT_KINDS;
  shown: (cats: CatForm[]) => CatForm[];
}) {
  const { st, f, setF, setSel, kinds, shown } = a;
  const reset = () => {
    const all = defaultsForm(st.lists);
    const hidden = f.cats.filter((c) => !shown([c]).length);
    const n = {
      ...all,
      cats: [...shown(all.cats), ...hidden],
      places: fnShown(st, 'weapons') ? all.places : f.places,
    };
    setF(n);
    setSel(shown(n.cats)[0]?.id || '');
  };
  const addCat = () => {
    const blank = blankCat(f.cats);
    const c = shown([blank]).length ? blank : { ...blank, kind: kinds[0]?.[0] ?? blank.kind };
    setF({ ...f, cats: [...f.cats, c] });
    setSel(c.id);
  };
  const dropCat = (id: string) => {
    const rest = f.cats.filter((x) => x.id !== id);
    setF({ ...f, cats: rest });
    setSel(shown(rest)[0]?.id || '');
  };
  return { reset, addCat, dropCat };
}

/** The hook. */
export function useAssetsCard() {
  const { state, run } = useStore();
  const toast = useToast();
  const [f, setF] = useState<AssetsForm>(() => cfgToForm(state.settings));
  // only the open halves are drawn; the categories of the others stay in the form, so a save keeps them
  const kinds = CAT_KINDS.filter(([k]) => fnShown(state.settings, KIND_FN[k]));
  const shown = (cats: CatForm[]) => cats.filter((c) => kinds.some(([k]) => k === c.kind));
  const [sel, setSel] = useState(() => shown(f.cats)[0]?.id || '');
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
  const cat = shown(f.cats).find((x) => x.id === sel) || shown(f.cats)[0];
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
    if (ok) setF(cfgToForm(ok.settings)); // the form shows what was stored, or the «Δεν αποθηκεύτηκαν» bar stays
    if (ok) toast({ text: 'Αποθηκεύτηκαν οι ρυθμίσεις του μητρώου' });
    return ok;
  };
  const discard = () => setF(cfgToForm(state.settings));
  usePending(dirty, { label: 'Οπλισμός και υλικό', save, discard });
  const { reset, addCat, dropCat } = catActions({ st: state.settings, f, setF, setSel, kinds, shown });
  const addPlace = () => setF({ ...f, places: [...f.places, { word: '', means: 'other' }] });
  const dropPlace = (i: number) => setF({ ...f, places: f.places.filter((_, j) => j !== i) });
  return {
    f,
    setF,
    kinds,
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
