// What the user has said in the dialog «Αντιστοίχιση…» of the lists of another unit, and the answer shown now.
//
// Purpose: `Step` (the steps of the screen), `TONE` (the badges), `Edits` and `noEdits` (the choices of this session),
//   `nowOf` (the answer of one block now: the user's choice, else the app's own) and `finalPosts` / `finalCols` / `roomsOn`
//   (what the choices would save, on top of the saved profile) and `saveCommands` (the commands of the save).
// Does NOT: change a choice (`useListMap` does) or read a file.
// Owner layer: renderer/features/list-map (pure: no React).
// Why: ported from main (#371, src/renderer/screens/listMap.ts); the badges, the tabs and the trial all show the same state,
//   so it is computed in one place.
// Covering test: test/unit-lists.test.ts.
import { listProfileFrom, type ListModel, type ListReq, type SvcBlockView } from '../../../../core/excel-in/listMap';
import type { Command } from '../../../../core/commands/types';
import { STATE_TARGETS, headsFor } from '../../../../core/excel-in/unitLists';
import { statesOfBlock } from '../../../../core/excel-in/listMultiValue';
import { profilesOf, type ListAdd, type TplProfile } from '../../../../core/model/tplStore';
import type { Settings } from '../../../../core/model/settings';

/** The steps of the screen. */
export type Step = 'posts' | 'cols' | 'rooms' | 'try';
/** A badge: the tone of `Badge` and its label. */
export interface BadgeSpec {
  tone: string;
  label: string;
}
/** The badge of each state of a block or a column. */
export const TONE: Record<string, BadgeSpec> = {
  sure: { tone: 'ok', label: 'Σίγουρο' },
  suggest: { tone: 'warn', label: 'Πρόταση' },
  unknown: { tone: 'bad', label: 'Δεν το ξέρω' },
  mine: { tone: 'info', label: 'Το όρισες εσύ' },
  ignored: { tone: 'outline', label: 'Το αφήνω' },
};
/** The letters of the columns the user can pick (A–Z). */
export const LETTERS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));

/** The choices of this session. `posts`: block key → app service (`''` = undone, `'ignore'`); `creates`: block key → name of a new service; `cols`: role → column or null; `rooms`: sheet → on and who. */
export interface Edits {
  posts: Record<string, string>;
  creates: Record<string, string>;
  cols: Record<string, number | null>;
  rooms: Record<string, { on: boolean; who: string }>;
  /** Block key → what happens to the block in the form that comes out (`''` = it shows and is filled). */
  show: Record<string, '' | 'keep' | 'remove'>;
  /** Duties of the app to put into the form (`null` = as they are saved). */
  adds: ListAdd[] | null;
  /** Duties the user said «Όχι στο έντυπο» (this screen only). */
  skip: string[];
  /** Name format: `null` = as it is saved, `''` = the full name, `'short'` = «ΕΠΩΝΥΜΟ Α.». */
  name: '' | 'short' | null;
  /** The rows and hours follow the app: `null` = as it is saved. */
  fit: boolean | null;
}
/** No choice yet. */
export const noEdits = (): Edits => ({
  posts: {},
  creates: {},
  cols: {},
  rooms: {},
  show: {},
  adds: null,
  skip: [],
  name: null,
  fit: null,
});
/** What happens to a block in the form that comes out: the choice of this session, else the saved one. */
export const showOf = (b: SvcBlockView, e: Edits): '' | 'keep' | 'remove' =>
  b.labelKey in e.show ? e.show[b.labelKey] : b.show;
/** The duties to put into the form: this session's choice, else the saved ones. */
export const addsOf = (model: ListModel, e: Edits): ListAdd[] => e.adds ?? model.svc?.adds ?? [];
/** The values (services or states) the blocks of the file are now, and the ones already asked for. */
const takenOf = (model: ListModel, e: Edits): Set<string> => {
  const blocks = model.svc?.blocks ?? [];
  // PG.1: a block of many states takes every one of its states
  return new Set([
    ...blocks.flatMap((b) => {
      const value = nowOf(b, e).value;
      return value ? [value, ...statesOfBlock(value)] : [];
    }),
    ...addsOf(model, e).map((a) => a.value),
  ]);
};
/** Active duties of the app that no block of the file is and that are not asked for yet (or refused). */
export function missingOf(model: ListModel, e: Edits): { value: string; label: string; nums: number; per: number }[] {
  const taken = takenOf(model, e);
  return (model.svc?.targets ?? []).filter(
    (t) => !t.kept && t.nums > 0 && !taken.has(t.value) && !e.skip.includes(t.value),
  );
}
/** The states (lists of people) that the form lacks and that are not asked for yet. */
export function missingStates(model: ListModel, e: Edits): { value: string; label: string }[] {
  if (!model.svc) return [];
  const taken = takenOf(model, e);
  return STATE_TARGETS.filter((t) => !taken.has(t.value)).map((t) => ({ value: t.value, label: t.label }));
}

/** The answer for a block now: the user's choice, else what the app found. */
export function nowOf(b: SvcBlockView, e: Edits): { state: string; value: string } {
  if (b.labelKey in e.posts) {
    const v = e.posts[b.labelKey];
    return { state: v === 'ignore' ? 'ignored' : v ? 'mine' : 'unknown', value: v };
  }
  return { state: b.sure, value: b.value };
}

/** The final posts: what was saved, and on top of it what changed now (an empty choice removes the saved one). */
export function finalPosts(prev: TplProfile | null, e: Edits): Record<string, string> {
  const out: Record<string, string> = { ...(prev?.lst?.posts || {}) };
  for (const [k, v] of Object.entries(e.posts)) {
    if (v) out[k] = v;
    else delete out[k];
  }
  return out;
}

/** The final «show» marks: what was saved, and on top of it what changed now (`''` removes the saved one). */
export function finalShow(prev: TplProfile | null, e: Edits): Record<string, 'keep' | 'remove'> {
  const out: Record<string, 'keep' | 'remove'> = { ...(prev?.lst?.show || {}) };
  for (const [k, v] of Object.entries(e.show)) {
    if (v) out[k] = v;
    else delete out[k];
  }
  return out;
}

/** The final duties to add: this session's choice, else the saved ones. */
export const finalAdd = (prev: TplProfile | null, e: Edits): ListAdd[] => e.adds ?? prev?.lst?.add ?? [];

/** The final name format: this session's choice, else the saved one (`undefined` = the full name). */
export const finalName = (prev: TplProfile | null, e: Edits): 'short' | undefined =>
  (e.name ?? prev?.lst?.name ?? '') === 'short' ? 'short' : undefined;

/** The final «rows and hours follow the app»: this session's choice, else the saved one. */
export const finalFit = (prev: TplProfile | null, e: Edits): true | undefined =>
  (e.fit ?? prev?.lst?.fit === true) ? true : undefined;

/** The final columns: what was saved, and on top of it what changed now (`null` removes the saved one). */
export function finalCols(prev: TplProfile | null, e: Edits): Record<string, number> {
  const out: Record<string, number> = { ...(prev?.lst?.cols || {}) };
  for (const [k, v] of Object.entries(e.cols)) {
    if (v == null) delete out[k];
    else out[k] = v;
  }
  return out;
}

/** The rooms sheets with their state now: the choice of this session, else the saved one. */
export function roomsOn(model: ListModel | null, e: Edits): { sheet: string; who: string; on: boolean }[] {
  return (model?.rooms || []).map((r) => {
    const x = e.rooms[r.sheet] || { on: r.saved, who: r.who };
    return { sheet: r.sheet, who: x.who, on: x.on };
  });
}

/** The request of the trial: the file and sheet, and every final choice. */
export function listReq(file: string | undefined, model: ListModel | null, prev: TplProfile | null, e: Edits): ListReq {
  return {
    ...(file ? { file } : {}),
    ...(model ? { sheet: model.sheet } : {}),
    posts: finalPosts(prev, e),
    creates: Object.values(e.creates).map((name) => ({ name })),
    cols: finalCols(prev, e),
    rooms: roomsOn(model, e),
    show: finalShow(prev, e),
    add: finalAdd(prev, e),
    ...(finalName(prev, e) ? { name: 'short' as const } : {}),
    ...(finalFit(prev, e) ? { fit: true as const } : {}),
    heads: headsFor(finalCols(prev, e), model?.headTexts),
  };
}

/** The commands of the save, in order: the list profile with the new services, then the rooms profile when a sheet is on. */
export function saveCommands(form: string, settings: Settings, model: ListModel, e: Edits): Command[] {
  const kind = form === 'outs' ? 'outs' : 'services';
  const profiles = profilesOf(settings);
  const prev = profiles.find((p) => p.kind === kind && p.lst) ?? null;
  const profile = listProfileFrom(kind, {
    prev,
    sheet: model.sheet,
    posts: finalPosts(prev, e),
    cols: finalCols(prev, e),
    show: finalShow(prev, e),
    add: finalAdd(prev, e),
    name: finalName(prev, e),
    fit: finalFit(prev, e),
    heads: headsFor(finalCols(prev, e), model.headTexts),
  });
  const text = form === 'outs' ? 'εξοδούχοι/αδειούχοι της μονάδας' : 'κατάσταση υπηρεσιών της μονάδας';
  const create = Object.values(e.creates).map((name) => ({ k: 'service' as const, name }));
  const cmds: Command[] = [{ t: 'adaptTpl', profile, create, text }];
  const on = roomsOn(model, e).filter((x) => x.on);
  if (on.length) {
    const rooms = profiles.find((p) => p.kind === 'rooms') ?? null;
    const pr = listProfileFrom('rooms', { prev: rooms, sheet: on[0].sheet, rooms: on });
    cmds.push({ t: 'adaptTpl', profile: pr, text: 'θαλαμιζόμενοι της μονάδας' });
  }
  return cmds;
}
