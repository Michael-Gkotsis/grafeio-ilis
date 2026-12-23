// The draft of «Μέρες ειδοποίησης…» (B21): the numbers as the dialog shows them, and what is saved from them.
//
// Purpose: `draftOf` (the saved days plus the defaults), the changes (`setKindDays`, `switchKind`, `setItemDays`,
//   `setTodayDays`), `toSaved` (only what differs from the defaults goes into `settings.endDays`) and `itemNames`
//   (the items a kind shows in «ανά είδος»).
// Does NOT: read or save the store (useDaysDialog does) or draw the dialog.
// Owner layer: renderer/pages/ends. Why: PE.1 (Michael 15/12): «Όπως τα έφερε η εφαρμογή» = the saved value is empty.
// Covering test: test/pe1-ends-view.test.ts.
import {
  DEFAULT_END_DAYS,
  END_KINDS,
  END_MAX,
  SKIP_ON_DAYS,
  TODAY_DEFAULT,
  TODAY_MAX,
  readEndDays,
} from '../../../../core/ends/endDays';
import type { EndRow } from '../../../../core/ends/types';
import type { EndDays, EndKind } from '../../../../core/model/endDays';
import { itemKey } from '../../../../core/people/ranks';

/** The numbers of the dialog. `kinds`: a number, or `false` = off. `items`: only the numbers the user set (by `itemKey`). */
export interface DaysDraft {
  kinds: Record<EndKind, number | false>;
  items: Partial<Record<EndKind, Record<string, number | false>>>;
  today: number;
}

const clamp = (n: number, max: number): number => Math.min(max, Math.max(0, Math.round(n)));

/** The draft of the saved days (any shape; junk is ignored). */
export function draftOf(saved: unknown): DaysDraft {
  const cfg = readEndDays(saved);
  return {
    kinds: Object.fromEntries(
      END_KINDS.map((k) => [k, cfg.kinds?.[k] ?? DEFAULT_END_DAYS.kinds[k]]),
    ) as DaysDraft['kinds'],
    items: Object.fromEntries(Object.entries(cfg.items || {}).map(([k, v]) => [k, { ...v }])),
    today: cfg.today ?? TODAY_DEFAULT,
  };
}

/** A new number for a kind. */
export const setKindDays = (d: DaysDraft, kind: EndKind, n: number): DaysDraft => ({
  ...d,
  kinds: { ...d.kinds, [kind]: clamp(n, END_MAX) },
});
/** The switch of a kind: off, or on with the default number (the exceptions come on with 2 days). */
export const switchKind = (d: DaysDraft, kind: EndKind, on: boolean): DaysDraft => ({
  ...d,
  kinds: { ...d.kinds, [kind]: on ? DEFAULT_END_DAYS.kinds[kind] || SKIP_ON_DAYS : false },
});
/** A finer number for one item; `null` takes it away (the kind's number counts again). */
export function setItemDays(d: DaysDraft, kind: EndKind, name: string, n: number | null): DaysDraft {
  const rest = Object.fromEntries(Object.entries(d.items[kind] || {}).filter(([k]) => k !== itemKey(name)));
  const next = n === null ? rest : { ...rest, [itemKey(name)]: clamp(n, END_MAX) };
  return { ...d, items: { ...d.items, [kind]: next } };
}
/** The days of «Σήμερα». */
export const setTodayDays = (d: DaysDraft, n: number): DaysDraft => ({ ...d, today: clamp(n, TODAY_MAX) });

/** What goes into `settings.endDays`: only what differs from the defaults (so «Όπως τα έφερε η εφαρμογή» saves `{}`). */
export function toSaved(d: DaysDraft): EndDays {
  const kinds = Object.fromEntries(
    END_KINDS.filter((k) => d.kinds[k] !== DEFAULT_END_DAYS.kinds[k]).map((k) => [k, d.kinds[k]]),
  );
  const items = Object.fromEntries(Object.entries(d.items).filter(([, v]) => v && Object.keys(v).length));
  return {
    ...(Object.keys(kinds).length ? { kinds } : {}),
    ...(Object.keys(items).length ? { items } : {}),
    ...(d.today !== TODAY_DEFAULT ? { today: d.today } : {}),
  };
}

/** The items a kind lists under «ανά είδος»: the ones the app knows, then the ones the rows of today have. */
const KNOWN: Partial<Record<EndKind, string[]>> = {
  leave: ['Κανονική άδεια', 'Τιμητική άδεια', 'Αναρρωτική άδεια'],
  med: ['ΕΥ', 'ΕΑ', 'ΕΑΡΒ', 'ΕΟ', 'Νοσοκομείο'],
  move: ['Απόσπαση', 'ΣΧΟΛΕΙΟ', 'Εκτός δύναμης'],
};
export function itemNames(kind: EndKind, rows: readonly EndRow[]): string[] {
  const names = [...(KNOWN[kind] || []), ...rows.filter((r) => r.kind === kind && r.item).map((r) => r.item)];
  return names.filter((n, i) => names.findIndex((x) => itemKey(x) === itemKey(n)) === i);
}
/** The number an item shows: its own, else the one the app would use now. */
export function itemDays(d: DaysDraft, kind: EndKind, name: string): { n: number; own: boolean } {
  const own = d.items[kind]?.[itemKey(name)];
  if (typeof own === 'number') return { n: own, own: true };
  const k = d.kinds[kind];
  const dflt = DEFAULT_END_DAYS.items[kind]?.[itemKey(name)];
  return {
    n:
      typeof dflt === 'number' && d.kinds[kind] === DEFAULT_END_DAYS.kinds[kind] ? dflt : typeof k === 'number' ? k : 0,
    own: false,
  };
}

/**
 * «Όπως τα έφερε η εφαρμογή»: the kinds the dialog lists go back to the defaults; the saved numbers of the others (closed
 * functions) stay. `today` = the line of «Σήμερα» is listed too.
 */
export function resetShown(saved: unknown, listed: readonly EndKind[], today: boolean): DaysDraft {
  const kept = draftOf(saved);
  const base = draftOf({});
  const shown = new Set(listed);
  return {
    kinds: Object.fromEntries(END_KINDS.map((k) => [k, (shown.has(k) ? base : kept).kinds[k]])) as DaysDraft['kinds'],
    items: Object.fromEntries(Object.entries(kept.items).filter(([k]) => !shown.has(k as EndKind))),
    today: today ? base.today : kept.today,
  };
}
