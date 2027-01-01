// «ΗΚΑΙ › Στήσιμο › Στήλες»: the draft of the open column and the commands that save it (PC.6b).
// Purpose: `draftOf` (the panel of a column starts from the saved settings), `saveCmd` (heading, group, what it counts: ONE
//   `setHkCols`), `moveCmd` (◀ ▶ inside a group), `newCmd` (+ Νέα στήλη δεξιά) and `dropCmd`, all pure on the settings.
// Does NOT: run a command (`useColsEdit.ts`), check the names or the sums (the command does, core/people/hkCols.ts says why),
//   or move a column of the form (they stand where the template has them).
// Owner layer: renderer/pages/hkai. Why: Michael 15/12 (mockup C13): every change of this tab is ONE command, one undo; a
//   heading of a column of the form is stored in `settings.hkai.heads`, not in the column.
// Covering test: test/pc6b-cols-screen.test.ts, test/pc6b-cols.test.ts.
import type { Command } from '../../../../shared/commands';
import type { HkColInput, HkInfoInput } from '../../../../core/people/hkCols';
import { ruleReady } from '../../../../core/conds/valueRule';
import { ruleType, condField } from '../../../../core/reports/ownConds';
import { OWN_KEY } from '../../../../core/reports/ownCols';
import type { AppState } from '../../../../core/model/state';
import { HK_COLS_MAX } from '../../../../core/people/hkRows';
import {
  HK_HEAD_MAX,
  HK_INFO_MAX,
  hkColLabelS,
  hkHeadsOf,
  hkInfoColsOf,
  withHead,
} from '../../../../core/people/hkInfoCols';
import { hkColsOf, hkColOwn } from '../../../../core/people/hkRows';
import { itemKey } from '../../../../core/people/ranks';
import type { HkValSrc } from '../../../../core/model/lists';
import type { Settings } from '../../../../core/model/settings';
import type { PicCol } from './colsView';

/** What the panel edits for the open column. */
export interface ColDraft {
  head: string;
  grp: 'kol' | 'abs';
  what: 'state' | 'val' | 'sum';
  val: HkValSrc;
  sum: string[];
}
/** The value a new column with no group starts with (the panel then asks which). */
export const DEFAULT_VAL: HkValSrc = { k: 'outs' };

/** Has the value all it needs? A value of an own field needs a visible field and a rule with an answer. */
export function valReady(val: HkValSrc, s: Pick<AppState, 'ownFields'>): boolean {
  if (val.k === 'outs' || val.k === 'stay' || val.k === 'room') return true;
  if (val.k !== 'own') return val.v.trim() !== '';
  const f = condField(s, OWN_KEY + val.f);
  return !!f && ruleReady(ruleType(f), val.rule);
}

/** Why the draft cannot be saved, or ''. */
export function draftWhy(s: Pick<AppState, 'ownFields'>, d: ColDraft): string {
  if (!d.head.trim()) return 'Λείπει: η επικεφαλίδα';
  if (d.what === 'sum' && d.sum.length < 2) return 'Λείπουν: δύο στήλες';
  return d.what === 'val' && !valReady(d.val, s) ? 'Λείπει: η τιμή' : '';
}

/**
 * The heading a picked own field proposes: its name, while the heading is still the one the app gave (a new column, or the
 * name of the field before) and no other column has it; else nothing changes.
 */
export function proposedHead(
  s: Pick<AppState, 'ownFields' | 'settings'>,
  key: string,
  d: ColDraft,
  val: HkValSrc,
): { head?: string } {
  if (val.k !== 'own') return {};
  const nameOf = (v: HkValSrc): string =>
    v.k === 'own' ? (condField(s, OWN_KEY + v.f)?.name ?? '').slice(0, HK_HEAD_MAX).trim() : '';
  const name = nameOf(val);
  const ours = /^Νέα στήλη( \d+)?$/.test(d.head) || (d.head !== '' && d.head === nameOf(d.val));
  const others = [...ownIn(s.settings), ...infoIn(s.settings)].filter((x) => x.key !== key);
  return name && ours && !others.some((x) => itemKey(x.name) === itemKey(name)) ? { head: name } : {};
}

/** The draft of column `key` from the saved settings. */
export function draftOf(st: Settings, key: string): ColDraft {
  const info = hkInfoColsOf(st.lists).find((x) => x.key === key);
  const own = hkColOwn(key, st.lists);
  return {
    head: hkColLabelS(key, st),
    grp: own?.grp ?? 'kol',
    what: info ? (info.sum ? 'sum' : 'val') : 'state',
    val: info?.val ?? DEFAULT_VAL,
    sum: info?.sum ?? [],
  };
}
/** Did the user change anything? */
export const draftDirty = (a: ColDraft, b: ColDraft): boolean => JSON.stringify(a) !== JSON.stringify(b);

const ownIn = (st: Settings): HkColInput[] =>
  hkColsOf(st.lists).map((x) => ({ key: x.key, name: x.name, grp: x.grp, short: x.short || '' }));
const infoIn = (st: Settings): HkInfoInput[] =>
  hkInfoColsOf(st.lists).map((x) => ({
    key: x.key,
    name: x.name,
    short: x.short || '',
    ...(x.val ? { val: x.val } : { sum: x.sum }),
  }));

/** The command that saves the draft of column `key` (any kind of column). */
export function saveCmd(st: Settings, key: string, d: ColDraft): Command {
  const cols = ownIn(st);
  const info = infoIn(st);
  if (hkColOwn(key, st.lists))
    return {
      t: 'setHkCols',
      cols: cols.map((x) => (x.key === key ? { ...x, name: d.head.trim(), grp: d.grp } : x)),
      info,
    };
  if (info.some((x) => x.key === key))
    return {
      t: 'setHkCols',
      cols,
      info: info.map((x) =>
        x.key !== key
          ? x
          : { key, name: d.head.trim(), short: x.short, ...(d.what === 'sum' ? { sum: d.sum } : { val: d.val }) },
      ),
    };
  return { t: 'setHkCols', cols, info, heads: withHead(hkHeadsOf(st.hkai), key, d.head) };
}

/** Can the column move left (`-1`) or right (`1`)? Only an own column inside its group, or a column with no group. */
export function canMove(st: Settings, key: string, dir: -1 | 1): boolean {
  return neighbour(st, key, dir) !== null;
}
function neighbour(st: Settings, key: string, dir: -1 | 1): string | null {
  const own = hkColOwn(key, st.lists);
  const keys = own
    ? ownIn(st)
        .filter((x) => x.grp === own.grp)
        .map((x) => x.key!)
    : hkInfoColsOf(st.lists).map((x) => x.key);
  const i = keys.indexOf(key);
  return i < 0 ? null : (keys[i + dir] ?? null);
}
/** The command that swaps the column with its neighbour; null at the edge or for a column of the form. */
export function moveCmd(st: Settings, key: string, dir: -1 | 1): Command | null {
  const other = neighbour(st, key, dir);
  if (!other) return null;
  const swap = <T extends { key?: string }>(l: T[]): T[] =>
    l.map((x) =>
      x.key === key ? l.find((y) => y.key === other)! : x.key === other ? l.find((y) => y.key === key)! : x,
    );
  return hkColOwn(key, st.lists)
    ? { t: 'setHkCols', cols: swap(ownIn(st)), info: infoIn(st) }
    : { t: 'setHkCols', cols: ownIn(st), info: swap(infoIn(st)) };
}

/** The key the next new column gets (the command gives the same one: `u` and the next number). */
export function nextKey(st: Settings): string {
  const n = Math.max(0, ...[...ownIn(st), ...infoIn(st)].map((x) => +(/^u(\d+)$/.exec(x.key || '')?.[1] || 0)));
  return 'u' + (n + 1);
}
/** A name nobody has yet: «Νέα στήλη», «Νέα στήλη 2»… */
function freeName(st: Settings): string {
  const have = new Set([...ownIn(st), ...infoIn(st)].map((x) => itemKey(x.name)));
  for (let i = 1; ; i++) {
    const nm = i === 1 ? 'Νέα στήλη' : 'Νέα στήλη ' + i;
    if (!have.has(itemKey(nm))) return nm;
  }
}

/** Why a new column cannot be made now, or null. */
export function newWhy(st: Settings, col: PicCol): string | null {
  if (col.kind === 'sum') return 'Η Δύναμη είναι σταθερή· πάτα μια άλλη στήλη';
  const group = col.grp === 'none';
  if (group ? infoIn(st).length >= HK_INFO_MAX : ownIn(st).length >= HK_COLS_MAX)
    return 'Το πολύ ' + (group ? HK_INFO_MAX + ' στήλες χωρίς ομάδα' : HK_COLS_MAX + ' δικές σου στήλες');
  return null;
}
/** The command of «+ Νέα στήλη δεξιά» and the key of the new column: a state column of the group, or a column with no group. */
export function newCmd(st: Settings, col: PicCol): { cmd: Command; key: string } | null {
  if (newWhy(st, col)) return null;
  const name = freeName(st);
  const key = nextKey(st);
  if (col.grp === 'none')
    return { key, cmd: { t: 'setHkCols', cols: ownIn(st), info: [...infoIn(st), { name, val: DEFAULT_VAL }] } };
  return { key, cmd: { t: 'setHkCols', cols: [...ownIn(st), { name, grp: col.grp }], info: infoIn(st) } };
}

/** The command that takes an own column or a column with no group out. */
export function dropCmd(st: Settings, key: string): Command {
  return {
    t: 'setHkCols',
    cols: ownIn(st).filter((x) => x.key !== key),
    info: infoIn(st).filter((x) => x.key !== key),
  };
}

/** The columns a sum may add: the ones that count people, with their names. */
export function sumChoices(cols: PicCol[], st: Settings): [string, string][] {
  return cols.filter((c) => c.kind === 'state' || c.kind === 'own').map((c) => [c.key, hkColLabelS(c.key, st)]);
}
