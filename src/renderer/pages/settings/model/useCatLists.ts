// The lists of one category in «Ρυθμίσεις › Οπλισμός και υλικό»: types, usual accessories and own fields.
// Purpose: `useCatLists` keeps the open name window (`ask`) and the open delete question (`del`), and applies what the
//   user answers. A type that is saved already is renamed at once by the command `renameAssetType` (it changes the
//   records too; one undo); a new or unsaved type changes only the form.
// Does NOT: draw anything (ui/sections/AssetChips.tsx, CatEditor.tsx) or save the form (useAssetsCard.ts).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/assetsSet.ts, #381, Michael 24/11).
// Covering test: test/settings-assets-form.test.ts, test/asset-settings-lists.test.ts.
import { useState } from 'react';
import { assetCfgOf } from '../../../../core/assets/assets';
import { normGreek } from '../../../../core/lib/text';
import { clean, newFieldId, type CatForm } from './assetsForm';
import type { AssetsCardModel } from './useAssetsCard';

/** The open name window: which list, which item (-1 = a new one), and the name and quantity typed so far. */
export interface Ask {
  what: 'type' | 'acc' | 'field';
  i: number;
  name: string;
  qty: string;
}

/** The open delete question: the text and what happens on «yes». */
export interface DelAsk {
  kind: 'cat' | 'type';
  text: string;
  ok: () => void;
}

/** @returns the checker of a new name for `NameDialog`: «Υπάρχει ήδη» when another item has the same name */
export const dupErr = (names: string[], i: number) => (name: string) =>
  names.some((y, j) => j !== i && normGreek(y) === normGreek(name)) ? 'Υπάρχει ήδη' : '';

/** The hook. */
export function useCatLists(m: AssetsCardModel) {
  const [ask, setAsk] = useState<Ask | null>(null);
  const [del, setDel] = useState<DelAsk | null>(null);
  const { setC, setF, used, usedType, run, toast, state } = m;
  const delCat = (x: CatForm) => {
    const n = used(x.id);
    const go = () => {
      m.dropCat(x.id);
      setDel(null);
    };
    if (n)
      setDel({
        kind: 'cat',
        text:
          'Η κατηγορία «' +
          (x.name || 'Νέα κατηγορία') +
          '» έχει ' +
          n +
          ' είδη. Δεν σβήνονται: θα φαίνονται χωρίς κατηγορία.',
        ok: go,
      });
    else go();
  };
  const putType = async (x: CatForm, i: number, name: string) => {
    if (i < 0) return setC(x.id, { types: [...x.types, name] });
    const from = x.types[i];
    if (clean(from) === name) return;
    const saved = assetCfgOf(state.settings).cats.find((y) => y.id === x.id);
    if (saved?.types.some((t) => normGreek(t) === normGreek(from))) {
      const n = usedType(x.id, from);
      if (!(await run({ t: 'renameAssetType', cat: x.id, from, to: name }, false))) return;
      toast({ text: 'Ο τύπος «' + from + '» έγινε «' + name + '»' + (n ? ' και σε ' + n + ' εγγραφές' : '') });
    }
    setF((p) => ({
      ...p,
      cats: p.cats.map((y) => (y.id === x.id ? { ...y, types: y.types.map((t, j) => (j === i ? name : t)) } : y)),
    }));
  };
  const delType = (x: CatForm, i: number) => {
    const t = x.types[i];
    const n = usedType(x.id, t);
    const go = () => {
      setC(x.id, { types: x.types.filter((_, j) => j !== i) });
      setDel(null);
    };
    if (n)
      setDel({
        kind: 'type',
        text:
          'Ο τύπος «' +
          t +
          '» έχει ' +
          n +
          ' εγγραφές. Θα μείνουν όπως είναι, με το κείμενο «' +
          t +
          '», αλλά ο τύπος δεν θα υπάρχει στη λίστα.',
        ok: go,
      });
    else go();
  };
  const submit = (x: CatForm, a: Ask, name: string, qty: string) => {
    setAsk(null);
    if (a.what === 'type') return void putType(x, a.i, name);
    if (a.what === 'acc')
      return setC(x.id, {
        accs: a.i < 0 ? [...x.accs, { name, qty }] : x.accs.map((y, j) => (j === a.i ? { name, qty } : y)),
      });
    setC(x.id, {
      fields:
        a.i < 0 ? [...x.fields, { id: newFieldId(x), name }] : x.fields.map((y, j) => (j === a.i ? { ...y, name } : y)),
    });
  };
  return { ask, setAsk, del, setDel, delCat, delType, submit };
}

/** The lists of the open category as the window needs them. */
export const namesOf = (c: CatForm, what: Ask['what']): string[] =>
  what === 'type' ? c.types : what === 'acc' ? c.accs.map((x) => x.name) : c.fields.map((x) => x.name);
