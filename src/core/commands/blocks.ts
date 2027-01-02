// Helpers of the duty blocks (services): keys, shape text, shifts and codes.
//
// Purpose: `usedKeys` (all post keys of all forms), `shapeTxt`, `blockShift`, `fillCodes` (the next free code for
//   a post without one), `editPosts` (codes and unarmed seats of an edit), `setBlockDates` and `dropEdited` («Πότε
//   ισχύει» of an edit and the duties that go with it, main #433), `setBlockStay` («Ίδια άτομα για X μέρες», main #435).
// Does NOT: save a block; the phase and block handlers do that.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/model, core/duty and the other core
//   folders.
// Why: New post keys are unique across all forms (Michael 4/11).
// Covering tests: test/own-phases.test.ts, test/codes.test.ts, test/shifts.test.ts, test/service-dates.test.ts,
//   test/stay-days.test.ts.
import type { BlockDef, BlockNeed, Phase, PostDef, StayDef } from '../model/duty';
import { blockOn, blocksOf, everyBlock, withBlocks } from '../model/settingsAccess';
import { cleanShift, type ShiftDef } from '../model/shifts';
import type { Settings } from '../model/settings';
import type { AppState } from '../model/state';
import type { UserLists } from '../model/lists';
import { dutyCfgOf } from '../cadre/dutyCfg';
import { freeCode } from '../duty/dutyCodes';
import { needProblem, readNeed } from '../duty/needRule';
import { svcColOk, svcDefault } from '../people/hkRows';
import { dmy, type ISODate } from '../lib/dates';
import { dropFutureGuards } from './guards';
import type { Ctx } from './types';

/**
 * The marks of a closed or deleted Λ/Υ or Δ/Υ, repeated on its first seat (`ly`, `dy`): an older version reads only
 * that. The other seats stay as they are: their `hidden` means «taken out by the number of people», so a mark written
 * on them and removed later would bring them back.
 * @see test/ly-dy-screens.test.ts
 */
export function lyMarks(b: BlockDef): BlockDef {
  const [first, ...rest] = b.posts;
  if (b.kind !== 'ly' || !first) return b;
  const { hidden: _h, gone: _g, ...bare } = first;
  const marked: PostDef = { ...bare, ...(b.hidden ? { hidden: true } : {}), ...(b.gone ? { gone: b.gone } : {}) };
  return { ...b, posts: [marked, ...rest] };
}
/** Λ/Υ or Δ/Υ inactive or active, on the service and on its first seat. */
export function lyHidden(b: BlockDef, hidden: boolean): BlockDef {
  const { hidden: _h, ...rest } = b;
  return lyMarks(hidden ? { ...rest, hidden: true } : rest);
}
/** All post keys of all forms (new keys are unique, Michael 4/11). */
/** The ΗΚΑΙ column of a duty (`BlockDef.hkCol`): invalid, or the same as the default of the kind = not written (undefined). */
export const hkColFor = (kind: string, v: unknown, lists?: UserLists): string | undefined => {
  const c = svcColOk(v, lists);
  return c && c !== svcDefault(kind) ? c : undefined;
};
/** Edit of a block: `hidden` (null/undefined = keep) and `hkCol` (undefined = keep; invalid or default = cleared). */
export function setHiddenAndHkCol(
  b: BlockDef,
  hidden: boolean | null | undefined,
  hkCol: unknown,
  lists?: UserLists,
): void {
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
  if (!g) throw new Error('Διάλεξε ομάδα στελεχών για την υπηρεσία «Μόνο στελέχη» (Στελέχη › Υπηρεσίες στελεχών)');
  return { who: 'cadre', cadreGroup: g.id, ...(as && g.services.some((v) => v.id === as) ? { cadreAs: as } : {}) };
}
/**
 * The edit of a block: `hidden`, `hkCol` (see `setHiddenAndHkCol`), «Πότε ισχύει» (`setBlockDates`, with `list` = the
 * duties of the form), «Ποιοι την κάνουν» (`who` undefined = keep) and «Αυστηρά άοπλη» (`only`: null = off, undefined =
 * keep; main #527). Call it after `nb.armed` is set: «Αυστηρά άοπλη» counts only in an unarmed duty that is not «Μόνο
 * στελέχη», so it goes when the duty is armed or for the cadre.
 * @see test/strict-unarmed-service.test.ts
 */
export function setBlockFlags(
  s: Pick<AppState, 'settings' | 'ownFields'>,
  nb: BlockDef,
  c: {
    hidden?: boolean | null;
    hkCol?: unknown;
    who?: 'cadre' | 'soldiers';
    cadreGroup?: string;
    cadreAs?: string;
    only?: 'unarmed' | null;
    armLoose?: true | null;
    unarmedStrict?: true | null;
    essoShare?: true | null;
    withPost?: true | null;
    need?: BlockNeed | null;
  } & StayIn,
  list: BlockDef[] = [],
): void {
  setHiddenAndHkCol(nb, c.hidden, c.hkCol, s.settings.lists);
  setBlockDates(list, nb, c);
  setBlockStay(nb, c.stay);
  if (c.who !== undefined) {
    const co = cadreOnlyFor(s, c.who, c.cadreGroup, c.cadreAs);
    delete nb.who;
    delete nb.cadreGroup;
    delete nb.cadreAs;
    if (co) Object.assign(nb, co);
  }
  if (c.only === 'unarmed') nb.only = 'unarmed';
  else if (c.only === null) delete nb.only;
  if (nb.armed || nb.who === 'cadre') delete nb.only;
  // PD.1: «Χαλαρά» / «Αυστηρά» of the seats of an armed duty; they mean nothing elsewhere, so they are dropped
  if (c.armLoose === true) nb.armLoose = true;
  else if (c.armLoose === null) delete nb.armLoose;
  if (c.unarmedStrict === true) nb.unarmedStrict = true;
  else if (c.unarmedStrict === null) delete nb.unarmedStrict;
  if (!nb.armed || nb.who === 'cadre') {
    delete nb.armLoose;
    delete nb.unarmedStrict;
  }
  if (!nb.posts.some((p) => p.unarmed)) delete nb.unarmedStrict;
  // PD.2a: «Μοιράζεται με την ΕΣΣΟ» means nothing for the cadre, so it goes there
  if (c.essoShare === true) nb.essoShare = true;
  else if (c.essoShare === null) delete nb.essoShare;
  if (nb.who === 'cadre') delete nb.essoShare;
  if (c.need !== undefined) {
    const need = needFor(s, c.need);
    if (need) nb.need = need;
    else delete nb.need;
  }
  // «Μπαίνουν αυτόματα και όσοι έχουν πόστο»: only Λ/Υ and Δ/Υ have the question
  if (c.withPost === true && nb.kind === 'ly') nb.withPost = true;
  else if (c.withPost === null) delete nb.withPost;
}
/**
 * The rule «Ζητά από τα δικά μου πεδία» as it is stored: undefined = no condition.
 * @throws the Greek reason when a condition has no value yet or its field is not there (a hidden field is fine)
 */
export function needFor(s: Pick<AppState, 'ownFields'>, x: BlockNeed | null | undefined): BlockNeed | undefined {
  const need = readNeed(x);
  const why = need ? needProblem(s.ownFields, need.list) : '';
  if (why) throw new Error(why);
  return need;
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
 * unarmed (main #431); duties already set stay, it counts from the next auto-fill.
 * @see test/unarmed-seats.test.ts
 */
export function editPosts(
  posts: PostDef[],
  codes: Record<string, string> | undefined,
  unarmed: string[] | undefined,
): PostDef[] {
  let out = codes ? posts.map((p) => (codes[p.k] != null ? { ...p, code: codes[p.k].trim() } : p)) : posts;
  if (unarmed) {
    const u = new Set(unarmed);
    out = out.map(({ unarmed: _u, ...q }) => (u.has(q.k) ? { ...q, unarmed: true } : q));
  }
  return out;
}

type DatesIn = { from?: ISODate | null; to?: ISODate | null };
type StayIn = DatesIn & { stay?: StayDef | null };
const dayOk = (v: unknown): ISODate | undefined => {
  if (v == null || v === '') return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v))) throw new Error('Η μέρα δεν είναι σωστή');
  return String(v);
};
/**
 * «Πότε ισχύει» of an edit: from/to (both or one; null or '' clears it, undefined keeps it). Two versions of the same
 * duty (BlockDef.of) are never in force on the same day.
 * @decision Michael 1/12: «Πότε ισχύει: Από–έως».
 * @param list - the duties of the form, with the old version of `nb` (same id)
 * @throws when a day is not yyyy-mm-dd, «Από» is after «Έως», or the days overlap another version
 */
export function setBlockDates(list: BlockDef[], nb: BlockDef, c: DatesIn): void {
  if (c.from === undefined && c.to === undefined) return;
  for (const f of ['from', 'to'] as const)
    if (c[f] !== undefined) {
      const v = dayOk(c[f]);
      if (v) nb[f] = v;
      else delete nb[f];
    }
  if (nb.from && nb.to && nb.from > nb.to) throw new Error('Το «Από» είναι μετά το «Έως»');
  const root = nb.of || nb.id;
  const lap = list.find(
    (x) =>
      x.id !== nb.id &&
      !x.gone &&
      (x.of || x.id) === root &&
      (!nb.to || !x.from || x.from <= nb.to) &&
      (!x.to || !nb.from || x.to >= nb.from),
  );
  if (lap)
    throw new Error(
      'Οι μέρες πέφτουν πάνω στην άλλη έκδοση της υπηρεσίας (' +
        (lap.from ? dmy(lap.from) : 'πάντα') +
        ' – ' +
        (lap.to ? dmy(lap.to) : 'πάντα') +
        ')',
    );
}
/**
 * «Ίδια άτομα για X μέρες» of an edit (null = off, undefined = as it was). The duties already set do not change; it
 * holds from the next auto-fill.
 * @decision Michael 1/12 (main #435).
 * @throws when the days are not a whole number from 2 to 31, or the first day is not yyyy-mm-dd
 */
export function setBlockStay(nb: BlockDef, stay: StayDef | null | undefined): void {
  if (stay === undefined) return;
  if (stay === null) {
    delete nb.stay;
    return;
  }
  const d = stay.days;
  if (!Number.isInteger(d) || d < 2 || d > 31) throw new Error('Οι μέρες πρέπει να είναι από 2 ως 31');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(stay.from))) throw new Error('Η μέρα έναρξης δεν είναι σωστή');
  // «Αλλαγή στις» (Michael 3/12, main #526): HH:MM, empty = as before
  const at = String(stay.at ?? '').trim();
  if (at && !/^([01]\d|2[0-3]):[0-5]\d$/.test(at))
    throw new Error('Η ώρα αλλαγής «' + at + '» δεν διαβάζεται. Γράψε π.χ. 10:00.');
  nb.stay = { days: d, from: stay.from, ...(at ? { at } : {}) };
}
/**
 * The duties an edit takes out from tomorrow on: of the posts `hidden` now (and all posts when the block was switched
 * off), and of the days now out of the block's from/to (as for «Ανενεργή»).
 * @param b - the block before the edit; nb - after it
 */
export function dropEdited(
  s: AppState,
  ctx: Ctx,
  phase: Phase,
  b: BlockDef,
  nb: BlockDef,
  hidden: Set<string>,
): { guards: AppState['guards']; gone: number; who: number[] } {
  if (nb.hidden && !b.hidden) for (const p of b.posts) hidden.add(p.k);
  const r = dropFutureGuards(s, ctx, phase, hidden);
  if ((nb.from === b.from && nb.to === b.to) || !(nb.from || nb.to)) return r;
  const keys = new Set(nb.posts.map((p) => p.k));
  const o = dropFutureGuards({ ...s, guards: r.guards }, ctx, phase, keys, (d) => !blockOn(nb, d));
  return { guards: o.guards, gone: r.gone + o.gone, who: [...new Set([...r.who, ...o.who])] };
}
