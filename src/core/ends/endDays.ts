// The days of warning of «Λήξεις»: defaults, the reader of the saved settings and the number for one item.
//
// Purpose: `DEFAULT_END_DAYS`, `readEndDays` (a reader that never throws and ignores junk), `warnDaysFor` (the days of one
//   item: its own number, else its kind's, else the default; `null` = off), `todayDaysOf`, and the words of the kinds.
// Does NOT: find the ends (ends.ts), save anything or draw the dialog.
// Owner layer: core/ends (no fs, no Electron, no React).
// Why: PE.1 (Michael 15/12, B21): every kind has its own number; a finer number per item; a switch per kind.
// @decision Michael 15/12: defaults leaves 3 (Τιμητική 1), medical 3, penalties 2, moves 14 (Σχολείο 7, Εκτός δύναμης 7),
//   cadre 7, measures 7, ΕΣΣΟ 14, exceptions off (2 when switched on); «Σήμερα»: 2 days.
// @decision Michael 23/12 (proposal 7): the last day of an απαλλαγή warns 2 days before.
// @decision Michael 23/12 (proposal 13): the limit of an absence warns 2 days before.
// @decision Michael 17/12 (G1, G2): ΤΑΠ reminder 14 days, exact discharge day 30 days.
// The kind `own` (an own date field) has only its switch: each field has its own days (`OwnField.warn`), so its number here
//   is never read.
// Covering test: test/pe1-end-days.test.ts.
import type { EndDays, EndKind } from '../model/endDays';
import { itemKey } from '../people/ranks';

/** The kinds in the order of the page and of the dialog. */
export const END_KINDS: readonly EndKind[] = [
  'absence',
  'leave',
  'med',
  'pun',
  'move',
  'cadre',
  'apal',
  'measure',
  'esso',
  'skip',
  'tap',
  'discharge',
  'own',
];

/** The chip / dialog words of a kind (B19, B21). */
export const END_KIND_WORD: Record<EndKind, string> = {
  leave: 'Άδειες',
  med: 'Ιατρικά',
  pun: 'Ποινές',
  move: 'Κινήσεις',
  cadre: 'Στελέχη',
  apal: 'Απαλλαγές',
  measure: 'Ευεργετικά μέτρα',
  esso: 'ΕΣΣΟ',
  skip: 'Εξαιρέσεις',
  tap: 'ΤΑΠ',
  discharge: 'Απολύσεις',
  absence: 'Απουσίες',
  own: 'Δικά μου πεδία',
};

/** What the first word of a row says («Άδεια · Κανονική άδεια»). */
export const END_KIND_ROW: Record<EndKind, string> = {
  leave: 'Άδεια',
  med: 'Ιατρικό',
  pun: 'Ποινή',
  move: 'Κινήσεις',
  cadre: 'Στέλεχος',
  apal: 'Απαλλαγή',
  measure: 'Ευεργετικό μέτρο',
  esso: 'Απόλυση ΕΣΣΟ',
  skip: 'Εξαίρεση',
  tap: 'ΤΑΠ',
  discharge: 'Απόλυση',
  absence: 'Απουσία',
  own: 'Δικό μου πεδίο',
};

/** The longest warning, in days. */
export const END_MAX = 365;
/** The most days ahead «Σήμερα» may show. */
export const TODAY_MAX = 7;
/** «Σήμερα» shows the ends of this many days (today and tomorrow) when the user said nothing. */
export const TODAY_DEFAULT = 2;
/** The number a kind gets when the user switches it on without a number (the exceptions). */
export const SKIP_ON_DAYS = 2;

/** The defaults of B21. `false` = off. */
export const DEFAULT_END_DAYS: {
  kinds: Record<EndKind, number | false>;
  items: Partial<Record<EndKind, Record<string, number | false>>>;
} = {
  kinds: { leave: 3, med: 3, pun: 2, move: 14, cadre: 7, apal: 2, measure: 7, esso: 14, skip: false, tap: 14, discharge: 30, absence: 2, own: 1 },
  items: {
    leave: { [itemKey('Τιμητική άδεια')]: 1 },
    move: { [itemKey('ΣΧΟΛΕΙΟ')]: 7, [itemKey('Εκτός δύναμης')]: 7 },
  },
};

const day = (v: unknown): number | false | undefined =>
  v === false
    ? false
    : typeof v === 'number' && Number.isFinite(v)
      ? Math.min(END_MAX, Math.max(0, Math.round(v)))
      : undefined;

/**
 * Reads `settings.endDays`: anything that is not a known kind, a number 0..365 or `false` is dropped. Never throws.
 * @param raw - the saved value (any shape)
 */
export function readEndDays(raw: unknown): EndDays {
  if (!raw || typeof raw !== 'object') return {};
  const r = raw as Record<string, unknown>;
  const kinds: NonNullable<EndDays['kinds']> = {};
  const items: NonNullable<EndDays['items']> = {};
  const rk = r.kinds && typeof r.kinds === 'object' ? (r.kinds as Record<string, unknown>) : {};
  const ri = r.items && typeof r.items === 'object' ? (r.items as Record<string, unknown>) : {};
  for (const k of END_KINDS) {
    const v = day(rk[k]);
    if (v !== undefined) kinds[k] = v;
    const row = ri[k];
    if (!row || typeof row !== 'object') continue;
    const own = Object.fromEntries(
      Object.entries(row as Record<string, unknown>)
        .map(([name, n]) => [name, day(n)] as const)
        .filter((e): e is [string, number | false] => e[1] !== undefined),
    );
    if (Object.keys(own).length) items[k] = own;
  }
  const today =
    typeof r.today === 'number' && Number.isFinite(r.today)
      ? Math.min(TODAY_MAX, Math.max(0, Math.round(r.today)))
      : undefined;
  return {
    ...(Object.keys(kinds).length ? { kinds } : {}),
    ...(Object.keys(items).length ? { items } : {}),
    ...(today !== undefined ? { today } : {}),
  };
}

/**
 * The days of warning of one item of a kind: the user's number for the item, else for the kind, else the default of the
 * item, else the default of the kind. `null` = off (the item or its kind is switched off).
 * @param cfg - `readEndDays` result
 * @param kind - the kind of end
 * @param item - the name of the item («Τιμητική άδεια», «ΣΧΟΛΕΙΟ»); '' for the whole kind
 */
export function warnDaysFor(cfg: EndDays, kind: EndKind, item = ''): number | null {
  const key = item ? itemKey(item) : '';
  const kindSet = cfg.kinds?.[kind];
  // the switch of the kind wins over any number of an item (a kind off has no ends at all)
  if (kindSet === false || (kindSet === undefined && DEFAULT_END_DAYS.kinds[kind] === false)) return null;
  const own = key ? cfg.items?.[kind]?.[key] : undefined;
  const v = own ?? kindSet ?? (key ? DEFAULT_END_DAYS.items[kind]?.[key] : undefined) ?? DEFAULT_END_DAYS.kinds[kind];
  return v === false ? null : v;
}

/** How many days from today «Σήμερα» shows ends as jobs (0 = none). */
export const todayDaysOf = (cfg: EndDays): number => cfg.today ?? TODAY_DEFAULT;

/** The sentence under «Μέρες ειδοποίησης…»: «3 μέρες πριν». */
export const daysBefore = (n: number): string => (n === 1 ? '1 μέρα πριν' : n + ' μέρες πριν');
