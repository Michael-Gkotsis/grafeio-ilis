// Helpers of the duty blocks (services): keys, shape text, shifts and codes.
//
// Purpose: `usedKeys` (all post keys of all forms), `shapeTxt`, `blockShift`, `fillCodes` (the next free code for
//   a post without one) and `editPosts` (codes and unarmed seats of an edit).
// Does NOT: save a block; the phase and block handlers do that.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/model, core/duty and the other core
//   folders.
// Why: New post keys are unique across all forms (Michael 4/11).
// Covering tests: test/own-phases.test.ts, test/codes.test.ts, test/shifts.test.ts.
import type { BlockDef, Phase, PostDef } from '../model/duty';
import { blocksOf, everyBlock, withBlocks } from '../model/settingsAccess';
import { cleanShift, type ShiftDef } from '../model/shifts';
import type { Settings } from '../model/settings';
import type { AppState } from '../model/state';
import type { UserLists } from '../model/lists';
import { dutyCfgOf } from '../cadre/dutyCfg';
import { freeCode } from '../duty/dutyCodes';
import { svcColOk, svcDefault } from '../people/hkRows';

/** All post keys of all forms (new keys are unique, Michael 4/11). */
/** The ΗΚΑΙ column of a duty (`BlockDef.hkCol`): invalid, or the same as the default of the kind = not written (undefined). */
export const hkColFor = (kind: string, v: unknown, lists?: UserLists): string | undefined => {
  const c = svcColOk(v, lists);
  return c && c !== svcDefault(kind) ? c : undefined;
};
/** Edit of a block: `hidden` (null/undefined = keep) and `hkCol` (undefined = keep; invalid or default = cleared). */
export function setHiddenAndHkCol(b: BlockDef, hidden: boolean | null | undefined, hkCol: unknown, lists?: UserLists): void {
  if (hidden != null) {
    if (hidden) b.hidden = true;
    else delete b.hidden;
  }
  if (hkCol === undefined) return;
  const hk = hkColFor(b.kind, hkCol, lists);
  if (hk) b.hkCol = hk;
  else delete b.hkCol;
}
/**
 * «Ποιοι την κάνουν» (Michael 24/11): «Μόνο στελέχη» needs a group that exists in the cadre schedule, and (optionally) a service
 * of that group that it counts as. Returns the fields to store, or null for soldiers. Throws the Greek message when the group is missing.
 */
export function cadreOnlyFor(
  s: Pick<AppState, 'settings'>,
  who: 'cadre' | 'soldiers' | undefined,
  group?: string,
  as?: string,
): Pick<BlockDef, 'who' | 'cadreGroup' | 'cadreAs'> | null {
  if (who !== 'cadre') return null;
  const g = dutyCfgOf(s.settings).groups.find((x) => x.id === group);
  if (!g) throw new Error('Διάλεξε ομάδα στελεχών για την υπηρεσία «Μόνο στελέχη» (Ρυθμίσεις › Υπηρεσίες στελεχών)');
  return { who: 'cadre', cadreGroup: g.id, ...(as && g.services.some((v) => v.id === as) ? { cadreAs: as } : {}) };
}
/** The edit of a block: `hidden`, `hkCol` (see `setHiddenAndHkCol`) and «Ποιοι την κάνουν» (`who` undefined = keep). */
export function setBlockFlags(
  s: Pick<AppState, 'settings'>,
  nb: BlockDef,
  c: { hidden?: boolean | null; hkCol?: unknown; who?: 'cadre' | 'soldiers'; cadreGroup?: string; cadreAs?: string },
): void {
  setHiddenAndHkCol(nb, c.hidden, c.hkCol, s.settings.lists);
  if (c.who === undefined) return;
  const co = cadreOnlyFor(s, c.who, c.cadreGroup, c.cadreAs);
  delete nb.who;
  delete nb.cadreGroup;
  delete nb.cadreAs;
  if (co) Object.assign(nb, co);
}
export const usedKeys = (st: Settings) => new Set(everyBlock(st).flatMap((b) => b.posts.map((p) => p.k)));
/** The shape of a service as text: «N νούμερα × M άτομα» (the «× M» only when more than one person per number). */
export const shapeTxt = (n: number, per: number) =>
  n + (n === 1 ? ' νούμερο' : ' νούμερα') + (per > 1 ? ' × ' + per + ' άτομα' : n === 1 ? ' άτομο' : ' άτομα');
/**
 * The shifts of a service as they are stored (cleanShift). A list with not one valid shift does not silently become
 * «every so many hours».
 */
export function blockShift(sh: ShiftDef | null | undefined, count: number): ShiftDef | null {
  const r = cleanShift(sh, count);
  if (sh?.list?.length && !r?.list)
    throw new Error('Οι δικές μου βάρδιες δεν είναι σωστές: κάθε βάρδια θέλει Από και Ως, διαφορετικές ώρες');
  return r;
}
/** Posts of a service without a code (new ones, or a deleted code): the next free one (Υ1, Υ2…). */
export function fillCodes(settings: Settings, phase: Phase, id: string): Settings {
  let st = settings;
  for (;;) {
    const list = blocksOf(st, phase);
    const i = list.findIndex((x) => x.id === id);
    const b = list[i];
    const j = b ? b.posts.findIndex((p) => !p.code) : -1;
    if (j < 0) return st;
    const posts = b.posts.map((p, q) => (q === j ? { ...p, code: freeCode(st, b.kind, j + 1) } : p));
    st = withBlocks(
      st,
      phase,
      list.map((x, q) => (q === i ? { ...b, posts } : x)),
    );
  }
}
/**
 * The posts after the codes and the unarmed seats of `editBlock`. `unarmed` is the full list of the post keys that are
 * unarmed (main #431); duties already set stay, it counts from the next auto-fill. Not for the Λ/Υ-Δ/Υ block (`ly`).
 * @see test/unarmed-seats.test.ts
 */
export function editPosts(
  posts: PostDef[],
  codes: Record<string, string> | undefined,
  unarmed: string[] | undefined,
  ly: boolean,
): PostDef[] {
  let out = codes ? posts.map((p) => (codes[p.k] != null ? { ...p, code: codes[p.k].trim() } : p)) : posts;
  if (!ly && unarmed) {
    const u = new Set(unarmed);
    out = out.map(({ unarmed: _u, ...q }) => (u.has(q.k) ? { ...q, unarmed: true } : q));
  }
  return out;
}
