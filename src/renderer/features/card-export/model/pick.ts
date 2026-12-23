// The rules of the ticks of «Εξαγωγή καρτέλας» (pure).
//
// Purpose: which rows are on (the default of the row plus what the user changed), the ticks of a section, «Όλα» /
//   «Κανένα», what is remembered, the parts of closed functions and the line «Μπαίνουν και: …».
// Does NOT: draw, call main or save anything (useCardExport does).
// Owner layer: renderer/features/card-export. Why: the private rows are a separate list here, so no rule of the ordinary
//   rows («Όλα», the memory of the PC) can ever turn one on.
// Covering test: test/card-export-model.test.ts.
import {
  CADRE_PRIVATE,
  type CardItem,
  type CardMenu,
  type CardMenuSection,
  type CardPick,
  type CardRange,
  type CardWho,
  SOLDIER_PRIVATE,
} from '../../../../core/card';
import type { Settings } from '../../../../core/model/settings';
import { fnShown } from '../../../shared/lib/functions';
import type { CardTicks } from '../../../shared/lib/cardPrefs';

export const NO_TICKS: CardTicks = { off: [], on: [] };

const PRIVATE = new Set([...SOLDIER_PRIVATE, ...CADRE_PRIVATE]);

const ids = (x: unknown): string[] =>
  Array.isArray(x) ? x.filter((i): i is string => typeof i === 'string' && !PRIVATE.has(i)).slice(0, 200) : [];

/** The remembered ticks as stored; anything wrong reads as «nothing changed». Never a private row. */
export function readTicks(x: unknown): CardTicks {
  const t = (x && typeof x === 'object' ? x : {}) as { off?: unknown; on?: unknown };
  return { off: ids(t.off), on: ids(t.on) };
}

export const isOn = (t: CardTicks, i: CardItem): boolean => (i.on ? !t.off.includes(i.id) : t.on.includes(i.id));

/** The ticks after the rows `items` are all set to `value`; rows equal to their default are not kept. */
export function setItems(t: CardTicks, items: readonly CardItem[], value: boolean): CardTicks {
  const touched = new Set(items.map((i) => i.id));
  const rest = (list: string[]) => list.filter((id) => !touched.has(id));
  const changed = items.filter((i) => i.on !== value).map((i) => i.id);
  return {
    off: [...rest(t.off), ...(value ? [] : changed)],
    on: [...rest(t.on), ...(value ? changed : [])],
  };
}

/** The tick of a section: all of its rows, some, or none. */
export function sectionState(t: CardTicks, s: CardMenuSection): 'all' | 'some' | 'none' {
  const n = s.items.filter((i) => isOn(t, i)).length;
  return n === 0 ? 'none' : n === s.items.length ? 'all' : 'some';
}

/** A press on the tick of a section: all on turns all off, anything else turns all on. */
export const toggleSection = (t: CardTicks, s: CardMenuSection): CardTicks =>
  setItems(t, s.items, sectionState(t, s) !== 'all');

const allItems = (menu: CardMenu): CardItem[] => menu.sections.flatMap((s) => s.items);

/** «Όλα» and «Κανένα» of the ordinary rows. «Όλα» never touches a private row. */
export const setAll = (t: CardTicks, menu: CardMenu, value: boolean): CardTicks => setItems(t, allItems(menu), value);

/** The private rows that are ticked AND have something to write. */
export const privateOn = (menu: CardMenu, ticked: ReadonlySet<string>): string[] =>
  menu.sections
    .flatMap((s) => s.private)
    .filter((r) => !r.empty && ticked.has(r.id))
    .map((r) => r.id);

/** What goes to main. */
export function pickOf(
  menu: CardMenu,
  t: CardTicks,
  ticked: ReadonlySet<string>,
  range: CardRange,
  closed: string[],
): CardPick {
  return {
    range,
    items: allItems(menu)
      .filter((i) => isOn(t, i))
      .map((i) => i.id),
    private: privateOn(menu, ticked),
    closed,
  };
}

export const nothingPicked = (p: CardPick): boolean => !p.items.length && !p.private.length;

// what the card shows of each function (functions.ts says which function is open)
const OF: Record<CardWho['k'], readonly (readonly [string, string])[]> = {
  p: [
    ['duty', 'guard'],
    ['skips', 'guard'],
    ['leave', 'records.leave'],
    ['pun', 'records.pun'],
    ['med', 'records.med'],
    ['moves', 'records.kin'],
    ['req', 'records.req'],
    ['outs', 'outs'],
    ['wmoves', 'weapons'],
    ['notes', 'notes'],
    ['notes.health', 'records.med'],
    ['info.dn', 'outs'],
    ['info.weapon', 'weapons'],
    ['info.material', 'weapons'],
    ['info.vehicle', 'vehicles'],
  ],
  c: [
    ['duty', 'cadre.duty'],
    ['info.group', 'cadre.duty'],
    ['info.limit', 'cadre.duty'],
    ['info.si', 'cadre.duty'],
    ['leave', 'records.leave'],
    ['apal', 'records.leave'],
    ['pun', 'records.pun'],
    ['med', 'records.med'],
    ['other', 'records.kin'],
    ['measures', 'cadre.measures'],
    ['notes', 'notes'],
    ['info.weapon', 'weapons'],
    ['info.material', 'weapons'],
    ['info.vehicle', 'vehicles'],
  ],
};

/** The sections and rows of the card whose function is closed in «Λειτουργίες». */
export const closedParts = (st: Pick<Settings, 'hide'>, k: CardWho['k']): string[] =>
  OF[k].filter(([, fn]) => !fnShown(st, fn)).map(([id]) => id);

/**
 * The number at the right of a section row: «N από M» for plain fields, the count of the longest list for lists, the
 * number of signatures for «Υπογραφές».
 */
export function sectionCount(t: CardTicks, s: CardMenuSection, signatures: number): { text: string; open: boolean } {
  if (s.id === 'sig') return { text: String(signatures), open: signatures > 0 };
  const list = s.items.filter((i) => i.count !== undefined).at(-1);
  if (list) return { text: String(list.count), open: list.count !== 0 };
  return { text: s.items.filter((i) => isOn(t, i)).length + ' από ' + s.items.length, open: true };
}
