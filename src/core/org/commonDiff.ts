// Common settings that differ (pure): what `takeCommon` of today's values of this office would change in the copy of an office below.
//
// Purpose: `commonDiff` (the parts sent before whose order is done, as lines «τι, δικά μας, δικά τους»), `withCommonSent`,
//   `withCommonLeft` (the marks of `ChildOffice.common` in org.json).
// Does NOT: compare by a rule of its own (the only rule is `commonApply` of common.ts), read copies (main/shared/db/common.ts)
//   or send anything.
// Owner layer: core/org (pure: no fs, no Electron, no React).
// Why: an office below may have a good reason for another value: «Άφησέ το έτσι» keeps a short mark of BOTH values, so the
//   difference comes back when one of them changes.
// Covering test: test/levels-common-diff.test.ts.
import { dm, dmy } from '../lib/dates';
import type { OwnField } from '../model/ownField';
import { fieldKey } from '../people/ownCommon';
import { TYPE_WORD, typeOf, WHO_WORD } from '../people/ownFields';
import { threeOf } from '../people/ownTake';
import { itemKey, LIST_NAME } from '../people/ranks';
import { COMMON_LISTS, COMMON_PARTS, type CommonData, type CommonPart } from './common';
import type { ChildOffice, OrgFile } from './types';
import { hashOf } from './viewsShared';

/** One line of the window. */
export interface DiffLine {
  what: string;
  ours: string;
  theirs: string;
}

/** One part that differs; `mark` = the short mark of both values, for «Άφησέ το έτσι». */
export interface PartDiff {
  part: CommonPart;
  name: string;
  mark: string;
  lines: DiffLine[];
}

/** A line with the raw values of both sides (what the mark is made of). */
type Raw = DiffLine & { raw: unknown };

const NONE = '—';
const json = (v: unknown): string => JSON.stringify(v) ?? '';
const union = (a: readonly string[], b: readonly string[]): string[] => [...new Set([...a, ...b])].sort();
const line = (what: string, ours: string, theirs: string, a: unknown, b: unknown): Raw => ({
  what,
  ours,
  theirs,
  raw: [what, a ?? null, b ?? null],
});

const RULE_NAMES: Record<string, string> = {
  noConsecHol: 'Όχι συνεχόμενες αργίες',
  restDays: 'Μέρες ανάπαυσης',
  numRest: 'Ίδιο νούμερο ξανά μετά από (μέρες)',
  numRots: 'Ποια νούμερα εναλλάσσονται',
  strictUnarmed: 'Αυστηρά Άοπλοι',
  dutyMax: 'Όριο υπηρεσιών',
  dutyMaxPer: 'Το όριο μετρά',
  newAvg: 'Οι νέοι ξεκινούν από τον μέσο όρο',
  twoPerDay: 'Δύο υπηρεσίες την ίδια μέρα',
  twoGap: 'Ώρες ανάμεσα σε δύο υπηρεσίες',
  rotate: 'Εναλλαγή υπηρεσιών',
  hkTime: 'Ώρα ΗΚΑΙ',
  armBefore: 'Όπλο έξω πριν (λεπτά)',
  armAfter: 'Όπλο μέσα μετά (λεπτά)',
  armAuto: 'Αυτόματη κίνηση όπλων',
  week: 'Ώρες ανά μέρα',
};

function say(v: unknown): string {
  if (v === undefined) return NONE;
  if (typeof v === 'boolean') return v ? 'Ναι' : 'Όχι';
  if (typeof v === 'object') return 'Άλλη ρύθμιση';
  return String(v);
}

function holidayLines(before: CommonData, after: CommonData): Raw[] {
  const a = after.settings;
  const b = before.settings;
  const days = union(Object.keys(a.holidays ?? {}), Object.keys(b.holidays ?? {}))
    .filter((d) => a.holidays?.[d] !== b.holidays?.[d])
    .map((d) =>
      line('Αργία ' + dmy(d), a.holidays?.[d] ?? NONE, b.holidays?.[d] ?? NONE, a.holidays?.[d], b.holidays?.[d]),
    );
  const off = (a.holidaysOff ?? [])
    .filter((d) => !b.holidaysOff?.includes(d))
    .map((d) => line('Αργία ' + dmy(d), 'Δεν ισχύει', 'Ισχύει', true, false));
  const yearly = (a.holidaysYearly ?? [])
    .filter((d) => !b.holidaysYearly?.includes(d))
    .map((d) => line('Αργία ' + dm('2000-' + d), 'Κάθε χρόνο', 'Όχι κάθε χρόνο', true, false));
  return [...days, ...off, ...yearly];
}

function listLines(before: CommonData, after: CommonData): Raw[] {
  return COMMON_LISTS.flatMap((id) => {
    const a = after.settings.lists?.[id];
    const b = before.settings.lists?.[id];
    const title = LIST_NAME[id] + ': ';
    const items = (a?.add ?? []).flatMap((x): Raw[] => {
      const y = b?.add?.find((i) => itemKey(i.name) === itemKey(x.name));
      if (json(x) === json(y)) return [];
      const words = (i: object) => Object.values(i).join(' · ');
      return [line(title + x.name, words(x), y ? words(y) : NONE, x, y)];
    });
    const hidden = union(a?.hide ?? [], b?.hide ?? []).flatMap((k): Raw[] => {
      const ours = !!a?.hide?.includes(k);
      if (ours === !!b?.hide?.includes(k)) return [];
      const word = (h: boolean) => (h ? 'Κρυμμένο' : 'Φαίνεται');
      return [line(title + k, word(ours), word(!ours), ours, !ours)];
    });
    return [...items, ...hidden];
  });
}

function ruleLines(before: CommonData, after: CommonData): Raw[] {
  const a = after.rules as unknown as Record<string, unknown>;
  const b = before.rules as unknown as Record<string, unknown>;
  return union(Object.keys(a), Object.keys(b))
    .filter((k) => json(a[k]) !== json(b[k]))
    .map((k) => line(RULE_NAMES[k] ?? k, say(a[k]), say(b[k]), a[k], b[k]));
}

const TAB_WORD = { admin: 'Διοικητικά', pers: 'Προσωπικά' };

/** What of a definition is compared, with its words. */
const FIELD_PARTS: readonly [string, (f: OwnField) => unknown, (f: OwnField) => string][] = [
  ['Όνομα', (f) => f.name, (f) => f.name],
  ['Είδος', (f) => typeOf(f), (f) => TYPE_WORD[typeOf(f)]],
  ['Για', (f) => f.who, (f) => WHO_WORD[f.who]],
  ['Επιλογές', (f) => f.items, (f) => threeOf(f.items ?? []) || NONE],
  ['Κρυμμένες επιλογές', (f) => f.off, (f) => threeOf(f.off ?? []) || NONE],
  ['Καρτέλα', (f) => f.tab, (f) => (f.tab ? TAB_WORD[f.tab] : 'Στοιχεία')],
  ['Ζητιέται στο νέο άτομο', (f) => f.inNew, (f) => (f.inNew ? 'Ναι' : 'Όχι')],
  ['Ειδοποίηση (μέρες πριν)', (f) => f.warn, (f) => (f.warn === undefined ? NONE : String(f.warn))],
];

function fieldLines(before: CommonData, after: CommonData): Raw[] {
  return (after.ownFields ?? []).flatMap((a): Raw[] => {
    const b = before.ownFields?.find((f) => f.id === a.id);
    const what = `Πεδίο «${(b ?? a).name}»`;
    const words = (f: OwnField) => FIELD_PARTS.map((p) => p[1](f) ?? null);
    if (!b) return [line(what, TYPE_WORD[typeOf(a)], NONE, words(a), null)];
    return FIELD_PARTS.flatMap(([name, value, say]): Raw[] => {
      const [x, y] = [value(a), value(b)];
      return json(x) === json(y) ? [] : [line(`${what}: ${name}`, say(a), say(b), x, y)];
    });
  });
}

/** Only the fields that were sent: a field made or kept at home later is no difference. */
const sentOnly = (ours: CommonData, child: ChildOffice): CommonData => {
  const keys = new Set(child.common?.fields?.keys ?? []);
  return { ...ours, ownFields: (ours.ownFields ?? []).filter((f) => keys.has(fieldKey(f))) };
};

/** The words of the difference of each part; `after` = the office below after `takeCommon`. A new part of `COMMON_PARTS` joins here. */
const DIFFERS: Record<CommonPart, (before: CommonData, after: CommonData) => Raw[]> = {
  holidays: holidayLines,
  lists: listLines,
  rules: ruleLines,
  fields: fieldLines,
};

/** The parts of `child` to compare now: sent before, and that order done there. */
export function commonDue(child: ChildOffice): CommonPart[] {
  const failed = new Set((child.ordersBad ?? []).map((b) => b.id));
  return COMMON_PARTS.map((p) => p.id).filter((id) => {
    const order = child.common?.[id]?.order;
    return !!order && !failed.has(order) && !!child.ordersDone?.includes(order);
  });
}

/** What differs on the copy `theirs` of `child`, without the differences the user left so. */
export function commonDiff(child: ChildOffice, theirs: CommonData, ours: CommonData): PartDiff[] {
  const due = commonDue(child);
  return COMMON_PARTS.filter((p) => due.includes(p.id)).flatMap((p): PartDiff[] => {
    const from = p.id === 'fields' ? sentOnly(ours, child) : ours;
    const lines = DIFFERS[p.id](theirs, p.apply(theirs, p.of(from)));
    const mark = hashOf(json(lines.map((l) => l.raw)));
    if (!lines.length || child.common?.[p.id]?.left === mark) return [];
    return [{ part: p.id, name: p.name, mark, lines: lines.map(({ raw: _raw, ...l }) => l) }];
  });
}

const onChild = (org: OrgFile, childId: string, f: (c: ChildOffice) => ChildOffice): OrgFile => ({
  ...org,
  children: org.children.map((c) => (c.id === childId ? f(c) : c)),
});

/** After a send: each part remembers its order (and forgets what was left so); `keys` = the own fields that went. */
export const withCommonSent = (
  org: OrgFile,
  childId: string,
  parts: readonly CommonPart[],
  order: string,
  keys: readonly string[] = [],
): OrgFile =>
  onChild(org, childId, (c) => {
    const all = union(c.common?.fields?.keys ?? [], keys);
    const entry = (p: CommonPart) => ({ order, ...(p === 'fields' && all.length && { keys: all }) });
    return { ...c, common: { ...c.common, ...Object.fromEntries(parts.map((p) => [p, entry(p)])) } };
  });

/** «Άφησέ το έτσι»: keeps the mark of each difference shown. A part never sent gets none. */
export const withCommonLeft = (org: OrgFile, childId: string, marks: Record<string, string>): OrgFile =>
  onChild(org, childId, (c) => {
    const common = { ...c.common };
    for (const p of COMMON_PARTS) {
      const e = common[p.id];
      if (e && marks[p.id]) common[p.id] = { ...e, left: marks[p.id] };
    }
    return { ...c, common };
  });

/** `ChildOffice.common` from unknown JSON: an entry needs its order id; unknown parts go. */
export function readCommonSent(v: unknown): ChildOffice['common'] {
  if (typeof v !== 'object' || v === null) return undefined;
  const out: NonNullable<ChildOffice['common']> = {};
  for (const p of COMMON_PARTS) {
    const e = (v as Record<string, { order?: unknown; left?: unknown; keys?: unknown } | undefined>)[p.id];
    if (!e || typeof e.order !== 'string' || !e.order) continue;
    const keys = Array.isArray(e.keys) ? e.keys.filter((k): k is string => typeof k === 'string') : [];
    out[p.id] = { order: e.order, ...(typeof e.left === 'string' && { left: e.left }), ...(keys.length && { keys }) };
  }
  return Object.keys(out).length ? out : undefined;
}
