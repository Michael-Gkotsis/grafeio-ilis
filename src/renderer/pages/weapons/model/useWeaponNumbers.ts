// Numbers around the rows of the «Όπλα ανά άτομο» table.
// Purpose: `useOutNumbers` = the filter counts, the reason chips and the weapons out; `useTicked` = what the ticked
//   people can do and the header tick.
// Does NOT: build the rows (useWeaponList) or save anything.
// Owner layer: renderer/pages/weapons. Why: kept `useWeaponList` under the size limit.
// Covering test: test/weapons-look-rules.test.ts.
import { useEffect, useMemo } from 'react';
import { cadreSeats } from '../../../../shared/rules';
import type { Person } from '../../../../shared/domain';
import { canOut, goneOut, outSplit, weaponsOut, type WeaponInfo } from '../../../../shared/weapons';
import type { Asset } from '../../../../core/model/assets';
import { filterCounts } from './view';
import { outHere, reasonChips } from './look';
import type { WeaponBase } from './useWeaponBase';
import type { WeaponSelection } from './useWeaponSelection';

/** The counts of the filter line, the reasons of «Εκτός» and the weapons out (the same number as the «Κινήσεις» tab). */
export function useOutNumbers(base: WeaponBase, place: (p: Person) => boolean, seconds: Map<number, Asset[]>) {
  const { state, info, unit, room } = base;
  // Out now counts also cadre in an armed duty and deleted people with an open move; they have no row or room, so only
  // with no unit or room filter.
  const armPpl = useMemo(
    () => [...state.people, ...cadreSeats(state), ...goneOut(state)],
    [state.people, state.cadreList, state.gone, state.weaponLog],
  );
  const here = useMemo(
    () => (unit === 'all' && room == null ? armPpl : state.people.filter(place)),
    [armPpl, unit, room, state.people, state.settings.rooms],
  );
  const counts = useMemo<Record<string, number>>(
    () => ({ ...filterCounts(state.people, place, info, seconds), out: outHere(here, info) }),
    [state.people, info, unit, room, state.settings.rooms, seconds, here],
  );
  const reasons = useMemo(() => reasonChips(here, info), [here, info]);
  const outN = useMemo(() => weaponsOut(armPpl, info).length, [armPpl, info]);
  // Weapons of cadre that are out have no row here: the list says where they are.
  const cadreOut = useMemo(
    () => (unit === 'all' && room == null ? weaponsOut(cadreSeats(state), info).length : 0),
    [state.cadreList, info, unit, room],
  );
  const goneN = useMemo(
    () => (unit === 'all' && room == null ? goneOut(state).length : 0),
    [state.gone, state.weaponLog, unit, room],
  );
  return { counts, reasons, outN, cadreOut, goneN };
}

/** The ticked people: who can go out, who is hidden by the filter, and the header tick. */
export function useTicked(
  rows: Person[],
  selection: WeaponSelection,
  info: WeaponInfo,
  people: Person[],
  cadre: Person[],
) {
  const { sel, setOnlySel } = selection;
  // the cadre are ticked only on the κάτοψη; the table has no row for them
  const selCadre = cadre.filter((p) => sel.has(p.id));
  const selP = people.filter((p) => sel.has(p.id)).concat(selCadre);
  const sp = outSplit(selP, info);
  const selIn = sp.go; // the ticked who can go out
  const hidN = selP.length - selCadre.length - rows.filter((p) => sel.has(p.id)).length;
  const cadreN = selCadre.length;
  const selOut = selP.map((p) => info.moves.get(p.id)).filter(Boolean) as { id: string }[];
  // Header tick: those shown AND able to go out; if nobody (e.g. filter «Εκτός οπλοβαστού»), those out, for ΕΝΤΟΣ.
  const tickable = useMemo(() => {
    const g = rows.filter((p) => canOut(p, info));
    return g.length ? g : rows.filter((p) => info.moves.has(p.id));
  }, [rows, info]);
  const allSel = tickable.length > 0 && tickable.every((p) => sel.has(p.id));
  useEffect(() => {
    if (!sel.size) setOnlySel(false);
  }, [sel]);
  return { selP, sp, selIn, hidN, cadreN, selOut, tickable, allSel };
}
