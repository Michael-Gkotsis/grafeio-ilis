// Third part of the state of the «Οπλισμός» screen: the rows of the table and the numbers around them.
// Purpose: `useWeaponList`: the weapon types, the platoons, the filter counts, the rooms, the sorted `rows`, who is
//   out now and why, the people the search text names (`hits`), who can go out of the ticked, and the header tick.
// Does NOT: save or select anything (useWeaponSave / useWeaponActions do).
// Owner layer: renderer/pages/weapons. Why: moved verbatim from screens/weapons.ts (Phase 6); every `useMemo` keeps the
//   dependency list it always had (a new list would redraw all rows).
// Covering test: test/screens-main.test.ts, test/perf.test.ts.
import { useMemo } from 'react';
import { useOpenFrom, useShownUnit } from '../../../shared/model';
import { listOf } from '../../../../shared/ranks';
import type { Asset } from '../../../../core/model/assets';
import { platoonShort, platoonsOf, roomNums, type Person } from '../../../../shared/domain';
import {
  scanFind,
  secondShown,
  secondWeapons,
  weaponKey,
  type WeaponFilter,
  type WeaponInfo,
} from '../../../../shared/weapons';
import { roomCounts, weaponPlace, weaponRows } from './view';
import { hitLine } from './look';
import { useOutNumbers, useTicked } from './useWeaponNumbers';
import { cadreSeats } from '../../../../shared/rules';
import type { WeaponBase } from './useWeaponBase';
import type { WeaponSelection } from './useWeaponSelection';

/**
 * The list that scrolls: the lines of the people (`ri` = place in `rows`) and under each the second weapons that fit the
 * filter (`items`, `null` when there are none), and how many second weapons the people in strength hold (`secN`).
 */
function useSecondLines(
  rows: Person[],
  seconds: Map<number, Asset[]>,
  filter: WeaponFilter,
  info: WeaponInfo,
  onlyS: boolean,
  people: Person[],
) {
  const items = useMemo(() => {
    if (!seconds.size) return null;
    const out = rows.flatMap((p, ri): { p: Person; ri: number; a?: Asset }[] => [
      { p, ri },
      ...(onlyS
        ? []
        : (seconds.get(p.id) || []).filter((a) => secondShown(filter, p, a, info)).map((a) => ({ p, ri, a }))),
    ]);
    return out.length > rows.length ? out : null;
  }, [rows, seconds, filter, info, onlyS]);
  const secN = useMemo(
    () => [...seconds].reduce((n, [pid, l]) => n + (people.find((x) => x.id === pid)?.active ? l.length : 0), 0),
    [seconds, people],
  );
  return { items, secN };
}

/** The rows and the numbers around them. */
export function useWeaponList(base: WeaponBase, selection: WeaponSelection) {
  const { state, info, lists, filter, unit, room, sort, reasonF, dq } = base;
  const { sel, onlySel, rowsRef } = selection;
  const types = useMemo(() => listOf(lists, 'weaponTypes'), [lists]);
  const unitShown = useShownUnit();
  const UNITS = useMemo(
    () => [
      { value: 'all', label: unitShown.all },
      ...platoonsOf(state.settings).map((u) => ({
        value: platoonShort(u.name),
        label: platoonShort(u.name),
        tip: u.rooms.length ? 'Θάλαμοι ' + roomNums(state.settings, u.rooms) : 'Χωρίς θαλάμους',
      })),
    ],
    [state.settings.rooms, unitShown.all],
  );
  const place = (p: Person) => weaponPlace(p, unit, room, state.settings);
  // the second weapons of the register: a line under the person, read-only (they change in the register)
  const seconds = useMemo(() => secondWeapons(state), [state.people, state.cadreList, state.assets, state.settings]);
  const { counts, reasons, outN, cadreOut, goneN } = useOutNumbers(base, place, seconds);
  // A seat, a weapon number or an ΑΣΜ in the search box: Enter ticks him (the rules of the old pick box).
  const hits = useMemo(() => scanFind(dq, state.people).hits, [dq, state.people]);
  const rooms = useMemo(() => roomCounts(state.people), [state.people]);
  const onlyS = onlySel && sel.size > 0;
  const rows = useMemo(
    () =>
      weaponRows({
        people: state.people,
        place,
        filter,
        info,
        dq,
        reasonF,
        onlySel: onlyS,
        sel,
        sort,
        seconds,
        settings: state.settings,
        extra: new Set(hits.map((p) => p.id)),
      }),
    [state.people, info, filter, dq, unit, room, sort, state.settings.rooms, onlyS, onlyS && sel, reasonF, seconds, hits],
  );
  const { items, secN } = useSecondLines(rows, seconds, filter, info, onlyS, state.people);
  rowsRef.current = rows;
  const openP = useOpenFrom(rows);
  const total = state.people.filter((p) => p.active).length;
  const ticked = useTicked(rows, selection, info, state.people, cadreSeats(state));
  const armedN = state.people.filter((p) => p.active && weaponKey(p.weapon)).length;
  return {
    types,
    UNITS,
    counts,
    rooms,
    onlyS,
    rows,
    items,
    secN,
    openP,
    total,
    outN,
    cadreOut,
    goneN,
    reasons,
    hits,
    hit: hitLine(hits, info, sel),
    ...ticked,
    armedN,
  };
}

/** Everything `useWeaponList` returns. */
export type WeaponList = ReturnType<typeof useWeaponList>;
