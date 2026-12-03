// The choices of the user in the screen «Αντιστοίχιση…» of the weapons file of another unit.
//
// Purpose: `useWeaponEdits` holds the draft profile (`prof`), the things to create (a category, a type, a place word), the
//   «dirty» and «ask» flags, and returns one function per kind of choice. Every choice clears the question «Να μπουν;».
// Does NOT: build the model, save or import (useWeaponMap does).
// Owner layer: renderer/features/weapon-map. Imports core only.
// Why: ported from main (#373, src/renderer/screens/weaponMap.ts); split from the dialog for the size limit of rule 6.
// Covering test: test/weapon-unit.test.ts.
import { useState } from 'react';
import { emptyWpn, type WColView, type WRole } from '../../../../core/excel-in/weaponUnit';
import type { WWord } from '../../../../core/excel-in/weaponUnitResolve';
import type { TplCreate } from '../../../../core/excel-in/tplMap';
import type { PlaceWord } from '../../../../core/model/assets';
import type { WeaponProfile, WeaponSheetRole } from '../../../../core/model/tplStore';

/** The draft profile and the functions that change it. */
export function useWeaponEdits(saved: WeaponProfile | undefined) {
  const [prof, setProf] = useState<WeaponProfile>(() => saved ?? emptyWpn());
  const [creates, setCreates] = useState<Record<string, TplCreate>>({});
  const [dirty, setDirty] = useState(false);
  const [ask, setAsk] = useState(false);
  const edit = (f: (r: WeaponProfile) => WeaponProfile) => {
    setDirty(true);
    setAsk(false);
    setProf(f);
  };
  const setRole = (n: string, role: string) =>
    edit((r) => ({ ...r, roles: { ...r.roles, [n]: role as WeaponSheetRole } }));
  const setCat = (n: string, cat: string) =>
    edit((r) => {
      const cats = { ...r.cats };
      if (cat) cats[n] = cat;
      else delete cats[n];
      return { ...r, cats };
    });
  const setPick = (c: WColView, role: string) =>
    edit((r) => {
      const cols = { ...r.cols };
      for (const k of Object.keys(cols)) if (cols[k] === c.text || k === role) delete cols[k];
      const ignore = r.ignore.filter((x) => x !== c.text);
      if (role) cols[role as WRole] = c.text;
      else ignore.push(c.text);
      return { ...r, cols, ignore };
    });
  const setType = (w: WWord, v: string) => edit((r) => ({ ...r, types: { ...r.types, [w.key]: v } }));
  const setPlace = (w: WWord, v: string) => edit((r) => ({ ...r, places: { ...r.places, [w.key]: v } }));
  const setHolder = (w: WWord, v: string) => edit((r) => ({ ...r, holders: { ...r.holders, [w.key]: v } }));
  const createType = (w: WWord, cat: string, name: string) => {
    if (cat === 'new') {
      setCreates((c) => ({
        ...c,
        ['a:' + w.key]: { k: 'assetCat', name, kind: 'weapon' },
        ['t:' + w.key]: { k: 'assetType', name: w.text, cat: 'new:' + name },
      }));
      setType(w, 'new:' + name);
    } else {
      setCreates((c) => ({ ...c, ['t:' + w.key]: { k: 'assetType', name: w.text, cat } }));
      setType(w, cat);
    }
  };
  const createPlace = (w: WWord) =>
    setCreates((c) => ({
      ...c,
      ['p:' + w.key]: { k: 'placeWord', name: w.text, means: w.value as PlaceWord['means'] },
    }));
  return {
    prof,
    creates,
    setCreates,
    dirty,
    setDirty,
    ask,
    setAsk,
    setRole,
    setCat,
    setPick,
    setType,
    setPlace,
    setHolder,
    createType,
    createPlace,
  };
}
