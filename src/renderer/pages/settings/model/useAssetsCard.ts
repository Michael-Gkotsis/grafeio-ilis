// State of the «Μητρώο οπλισμού» settings card.
// Purpose: `useAssetsCard` holds the unsaved form of the categories, the place words and the warning days, and saves it as
//   the `assets` setting; it also tells how many items each category has.
// Does NOT: draw anything (ui/sections/AssetsCard.tsx) or change the records (a deleted category leaves its items
//   without a category: a warning, never a block).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/assetsSet.ts, #346–#348, Michael 17/11).
// Covering test: test/settings-assets-form.test.ts, test/screens-assets.test.ts.
import { useState } from 'react';
import { ASSET_WARN_DAYS, DEFAULT_PLACES, defaultCats, newAssetCatId, registry } from '../../../../core/assets/assets';
import type { PlaceWord } from '../../../../core/model/assets';
import { usePending } from '../../../shared/lib/pending';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { catToForm, cfgToForm, formToCat, type AssetsForm, type CatForm } from './assetsForm';

/** A new, empty category of material. */
const blankCat = (cats: CatForm[]): CatForm => ({
  id: newAssetCatId(cats.map(formToCat)),
  name: '',
  kind: 'material',
  every: '',
  types: '',
  fields: '',
  everyKm: '',
  hours: false,
  fieldIds: {},
});

/** The hook. */
export function useAssetsCard() {
  const { state, run } = useStore();
  const toast = useToast();
  const [f, setF] = useState<AssetsForm>(() => cfgToForm(state.settings));
  const dirty = JSON.stringify(f) !== JSON.stringify(cfgToForm(state.settings));
  const used = (id: string) => registry(state).filter((r) => r.a.cat === id).length;
  const bad =
    !f.cats.length ||
    f.cats.some((c) => !c.name.trim()) ||
    f.places.some((p) => !p.word.trim()) ||
    !(Number(f.warn) >= 0);
  const setC = (id: string, patch: Partial<CatForm>) =>
    setF({ ...f, cats: f.cats.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  const setP = (i: number, patch: Partial<PlaceWord>) =>
    setF({ ...f, places: f.places.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const save = async () => {
    if (bad) return false;
    const cfg = {
      cats: f.cats.map(formToCat),
      places: f.places.map((p) => ({
        word: p.word.trim().toUpperCase(),
        means: p.means,
        ...(p.note?.trim() ? { note: p.note.trim() } : {}),
      })),
      warnDays: Math.floor(Number(f.warn)),
    };
    const ok = await run(
      {
        t: 'setSettings',
        settings: { assets: cfg },
        text: 'μητρώο οπλισμού και υλικού (' + cfg.cats.length + ' κατηγορίες)',
      },
      false,
    );
    if (ok) toast({ text: 'Αποθηκεύτηκαν οι ρυθμίσεις του μητρώου' });
    return ok;
  };
  const discard = () => setF(cfgToForm(state.settings));
  usePending(dirty, { label: 'Μητρώο οπλισμού και υλικού', save, discard });
  const reset = () =>
    setF({
      cats: defaultCats(state.settings.lists).map(catToForm),
      places: DEFAULT_PLACES.map((p) => ({ ...p })),
      warn: String(ASSET_WARN_DAYS),
    });
  const addCat = () => setF({ ...f, cats: [...f.cats, blankCat(f.cats)] });
  const dropCat = (id: string) => setF({ ...f, cats: f.cats.filter((x) => x.id !== id) });
  const addPlace = () => setF({ ...f, places: [...f.places, { word: '', means: 'other' }] });
  const dropPlace = (i: number) => setF({ ...f, places: f.places.filter((_, j) => j !== i) });
  return { f, setF, dirty, bad, used, setC, setP, save, discard, reset, addCat, dropCat, addPlace, dropPlace };
}

/** Everything `AssetsCard` reads from the hook. */
export type AssetsCardModel = ReturnType<typeof useAssetsCard>;
