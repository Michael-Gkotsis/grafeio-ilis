// Έντυπα: who is in a form for a day. Everybody who passes the filters and, for a random form, the draw of now
// (draw all again, draw one again, take one out, add anybody by name).
// Purpose: `usePick`, `PickModel`.
// Does NOT: hold the rules (core/reports: `candidates`, `drawRows`, `refillDraw`, `keepDraw`, `replaceOne`) or draw
//   the list (ui/PickList.tsx).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts with the same logic; the one long hook is
//   now three hooks called in the same order.
// Covering test: test/reports-keepdraw.test.ts, test/reports-flow.test.ts, test/rep-page.test.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { RepHistEntry } from '../../../../shared/api';
import type { AppState, Person } from '../../../../shared/domain';
import {
  alwaysOf,
  candidates,
  drawRows,
  keepDraw,
  manualKind,
  matchGroup,
  recentIds,
  refillDraw,
  replaceOne,
  sortRows,
  type Report,
  type Row,
} from '../../../../shared/reports';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { formRows } from '../../../../core/reports/recResolve';

type Id = number | string;

/** Filter groups («Ή»): the group each person falls in (id → 0, 1…), for the mark «Ομ. K» in the list. */
const gmapOf = (state: AppState, r: Pick<Report, 'kind' | 'pick'>, pool: Row[], d: string): Map<Id, number> | null => {
  if (!r.pick.or?.length || (r.kind !== 'people' && r.kind !== 'weapon')) return null;
  const f = matchGroup(state, r.pick, d);
  return new Map(pool.map((x) => [x.id, f(x as Person)]));
};

// A list main keeps per form (the Ιστορικό, how many times each person came out), asked while `dep` is set.
// null = not needed, or not here yet; a failed call gives `empty`.
function useAsked<T>(dep: unknown, id: string, ask: (id: string) => Promise<T>, empty: T): T | null {
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    if (!dep) {
      setValue(null);
      return;
    }
    let live = true;
    ask(id).then(
      (v) => {
        if (live) setValue(v || empty);
      },
      () => {
        if (live) setValue(empty);
      },
    );
    return () => {
      live = false;
    };
    // `ask` and `empty` are the same for the life of the hook
  }, [dep, id]);
  return value;
}

interface DrawIn {
  state: AppState;
  r: Report;
  pool: Row[];
  always: Row[];
  poolKey: string;
  ready: boolean;
  times: Record<string, number> | null;
  init?: Id[] | null;
}

// The random draw. `init` = the draw the user already saw (from the form page) instead of a new one. When the filters
// or the count change, the draw keeps the people who still pass; it starts again only with «⟳ Ξανά τυχαία» (`seed`).
function useDraw({ state, r, pool, always, poolKey, ready, times, init }: DrawIn) {
  const random = r.pick.mode === 'random';
  const fair = random && !!r.pick.fair;
  const [seed, setSeed] = useState(0);
  const [rand, setRand] = useState<Row[]>([]);
  const initRef = useRef(init?.length ? init : null);
  const seedRef = useRef(-1);
  const added = useRef(new Set<Id>()); // the people added by name: they stay when the filters change
  useEffect(() => {
    if (!random || !ready) return;
    const keep = initRef.current;
    initRef.current = null;
    const got = keep && keepDraw(pool, keep, manualKind(r.kind) ? state.people : []);
    if (got) {
      setRand(got);
      seedRef.current = seed;
      return;
    }
    const tm = fair ? times! : undefined;
    const n = r.pick.n || 0;
    if (seedRef.current === seed) {
      const nv = new Set(r.pick.never || []);
      const stays = (x: Row) =>
        added.current.has(x.id) && !nv.has(x.id as number) && !always.some((a) => a.id === x.id);
      setRand((prev) => refillDraw(prev, [...always, ...prev.filter(stays)], pool, n, !!r.pick.even, Math.random, tm));
    } else {
      seedRef.current = seed;
      added.current.clear();
      setRand(drawRows(always, pool, n, !!r.pick.even, Math.random, tm));
    }
    // the pool and the people who are always in are followed through `poolKey`
  }, [poolKey, random, r.pick.n, r.pick.even, seed, ready, times]);
  return { rand, setRand, added, reroll: () => setSeed((x) => x + 1) };
}

interface RowsIn {
  state: AppState;
  r: Report;
  d: string;
  pk: string;
  pool: Row[];
  rand: Row[];
  extra: number[];
  drop: Id[];
}

// The rows of the form: the people of the draw with their data of now (the draw keeps only who), or everybody who
// passes the filters without those taken out and with those added this time.
function useRows({ state, r, d, pk, pool, rand, extra, drop }: RowsIn): Row[] {
  const random = r.pick.mode === 'random';
  return useMemo(() => {
    const byId = new Map<Id, Row>([...state.people, ...pool].map((x) => [x.id, x]));
    if (!random) {
      const base = formRows(state, r, d).filter((x) => !drop.includes(x.id));
      const have = new Set(base.map((x) => x.id));
      const add = extra
        .filter((id) => !have.has(id))
        .map((id) => byId.get(id))
        .filter((x): x is Row => !!x);
      return add.length ? sortRows([...base, ...add], r.sort, state, r.kind, r.sortBy) : base;
    }
    return sortRows(
      rand.map((x) => byId.get(x.id) || x),
      r.sort,
      state,
      r.kind,
      r.sortBy,
    );
    // the pick is followed through its text `pk`; a table of records (`r.rec`) has its own conditions and its own day
  }, [random, rand, pool, r.sort, r.sortBy, state, r.kind, r.rec, r.tday, pk, d, extra, drop]);
}

/** What `usePick` gives: the pool, the rows of now and the actions of the list. */
export interface PickModel {
  /** Everybody who passes the filters (without those who came out in the last days, when the form says so). */
  pool: Row[];
  /** The filter group of each person, or null when the form has one group. */
  gm: Map<Id, number> | null;
  d: string;
  rows: Row[];
  random: boolean;
  /** The form takes people by name only (no filters). */
  manual: boolean;
  /** How many times each person came out (by ΕΣΣΟ id), when the draw puts first those who came out less. */
  times: Record<string, number> | null;
  /** How many people stay out because they came out in the last days. */
  recent: number;
  reroll: () => void;
  replace: (id: Id) => void;
  remove: (id: Id) => void;
  add: (id: number) => void;
}

/**
 * Who is in the form `r` on the day `d`. `init` = the draw the user already saw, kept instead of a new one.
 * @see test/reports-keepdraw.test.ts
 */
export function usePick(r: Report, d: string, init?: Id[] | null): PickModel {
  const { state } = useStore();
  const toast = useToast();
  const pk = JSON.stringify(r.pick);
  const random = r.pick.mode === 'random';
  const fair = random && !!r.pick.fair;
  const gap = random ? r.pick.gap || 0 : 0;
  // «όχι όσοι βγήκαν τις τελευταίες Ν μέρες»: from the Ιστορικό of the form
  const hist = useAsked<RepHistEntry[]>(gap, r.id, (id) => window.api.repHist(id), []);
  const recent = useMemo(() => (gap && hist ? recentIds(hist, d, gap) : null), [gap, hist, d]);
  const always = useMemo(() => alwaysOf(state, r), [state, r.kind, pk]);
  const pool = useMemo(() => {
    const c = candidates(state, r, d);
    return recent ? c.filter((x) => !recent.has(x.id)) : c;
  }, [state, r.kind, pk, d, recent]);
  const gm = useMemo(() => gmapOf(state, r, pool, d), [state, r.kind, pk, pool, d]);
  const poolKey = useMemo(() => pool.map((x) => x.id).join() + '|' + always.map((x) => x.id).join(), [pool, always]);
  // «Πρώτα όσοι βγήκαν λιγότερες φορές»: how many times each one came out in this form (from main, by ΕΣΣΟ)
  const times = useAsked<Record<string, number>>(fair, r.id, (id) => window.api.repTimes(id), {});
  const ready = (!fair || !!times) && (!gap || !!hist);
  const { rand, setRand, added, reroll } = useDraw({ state, r, pool, always, poolKey, ready, times, init });
  // not random: the people added or taken out this time
  const [extra, setExtra] = useState<number[]>([]);
  const [drop, setDrop] = useState<Id[]>([]);
  const rows = useRows({ state, r, d, pk, pool, rand, extra, drop });
  const replace = (id: Id) => {
    const i = rand.findIndex((x) => x.id === id);
    if (i < 0) return;
    const nx = replaceOne(rand, i, pool, Math.random, fair && times ? times : undefined);
    if (nx) setRand(nx);
    else toast({ text: 'Δεν υπάρχει άλλος που να περνά τους όρους.' });
  };
  const remove = (id: Id) => {
    if (random) setRand((x) => x.filter((y) => y.id !== id));
    else {
      setDrop((x) => [...x, id]);
      setExtra((x) => x.filter((y) => y !== id));
    }
  };
  const add = (id: number) => {
    const p = state.people.find((x) => x.id === id);
    if (!p) return;
    if (random) {
      added.current.add(id);
      setRand((x) => (x.some((y) => y.id === id) ? x : [...x, p]));
    } else {
      setExtra((x) => [...x, id]);
      setDrop((x) => x.filter((y) => y !== id));
    }
  };
  const manual = manualKind(r.kind);
  return {
    pool,
    gm,
    d,
    rows,
    random,
    manual,
    times: fair ? times : null,
    recent: recent ? recent.size : 0,
    reroll,
    replace,
    remove,
    add,
  };
}
