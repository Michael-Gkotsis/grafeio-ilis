// The rows of the registry tabs «Μητρώο όπλων» and «Υλικό»: what the filters show and the counts next to them.
// Purpose: `useRegistryRows` gives the rows for a mode (weapons or material, never vehicles), a category, a state filter,
//   a list of types and a search text; also the counts of the chips, the categories and the summary line.
// Does NOT: hold the choices (useRegistry.tsx) or draw anything.
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/assets.ts RegistryView, #382, Michael 24/11).
// Covering test: test/oplismos-redesign.test.ts, test/screens-assets.test.ts.
import { useCallback, useMemo } from 'react';
import {
  ASSET_FILTERS,
  assetCfgOf,
  assetView,
  registry,
  type AssetFilter,
  type AssetRow,
} from '../../../../core/assets/assets';
import { nowReader } from '../../../../core/assets/weaponNow';
import { weaponInfo } from '../../../../core/weapons/weaponInfo';
import { nowHM } from '../../../../core/lib/dates';
import { normGreek } from '../../../../core/lib/text';
import { useStore } from '../../../shared/model';
import { sideShown } from '../../../shared/lib/functions';
import { joinWords } from '../../../shared/lib/joinWords';

/** The filters of the register; the help of «Χρεωμένα» names only the open sides. */
function openChips(warn: number, st: Parameters<typeof sideShown>[0]): ReturnType<typeof ASSET_FILTERS> {
  const holders = joinWords([sideShown(st, 'p') && 'στρατιώτη', sideShown(st, 'c') && 'στέλεχος'], 'ή');
  return ASSET_FILTERS(warn).map(([k, l, help]) => [k, l, k === 'held' ? 'Χρεωμένα σε ' + holders : help]);
}

/** The two tabs. */
export type RegistryMode = 'weapon' | 'material';

/** What the user chose. */
export interface RegistryChoice {
  mode: RegistryMode;
  cat: string;
  filter: AssetFilter;
  types: string[];
  /** The search text (already deferred). */
  q: string;
}

/** What each item is doing now (out of the rack, away, in repair): one reader for the list and the card. */
function useNowReader(state: Parameters<typeof nowReader>[0] & Parameters<typeof weaponInfo>[0], today: string) {
  return useMemo(
    () => nowReader(state, weaponInfo(state, today, nowHM())),
    [
      state.people,
      state.cadreList,
      state.assets,
      state.settings,
      state.weaponLog,
      state.guards,
      state.dutyLog,
      state.rules,
      state.dutyFix,
      today,
    ],
  );
}

/** Each weapon or item type of the rows with its count, by name. */
function typesOf(rows: AssetRow[]): { n: string; c: number }[] {
  const m = new Map<string, { n: string; c: number }>();
  for (const r of rows) {
    if (!r.a.type) continue;
    const k = normGreek(r.a.type);
    const o = m.get(k);
    if (o) o.c++;
    else m.set(k, { n: r.a.type, c: 1 });
  }
  return [...m.values()].sort((a, b) => a.n.localeCompare(b.n, 'el', { numeric: true }));
}

/** The hook. */
export function useRegistryRows({ mode, cat, filter, types, q }: RegistryChoice) {
  const { state, today } = useStore();
  const cfg = useMemo(() => assetCfgOf(state.settings, state), [state.settings, state.people, state.cadreList]);
  // `live`: «ΑΠΩΝ» in the place when the weapon is with a duty outside the camp
  const all = useMemo(
    () => registry(state, { day: today, hm: nowHM() }),
    [
      state.people,
      state.cadreList,
      state.assets,
      state.settings,
      state.guards,
      state.dutyLog,
      state.rules,
      state.dutyFix,
      today,
    ],
  );
  const now = useNowReader(state, today);
  const mine = useMemo(() => all.filter((r) => (r.cat ? r.cat.kind === mode : mode === 'weapon')), [all, mode]);
  const kinds = useMemo(() => cfg.cats.filter((c) => c.kind === mode), [cfg, mode]);
  const tset = useMemo(() => new Set(types.map(normGreek)), [types]);
  const view = useCallback(
    (o: { cat?: string; filter: AssetFilter }) => assetView(state, { ...o, q, kinds: [mode] }, today, all),
    [state.people, state.cadreList, state.assets, state.settings, q, today, all, mode],
  );
  const base = useMemo(() => view({ cat: cat || undefined, filter }), [view, cat, filter]);
  const rows = useMemo(() => (tset.size ? base.filter((r) => tset.has(normGreek(r.a.type))) : base), [base, tset]);
  // the types of the rows now shown (before the type filter), for the list of the «Τύπος» menu
  const typeList = useMemo(() => typesOf(base), [base]);
  const chips = useMemo(() => openChips(cfg.warnDays, state.settings), [cfg.warnDays, state.settings]);
  const fcounts = useMemo(
    () =>
      Object.fromEntries(
        chips.map(([k]) => [
          k,
          view({ cat: cat || undefined, filter: k }).filter((r) => !tset.size || tset.has(normGreek(r.a.type))).length,
        ]),
      ),
    [view, cat, chips, tset],
  );
  const ccounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of view({ filter })) m.set(r.a.cat, (m.get(r.a.cat) || 0) + 1);
    return m;
  }, [view, filter]);
  const held = mine.filter((r) => r.a.holder && (r.a.holder.k === 'person' || r.a.holder.k === 'cadre')).length;
  const free = mine.filter((r) => !r.a.holder).length;
  const repair = mine.filter((r) => r.a.state === 'repair' || r.a.state === 'immobile').length;
  return {
    state,
    today,
    cfg,
    all,
    now,
    view,
    mine,
    kinds,
    tset,
    base,
    rows,
    typeList,
    chips,
    fcounts,
    ccounts,
    held,
    free,
    repair,
  };
}

/** Everything the registry parts read from the rows hook. */
export type RegistryRows = ReturnType<typeof useRegistryRows>;
/** One row (for the types of the callers). */
export type RegistryRow = AssetRow;
