// Who comes into a report: the candidates and the rows of the form.
//
// Purpose: `candidates` (who passes the filters: people, cadres, statuses, duties, weapons, weapon moves, «Κενό»),
//   `rowsOf` (with «Πάντα μέσα», the count and the order) and `alwaysOf`.
// Does NOT: do the random draw (randomDraw.ts) or test one filter (condTest.ts).
// Owner layer: core/reports (pure: no fs, no Electron, no React); imports core/lib, core/model, core/duty,
//   core/weapons, core/people, core/cadre, core/reports/condTest, core/reports/conds, core/reports/kinds,
//   core/reports/options, core/reports/rowInfo, core/reports/rowTypes, core/reports/sortRows.
// Why: `candidates`, `soldiersOf` and `rowsOf` call each other (a table of rows from a filter and the kinds with one
//   row per status ask who the soldiers are), so they stay together.
// Covering tests: test/report-blank.test.ts, test/reports-flow.test.ts, test/reports-phase3.test.ts,
//   test/reports-sheets.test.ts.
import { svcIds } from '../model/splitLy';
import { cadreOn } from '../people/strengthDay';
import { ownWords } from '../people/ownSearch';
import type { OwnField } from '../model/ownField';
import type { ISODate } from '../lib/dates';
import { collator, norm, normGreek } from '../lib/text';
import { TYPES } from '../model/status';
import { unitOf } from '../model/settingsAccess';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import type { Post } from '../model/duty';
import { personMap, seatMap, strengthOn } from '../duty/indexes';
import { postBy, postsOn } from '../duty/posts';
import { dayGuards } from '../duty/liveGuards';
import { statusesOn } from '../duty/statuses';
import { weaponMatch } from '../weapons/weaponInfo';
import { movesAll } from '../weapons/weaponSheets';
import { live } from '../people/kinds';
import { byPlace } from './religions';
import { byEid } from './eids';
import { eidsOf, ownPass } from './ownConds';
import { byEke, ekeOn } from './eke';
import { cadreStateOn, orderedCadre } from '../cadre/cadre';
import { rosterMatch } from '../people/rosterLists';
import type { RosterFilter } from '../model/lists';
import type { Report, RepPick, StCat } from '../model/reportTypes';
import { condTest } from './condTest';
import { condGroups, passGroup } from './conds';
import { manualKind, srcSort, blankN } from './kinds';
import { DEF_CATS } from './options';
import { wInfo } from './rowInfo';
import { type Row, blankRow, type WhoAt, whoOf, type StatusRow, type DutyRow, dutyRow, type MoveRow } from './rowTypes';
import { sortRows } from './sortRows';

// the soldier filters without the «who» filters (for the kinds with one row per status, post or move)
const soldiersPick = (pk: RepPick): RepPick => ({
  ...pk,
  from: 'all',
  noDuty: false,
  need: undefined,
  not: undefined,
  or: undefined,
  mode: 'all',
});
/** The user's own rows of a «Κενός πίνακας»: `pick.n`; a table of an analysis has as many as the analysis gave (no limit of 200). */
const ownRows = (r: Pick<Partial<Report>, 'src' | 'ana' | 'rec'>, n: unknown): number =>
  r.ana || r.rec ? Math.max(0, Math.round(Number(n)) || 0) : blankN(n, r.src);
// The text of a saved list («Αποθήκευση»): the card's words and those of the own fields.
const viewWords = (p: Person, text: string, own?: readonly OwnField[]): boolean => {
  const q = normGreek(text);
  return (
    normGreek([p.last, p.first, p.rank, p.origin, p.post, p.role].join(' ')).includes(q) ||
    !!ownWords(own, 'p')
      .get('p:' + p.id)
      ?.includes(q)
  );
};

/** Those who pass the filters (before «πόσοι»), in the «Δυναμολόγιο» order (alphabetical). */
export function candidates(
  s: AppState,
  r: Pick<Report, 'kind' | 'pick'> & Pick<Partial<Report>, 'who' | 'src' | 'sort' | 'sortBy' | 'ana' | 'rec'>,
  d: ISODate,
): Row[] {
  const pk = r.pick;
  if (r.kind === 'blank') {
    const pm = r.who?.some(Boolean) ? personMap(s.people) : undefined;
    // rows from a filter: first those who pass the table's filters (all of them), then the user's own
    const top: Row[] = r.src
      ? rowsOf(s, { kind: r.src, pick: { ...pk, mode: 'all' }, sort: srcSort(r.src, r.sort || 'pick'), sortBy: r.sortBy }, d)
      : [];
    return [
      ...top.map((x, i) => blankRow(i, { kind: r.src, x } as WhoAt, -1)),
      ...Array.from({ length: ownRows(r, pk.n) }, (_, j) => blankRow(top.length + j, whoOf(s, r.who?.[j], pm), j)),
    ];
  }
  if (r.kind === 'status') {
    const cats = new Set(pk.cats?.length ? pk.cats : DEF_CATS);
    const pm = personMap(s.people);
    const people = new Set(candidates(s, { kind: 'people', pick: soldiersPick(pk) }, d).map((p) => p.id));
    const out: StatusRow[] = [];
    for (const st of live(s)) {
      if (!cats.has(TYPES[st.type]?.cat as StCat) || !people.has(st.pid)) continue;
      if (pk.types?.length && !pk.types.includes(st.type)) continue;
      if (
        pk.when === 'new'
          ? st.from !== d
          : pk.when === 'from'
            ? st.to < d && !st.open
            : st.from > d || (st.to < d && !st.open)
      )
        continue;
      const p = pm.get(st.pid);
      if (!p) continue;
      out.push({ ...p, id: st.id, pid: p.id, st, p });
    }
    return out.sort(
      (a, b) =>
        collator.compare(a.last, b.last) || collator.compare(a.first, b.first) || (a.st.from < b.st.from ? -1 : 1),
    );
  }
  if (r.kind === 'duty') return dutyRows(s, pk, d);
  if (r.kind === 'wmove') return moveRows(s, pk, d);
  // Weapons: as the soldiers, with the filter of the «Οπλισμός» tab («Να παραδώσουν»: also those out of the strength)
  if (r.kind === 'weapon') {
    const wf = pk.wf || 'with';
    const info = wInfo(s, d);
    const base =
      wf === 'return'
        ? byOwn(s, pk, d, s.people.filter((p) => !p.active))
        : (candidates(s, { kind: 'people', pick: pk }, d) as Person[]);
    return base
      .filter((p) => weaponMatch(wf, p, info))
      .sort((a, b) => collator.compare(a.last, b.last) || collator.compare(a.first, b.first));
  }
  if (r.kind === 'cadre') {
    const list = orderedCadre(s.cadreList || []).filter((c) => cadreOn(c, d));
    const own = ownPass(s, pk, d);
    return byEid(list, pk).filter(
      // + cadre specialty (Michael 24/11)
      (c) => (pk.from !== 'present' || !cadreStateOn(s, c.id, d)) && (!own || own('c:' + c.id)),
    );
  }
  const view = pk.view ? (s.settings.views || []).find((v) => v.id === pk.view) : undefined;
  let list: Person[] = pk.from === 'inactive' ? s.people.filter((p) => !p.active) : strengthOn(s, d);
  const gs = condGroups(pk);
  if (gs.length > 1) {
    const t = condTest(s, d, pk.stNew);
    list = list.filter((p) => gs.some((g) => passGroup(t, g, p)));
  } // OR between the groups; an empty group = everyone passes
  else if (gs[0].need.length || gs[0].not.length) {
    const t = condTest(s, d, pk.stNew);
    list = list.filter((p) => passGroup(t, gs[0], p));
  }
  if (view)
    list = list.filter(
      (p) =>
        (view.room == null || p.room === view.room) &&
        (view.unit === 'all' || !view.unit || unitOf(p, s.settings) === view.unit) &&
        (!view.filter ||
          view.filter === 'all' ||
          rosterMatch(view.filter as RosterFilter, p, statusesOn(s.statuses, p.id, d), d, s.ownFields)) &&
        (!view.q || viewWords(p, view.q, s.ownFields)),
    );
  if (pk.never?.length) {
    const nv = new Set(pk.never);
    list = list.filter((p) => !nv.has(p.id));
  }
  if (pk.si?.length) {
    const si = new Set(pk.si.map(norm));
    list = list.filter((p) => si.has(norm(p.si)));
  }
  list = byOwn(s, pk, d, byEke(byEid(byPlace(list, pk), pk), pk, s, d));
  return [...list].sort((a, b) => collator.compare(a.last, b.last) || collator.compare(a.first, b.first));
}
// the conditions on own fields of soldiers
function byOwn(s: AppState, pk: RepPick, d: ISODate, list: Person[]): Person[] {
  const own = ownPass(s, pk, d);
  return own ? list.filter((p) => own('p:' + p.id)) : list;
}
// A filter that only soldiers can pass: then a cadre member on a seat or with a weapon is out. The own fields are not one
// of them (a field can be for στελέχη too).
const soldierOnly = (s: AppState, pk: RepPick): boolean =>
  !!(pk.view || pk.si?.length || pk.rooms?.length || pk.religions?.length || eidsOf(pk)?.length || ekeOn(s, pk));

// Duties: the posts of the day in the ΦΡΟΥΡΑ order (and those that have someone but are no longer in the form)
function dutyRows(s: AppState, pk: RepPick, d: ISODate): DutyRow[] {
  const soldier = soldierOnly(s, pk);
  const own = ownPass(s, pk, d);
  const ok = soldier || own ? soldiersOf(s, pk, d) : null;
  const pm = seatMap(s); // and cadres in a post (Michael, 26/10)
  const blocks = pk.blocks?.length ? new Set(pk.blocks.flatMap(svcIds)) : null;
  const g = dayGuards(s, d) || {};
  const posts = postsOn(s.settings, d);
  const have = new Set(posts.map((x) => x.k));
  const passes = (p: NonNullable<DutyRow['p']>): boolean =>
    p.cid ? !soldier && (!own || own('c:' + p.cid)) : !ok || ok.has(p.id);
  const out: DutyRow[] = [];
  for (const po of [
    ...posts,
    ...Object.keys(g)
      .filter((k) => !have.has(k))
      .map((k) => postBy(s, k))
      .filter((x): x is Post => !!x),
  ]) {
    if (blocks && !blocks.has(po.block)) continue;
    const row = dutyRow(pm, po, g[po.k]);
    if (row.p ? passes(row.p) : pk.empty && !soldier && !own) out.push(row);
  }
  return out;
}
// Weapon moves of the day (exits, entries, those still out), in the order they went out
function moveRows(s: AppState, pk: RepPick, d: ISODate): MoveRow[] {
  const ok = soldiersOf(s, pk, d);
  const pm = seatMap(s);
  const soldier = soldierOnly(s, pk); // cadres (armed duty) only without a soldier filter
  const own = ownPass(s, pk, d);
  const out: MoveRow[] = [];
  for (const m of movesAll(s, d)) {
    if (pk.open && m.inDay && m.inDay <= d) continue;
    const p = pm.get(m.pid);
    if (p && (p.cid ? !soldier && (!own || own('c:' + p.cid)) : ok.has(p.id))) out.push({ ...p, id: m.id, pid: p.id, p, m });
  }
  return out;
}
// soldiers who pass the «Δυναμολόγιο» filters (list, rooms, Σ.Ι.): for the kinds with one row per status, post or move
function soldiersOf(s: AppState, pk: RepPick, d: ISODate): Set<number> {
  return new Set(candidates(s, { kind: 'people', pick: soldiersPick(pk) }, d).map((p) => p.id as number));
}
/** «Πάντα μέσα»: they come in whatever the filters say (not those who are also in «Ποτέ»). */
export function alwaysOf(s: AppState, r: Pick<Report, 'kind' | 'pick'>): Person[] {
  if (!manualKind(r.kind) || !r.pick.always?.length) return [];
  const pm = personMap(s.people);
  const nv = new Set(r.pick.never || []);
  return r.pick.always.map((id) => pm.get(id)).filter((p): p is Person => !!p && !nv.has(p.id));
}
/**
 * The rows of the form without the random pick (that is made on the screen, so what you saw is what comes out): the
 * «always in» ones, then the candidates, cut to `n` in 'first' mode, in the order of `sort`.
 */
export function rowsOf(
  s: AppState,
  r: Pick<Report, 'kind' | 'pick' | 'sort'> & Pick<Partial<Report>, 'who' | 'src' | 'sortBy' | 'ana' | 'rec'>,
  d: ISODate,
): Row[] {
  const a = alwaysOf(s, r);
  const aIds = new Set(a.map((p) => p.id));
  const c = [...a, ...candidates(s, r, d).filter((x) => !aIds.has(x.id as number))];
  const n = r.pick.mode === 'all' ? c.length : Math.max(0, r.pick.n || 0);
  return sortRows(r.pick.mode === 'first' ? c.slice(0, n) : c, r.sort, s, r.kind, r.sortBy);
}
