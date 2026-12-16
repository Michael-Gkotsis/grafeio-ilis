// biome-ignore-all format: dense table-style code, kept line for line as in main (reformatted it breaks the size limits of rule 6)
// The unit's own ΗΚΑΙ columns: add, rename, delete, with checks.
//
// Purpose: `cleanHkCols` checks the list the user typed; `applyHkCols` saves it in `lists.hkCols` and, for every column
//   that was deleted, sends everything that used it back to its default, and says which in the history text.
// Does NOT: draw the settings card (renderer/features/hk-cols) or write the columns into the form (main/shared/forms).
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: ported from main (#356, Michael 17/11). When a column is deleted, the duties, the leave kinds, the declarations
//   of a prevented person and the duties and absences of the cadre that used it go back to the default; nobody is
//   lost from the ΗΚΑΙ (he counts in the default column).
// Covering test: test/hk-own-cols.test.ts.
import type { BlockDef } from '../model/duty';
import type { HkColDef, UserLists } from '../model/lists';
import type { Settings } from '../model/settings';
import type { AppState } from '../model/state';
import { TYPES } from '../model/status';
import { HK_A, HK_K, hkColsOf, HK_COLS_MAX, absKeysOf, hkColLabel, kolKeysOf } from './hkRows';
import { itemKey } from './ranks';
import { type HkInfoInput, cleanHkInfo, hkHeadsOf, hkInfoColsOf } from './hkInfoCols';

/** What the card sends for one column: no `key` = a new column. */
export interface HkColInput { key?: string; name: string; grp: 'kol' | 'abs'; short?: string }
export type { HkInfoInput };
/** PC.6b, both optional: `info` = the whole list of the columns with no group (missing = they stay as they are), `heads` = the whole list of the other headings (missing = they stay). */
export interface HkColsExtra { info?: HkInfoInput[]; heads?: Record<string, string> }
/** The longest name and short name of an own column. */
export const HK_COL_NAME_MAX = 40, HK_COL_SHORT_MAX = 12;
const clean = (v: string | undefined, max: number) => (v || '').replace(/\s+/g, ' ').trim().slice(0, max).trim();
const GRP_NAME = { kol: 'Κωλυόμενοι', abs: 'Απόντες' } as const;
// the names of the base columns (long and short): an own column cannot be called like them
const SYNOLO = itemKey('Σύνολο');
const BUILTIN = new Set([...HK_K, ...HK_A].flatMap(([, s, l]) => [itemKey(s), itemKey(l)]).filter(Boolean));

/**
 * Checks the whole list. The checks are here and not in the form: an error is an `Error` with a sentence in Greek.
 * @param before  the columns that exist now (their keys stay; a column without a known key gets a new `u<n>`)
 */
export function cleanHkCols(list: HkColInput[], before: HkColDef[], reserved: { keys: string[]; names: string[] } = { keys: [], names: [] }): HkColDef[] {
  if (list.length > HK_COLS_MAX) throw new Error('Το πολύ ' + HK_COLS_MAX + ' δικές σου στήλες');
  const have = new Set(before.map(x => x.key)), used = new Set<string>();
  let n = Math.max(0, ...[...before, ...list].map(x => +(/^u(\d+)$/.exec(x.key || '')?.[1] || 0)), ...reserved.keys.map(k => +(/^u(\d+)$/.exec(k)?.[1] || 0)));
  const out: HkColDef[] = []; const names = new Set<string>(reserved.names.map(itemKey));
  for (const x of list) {
    const name = clean(x.name, HK_COL_NAME_MAX); if (!name) throw new Error('Γράψε όνομα για τη στήλη');
    if (x.grp !== 'kol' && x.grp !== 'abs') throw new Error('Διάλεξε ομάδα για τη στήλη «' + name + '»');
    const k = itemKey(name);
    if (BUILTIN.has(k)) throw new Error('Υπάρχει ήδη στήλη «' + name + '» στην ΗΚΑΙ');
    if (k.startsWith(SYNOLO)) throw new Error('Το όνομα «' + name + '» μοιάζει με σύνολο· διάλεξε άλλο');
    if (names.has(k)) throw new Error('Έχεις ήδη στήλη «' + name + '»');
    names.add(k);
    let key = x.key && have.has(x.key) && !used.has(x.key) ? x.key : '';
    if (!key) key = 'u' + ++n;
    used.add(key);
    const short = clean(x.short, HK_COL_SHORT_MAX);
    out.push({ key, name, grp: x.grp, ...(short ? { short } : {}) });
  }
  return out;
}

const join = (l: string[]) => l.map(x => '«' + x + '»').join(', ');
// Drops the references to the deleted columns; returns the new state and what went back to the default (in plain Greek)
function dropRefs(s: AppState, gone: HkColDef[], lists: UserLists): { state: AppState; fell: string[] } {
  const g = new Map(gone.map(x => [x.key, x] as const)); const fell: string[] = [];
  const blocks: string[] = [], leave: string[] = [], cadreAbs: string[] = [], svc: string[] = [];
  const fixBlocks = (l?: BlockDef[]) => l?.map(b => { if (!b.hkCol || !g.has(b.hkCol)) return b; blocks.push(b.name); const { hkCol, ...r } = b; return r as BlockDef; });
  const st: Settings = { ...s.settings, lists };
  if (st.blocks) st.blocks = fixBlocks(st.blocks)!;
  if (st.blocksSpen) st.blocksSpen = fixBlocks(st.blocksSpen)!;
  if (st.phases) st.phases = st.phases.map(x => ({ ...x, blocks: fixBlocks(x.blocks) || x.blocks }));
  const fixItems = (id: 'leaveKinds' | 'cadreAbs', into: string[], def: (c: HkColDef) => string) => {
    const add = lists[id]?.add; if (!add?.some(x => x.col && g.has(x.col))) return;
    lists[id] = { ...lists[id], add: add.map(x => { if (!x.col || !g.has(x.col)) return x; into.push(x.name); const d = def(g.get(x.col)!); const { col, ...r } = x; return d ? { ...r, col: d } : r; }) };
  };
  fixItems('leaveKinds', leave, () => '');   // no column: the default of the leaves (Κανονικές)
  fixItems('cadreAbs', cadreAbs, c => (c.grp === 'abs' ? 'ka' : 'yp'));
  const cd = st.cadreDuty;
  if (cd?.groups?.some(x => x.services?.some(v => v.hkCol && g.has(v.hkCol)))) {
    st.cadreDuty = { ...cd, groups: cd.groups.map(x => ({ ...x, services: (x.services || []).map(v => { if (!v.hkCol || !g.has(v.hkCol)) return v; svc.push(v.name); return { ...v, hkCol: g.get(v.hkCol)!.grp === 'abs' ? 'ka' : 'yp' }; }) })) };
  }
  // «Στήλη ΗΚΑΙ ανά κατάσταση» and the ΣΤΕΠ column (Settings) go back to the default
  const typeFell: string[] = [];
  if (lists.stepCol && g.has(lists.stepCol)) { delete lists.stepCol; typeFell.push('ΣΤΕΠ'); }
  if (lists.typeCols) {
    const tc = { ...lists.typeCols };
    for (const k of Object.keys(tc) as (keyof typeof tc)[]) if (tc[k] && g.has(tc[k]!)) { delete tc[k]; typeFell.push(TYPES[k].label); }
    if (Object.keys(tc).length) lists.typeCols = tc; else delete lists.typeCols;
  }
  let stN = 0;
  const statuses = s.statuses.some(x => x.hkCol && g.has(x.hkCol)) ? s.statuses.map(x => { if (!x.hkCol || !g.has(x.hkCol)) return x; stN++; const { hkCol, ...r } = x; return r; }) : s.statuses;
  const uniq = (l: string[]) => [...new Set(l)];
  if (blocks.length) fell.push('οι υπηρεσίες ' + join(uniq(blocks)));
  if (leave.length) fell.push('τα είδη άδειας ' + join(uniq(leave)) + ' (στις Κανονικές)');
  if (cadreAbs.length) fell.push('οι απουσίες στελεχών ' + join(uniq(cadreAbs)));
  if (svc.length) fell.push('οι υπηρεσίες στελεχών ' + join(uniq(svc)));
  if (typeFell.length) fell.push('η στήλη ανά κατάσταση ' + join(typeFell));
  if (stN) fell.push(stN === 1 ? 'μία δήλωση κωλυόμενου' : stN + ' δηλώσεις κωλυόμενου');
  return { state: { ...s, statuses, settings: st }, fell };
}

/**
 * Saves the own columns: new, renamed, changed group, deleted (and what used a deleted column goes back to the default).
 * @param hk  the name of the ΗΚΑΙ in the unit
 * @returns the new state and the text of the history entry
 */
export function applyHkCols(s: AppState, input: HkColInput[], hk: string, extra: HkColsExtra = {}): { state: AppState; text: string } {
  const before = hkColsOf(s.settings.lists), infoBefore = hkInfoColsOf(s.settings.lists);
  const cols = cleanHkCols(input, before, { keys: infoBefore.map(x => x.key), names: infoBefore.map(x => x.name) });
  const lists: UserLists = { ...(s.settings.lists || {}) };
  // PC.6b: the columns with no group are kept when only the old card saves (`extra.info` missing); a sum loses the columns that were deleted
  const counts = [...kolKeysOf({ hkCols: cols }), ...absKeysOf({ hkCols: cols })].filter(k => k !== 'bl');
  const info = extra.info
    ? cleanHkInfo(extra.info, infoBefore, { keys: cols.map(x => x.key), names: new Set([...cols.map(x => itemKey(x.name)), ...BUILTIN]) }, counts)
    : infoBefore.flatMap(x => (x.sum ? (x.sum.some(k => !counts.includes(k)) ? (x.sum.filter(k => counts.includes(k)).length ? [{ ...x, sum: x.sum.filter(k => counts.includes(k)) }] : []) : [x]) : [x]));
  const all = [...cols, ...info];
  if (all.length) lists.hkCols = all; else delete lists.hkCols;
  const gone = before.filter(b => !cols.some(c => c.key === b.key));
  const bk = new Map(before.map(b => [b.key, b] as const));
  const parts: string[] = [];
  for (const c of cols) {
    const b = bk.get(c.key);
    if (!b) parts.push('νέα στήλη «' + c.name + '» (' + GRP_NAME[c.grp] + ')');
    else {
      const ch: string[] = [];
      if (b.name !== c.name) ch.push('όνομα «' + b.name + '» → «' + c.name + '»');
      if (b.grp !== c.grp) ch.push('ομάδα ' + GRP_NAME[b.grp] + ' → ' + GRP_NAME[c.grp]);
      if ((b.short || '') !== (c.short || '')) ch.push(c.short ? 'συντομία «' + c.short + '»' : 'χωρίς συντομία');
      if (ch.length) parts.push('στήλη «' + b.name + '»: ' + ch.join(', '));
    }
  }
  const ib = new Map(infoBefore.map(b => [b.key, b] as const));
  for (const c of info) {
    const b = ib.get(c.key);
    if (!b) parts.push('νέα στήλη «' + c.name + '» (χωρίς ομάδα)');
    else if (b.name !== c.name || (b.short || '') !== (c.short || '') || JSON.stringify(b.val) !== JSON.stringify(c.val) || JSON.stringify(b.sum) !== JSON.stringify(c.sum)) parts.push('στήλη «' + b.name + '» (χωρίς ομάδα) άλλαξε');
  }
  for (const b of infoBefore) if (!info.some(c => c.key === b.key)) parts.push('διαγράφηκε η στήλη «' + b.name + '» (χωρίς ομάδα)');
  // the order of the own columns inside a group (only a change of the order, not of the set)
  const keptNow = cols.filter(c => bk.has(c.key)).map(x => x.key).join(), keptWas = before.filter(b => cols.some(c => c.key === b.key)).map(x => x.key).join();
  if (keptNow !== keptWas) parts.push('άλλαξε η σειρά των δικών σου στηλών');
  let hai = s.settings.hkai;
  if (extra.heads) {
    const was = hkHeadsOf(hai), now = hkHeadsOf({ heads: extra.heads });
    for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) if ((was[k] || '') !== (now[k] || '')) parts.push('επικεφαλίδα «' + (was[k] || hkColLabel(k, lists)) + '» → «' + (now[k] || hkColLabel(k, lists)) + '»');
    const { heads: _h, ...rest } = hai || {};
    hai = Object.keys(now).length ? { ...rest, heads: now } : hai?.heads ? rest : hai;
  }
  let state: AppState = { ...s, settings: { ...s.settings, lists, ...(hai !== s.settings.hkai ? { hkai: hai } : {}) } };
  for (const x of gone) parts.push('διαγράφηκε η στήλη «' + x.name + '»');
  if (gone.length) {
    const r = dropRefs(state, gone, lists); state = r.state;
    if (r.fell.length) parts.push(r.fell.join(', ') + ' γύρισαν στην προεπιλογή');
  }
  // a column that changed group (prevented ↔ absent): whatever uses it counts differently now; nobody is lost, but we write it
  const moved = cols.filter(c => bk.get(c.key) && bk.get(c.key)!.grp !== c.grp);
  if (moved.length) parts.push('προσοχή: ό,τι χρησιμοποιεί ' + (moved.length > 1 ? 'τις στήλες ' : 'τη στήλη ') + join(moved.map(x => x.name)) + ' μετρά πια ' + (moved.length > 1 ? 'στις νέες ομάδες' : 'στη νέα ομάδα'));
  return { state, text: 'Ρυθμίσεις: δικές μου στήλες της ' + hk + (parts.length ? ': ' + parts.join('; ') : ' (καμία αλλαγή)') };
}
