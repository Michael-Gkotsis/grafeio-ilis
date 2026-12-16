// Handlers: delete and hide duties and duty forms (Michael, 1/12).
//
// Purpose: The handlers of `delPhase`, `hidePhase`, `delBlock`, `restoreBlock`, `setLyPost`.
// Does NOT: add or edit duties (phases.ts) or decide who does a duty.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/model and the other core folders.
// Why: A deleted duty or own form stays hidden in the data (`gone` = the day it was deleted), so that past duties keep
//   their codes in the check and in fairness, and their post keys and codes are never given again. Duties entered for
//   tomorrow and later go away (as for an inactive duty); today's stays, it may have been done already.
// Covering tests: test/delete-service.test.ts, test/own-phases.test.ts, test/active-service.test.ts.
import type { ISODate } from '../../lib/dates';
import type { BlockDef, Phase } from '../../model/duty';
import { PHASE_NAME } from '../../model/duty';
import { blocksOf, everyBlock, phaseList, phaseName, withBlocks } from '../../model/settingsAccess';
import type { AppState } from '../../model/state';
import type { CommandOf, Result, Ctx } from '../types';
import { phaseDelWhy } from '../phases';
import { dropFutureGuards } from '../guards';
import { dropServiceRows, svcRefOf } from '../../excel-in/cellMapDrop';
import type { StoredCellMap } from '../../model/cellMapStore';

/** A duty (or the Λ/Υ-Δ/Υ block) as deleted: hidden, without keep, with the day it was deleted. */
const goneBlock = (b: BlockDef, day: ISODate): BlockDef => {
  const { keep: _k, ...r } = b;
  return { ...r, hidden: true, gone: day, posts: b.posts.map((p) => ({ ...p })) };
};
/** «, βγήκε 1 υπηρεσία από αύριο και μετά» or «, βγήκαν N υπηρεσίες …»; '' when none left. */
const goneTxt = (gone: number) =>
  gone ? ', ' + (gone === 1 ? 'βγήκε 1 υπηρεσία' : 'βγήκαν ' + gone + ' υπηρεσίες') + ' από αύριο και μετά' : '';

/** Drops, from tomorrow on, the duties of the posts `keys` in every day (any form: these keys exist only here). */
function dropFrom(s: AppState, ctx: Ctx, keys: Set<string>): { guards: AppState['guards']; gone: number } {
  const guards = { ...s.guards };
  let gone = 0;
  for (const d in guards)
    if (d > ctx.today) {
      const g = guards[d];
      const left = Object.fromEntries(Object.entries(g).filter(([k]) => !keys.has(k)));
      const n = Object.keys(g).length - Object.keys(left).length;
      if (n) {
        gone += n;
        if (Object.keys(left).length) guards[d] = left;
        else delete guards[d];
      }
    }
  return { guards: gone ? guards : s.guards, gone };
}

/**
 * Handler of the command `delPhase`. Posts that only this form has: if they were used on some day, the form stays
 * hidden (gone) for the history and its duties from tomorrow on go away; otherwise it is deleted as before.
 */
export function handleDelPhase(s: AppState, c: CommandOf<'delPhase'>, ctx: Ctx): Result {
  const f = (s.settings.phases || []).find((x) => x.id === c.id && !x.gone);
  if (!f) throw new Error('Η ΣΒΕΝ και η ΣΠΕΝ δεν διαγράφονται (μόνο «Κρύψε»)');
  const why = phaseDelWhy(s, c.id);
  if (why) throw new Error(why);
  const mine = new Set(f.blocks.flatMap((b) => b.posts.map((p) => p.k)));
  for (const b of everyBlock({ ...s.settings, phases: (s.settings.phases || []).filter((x) => x.id !== c.id) }))
    for (const p of b.posts) mine.delete(p.k);
  const used = mine.size > 0 && Object.values(s.guards).some((g) => Object.keys(g).some((k) => mine.has(k)));
  if (!used)
    return {
      state: { ...s, settings: { ...s.settings, phases: s.settings.phases!.filter((x) => x.id !== c.id) } },
      text: 'Διαγράφηκε το σετ υπηρεσιών ΦΡΟΥΡΑ ' + f.name,
      files: [],
    };
  const { guards, gone } = dropFrom(s, ctx, mine);
  const phases = s.settings.phases!.map((x) =>
    x.id === c.id ? { ...x, gone: ctx.today, blocks: x.blocks.map((b) => goneBlock(b, ctx.today)) } : x,
  );
  return {
    state: { ...s, guards, settings: { ...s.settings, phases } },
    text: 'Διαγράφηκε το σετ υπηρεσιών ΦΡΟΥΡΑ ' + f.name + ' (μένει κρυμμένο για το ιστορικό' + goneTxt(gone) + ')',
    files: [],
  };
}
/** Handler of the command `hidePhase`: «Κρύψε» ΣΒΕΝ/ΣΠΕΝ from the lists; they stay as the base of the own forms. */
export function handleHidePhase(s: AppState, c: CommandOf<'hidePhase'>): Result {
  const cur = s.settings.phasesOff || [];
  if (c.hide === cur.includes(c.id)) return { state: s, text: '', files: [] };
  if (c.hide && (s.settings.phase || 'sven') === c.id)
    throw new Error('Ισχύει τώρα: διάλεξε πρώτα άλλο έντυπο στις Θέσεις');
  if (c.hide && phaseList(s.settings).length < 2) throw new Error('Πρέπει να μείνει τουλάχιστον ένα σετ υπηρεσιών');
  const list = c.hide ? [...cur, c.id] : cur.filter((x) => x !== c.id);
  const settings = { ...s.settings };
  if (list.length) settings.phasesOff = list;
  else delete settings.phasesOff;
  return {
    state: { ...s, settings },
    text:
      'ΦΡΟΥΡΑ ' +
      PHASE_NAME[c.id] +
      (c.hide ? ': κρύφτηκε από τις λίστες (μένει ως βάση των δικών σου εντύπων)' : ': φαίνεται ξανά στις λίστες'),
    files: [],
  };
}
/**
 * PC.4b: the maps of the set without the rows of the deleted service (`rows: 'drop'`).
 * @returns null when no map changes (the delete is then exactly as before)
 */
function dropMaps(s: AppState, phase: Phase, list: BlockDef[], id: string) {
  const ref = svcRefOf(list, id);
  const all = Array.isArray(s.settings.cellMaps) ? s.settings.cellMaps : [];
  if (!ref) return null;
  const done = all.map((m) => (m && m.kind === 'services' && m.done && m.phase === phase ? dropServiceRows(m, ref) : null));
  if (done.every((r, i) => !r || r.map === all[i])) return null;
  const maps: StoredCellMap[] = all.map((m, i) => done[i]?.map || m);
  const rows = done.reduce((n, r) => n + (r?.copied || 0), 0);
  const hid = done.reduce((n, r) => n + (r?.hidden.reduce((m, h) => m + h.n, 0) || 0), 0);
  const lines = (n: number, one: string, many: string) => (n === 1 ? '1 γραμμή ' + one : n + ' γραμμές ' + many);
  const bits = [rows ? lines(rows, 'βγήκε', 'βγήκαν') : '', hid ? lines(hid, 'κρύφτηκε', 'κρύφτηκαν') : ''].filter(Boolean);
  return { maps, text: ' · έντυπο μονάδας: ' + bits.join(', ') };
}
/** Handler of the command `delBlock`: a duty, or (with `k`) the Λ/Υ or Δ/Υ alone. */
export function handleDelBlock(s: AppState, c: CommandOf<'delBlock'>, ctx: Ctx): Result {
  const list = blocksOf(s.settings, c.phase);
  const b = list.find((x) => x.id === c.id);
  if (!b || b.gone) throw new Error('Δεν βρέθηκε η υπηρεσία');
  let nb: BlockDef;
  let name = b.name;
  let keys: string[];
  if (c.k) {
    // the Λ/Υ or Δ/Υ alone: its post is hidden and keeps the day it was deleted
    const p = b.kind === 'ly' ? b.posts.find((x) => x.k === c.k) : undefined;
    if (!p || p.gone) throw new Error('Δεν βρέθηκε ο ' + (c.k === 'ly' ? 'Λ/Υ' : 'Δ/Υ'));
    nb = { ...b, posts: b.posts.map((x) => (x.k === c.k ? { ...x, hidden: true, gone: ctx.today } : x)) };
    name = p.label;
    keys = [p.k];
  } else {
    if (b.kind === 'ly') throw new Error('Ο Λ/Υ και ο Δ/Υ διαγράφονται ένας-ένας');
    nb = goneBlock(b, ctx.today);
    keys = b.posts.map((x) => x.k);
  }
  // its duties from tomorrow on go away (as for «Ανενεργή»); past ones stay in the check, with their codes
  const { guards, gone } = dropFutureGuards(s, ctx, c.phase, new Set(keys));
  const maps = c.rows === 'drop' && !c.k ? dropMaps(s, c.phase, list, c.id) : null;
  const settings = withBlocks(
    s.settings,
    c.phase,
    list.map((x) => (x.id === c.id ? nb : x)),
  );
  return {
    state: { ...s, guards, settings: maps ? { ...settings, cellMaps: maps.maps } : settings },
    text:
      'ΦΡΟΥΡΑ ' + phaseName(s.settings, c.phase) + ': διαγράφηκε η υπηρεσία ' + name + goneTxt(gone) + (maps?.text || ''),
    files: [],
  };
}
/** Handler of the command `restoreBlock`: a deleted duty (or the Λ/Υ or Δ/Υ) comes back as it was. */
export function handleRestoreBlock(s: AppState, c: CommandOf<'restoreBlock'>): Result {
  const list = blocksOf(s.settings, c.phase);
  const b = list.find((x) => x.id === c.id);
  if (!b || (c.k ? !b.posts.find((x) => x.k === c.k)?.gone : !b.gone))
    throw new Error('Δεν βρέθηκε διαγραμμένη υπηρεσία');
  const bare = <T extends { gone?: ISODate; hidden?: boolean }>({ gone: _g, hidden: _h, ...r }: T) => r;
  const nb: BlockDef = c.k ? { ...b, posts: b.posts.map((x) => (x.k === c.k ? bare(x) : x)) } : (bare(b) as BlockDef);
  return {
    state: {
      ...s,
      settings: withBlocks(
        s.settings,
        c.phase,
        list.map((x) => (x.id === c.id ? nb : x)),
      ),
    },
    text:
      'ΦΡΟΥΡΑ ' +
      phaseName(s.settings, c.phase) +
      ': ξαναμπήκε η υπηρεσία ' +
      (c.k ? (c.k === 'ly' ? 'Λ/Υ' : 'Δ/Υ') : b.name),
    files: [],
  };
}
/** Handler of the command `setLyPost`: the Λ/Υ or Δ/Υ alone, inactive (hidden) or active. */
export function handleSetLyPost(s: AppState, c: CommandOf<'setLyPost'>, ctx: Ctx): Result {
  const list = blocksOf(s.settings, c.phase);
  const b = list.find((x) => x.kind === 'ly' && x.posts.some((p) => p.k === c.k));
  const p = b?.posts.find((x) => x.k === c.k);
  if (!b || !p) throw new Error('Δεν βρέθηκε ο ' + (c.k === 'ly' ? 'Λ/Υ' : 'Δ/Υ'));
  if (p.gone) throw new Error('Έχει διαγραφεί');
  if (!!p.hidden === c.hidden) return { state: s, text: '', files: [] };
  const nb: BlockDef = {
    ...b,
    posts: b.posts.map((x) => {
      if (x.k !== c.k) return x;
      const { hidden: _h, ...r } = x;
      return c.hidden ? { ...r, hidden: true } : r;
    }),
  };
  const { guards, gone } = c.hidden ? dropFutureGuards(s, ctx, c.phase, new Set([c.k])) : { guards: s.guards, gone: 0 };
  return {
    state: {
      ...s,
      guards,
      settings: withBlocks(
        s.settings,
        c.phase,
        list.map((x) => (x.id === b.id ? nb : x)),
      ),
    },
    text:
      'ΦΡΟΥΡΑ ' +
      phaseName(s.settings, c.phase) +
      ', ' +
      p.label +
      ': ' +
      (c.hidden ? 'ανενεργός' + goneTxt(gone) : 'ενεργός'),
    files: [],
  };
}
