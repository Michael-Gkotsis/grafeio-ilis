// The definitions of «Αναλύσεις» version A «Μεγέθη»: a measure (a number the user follows) and a tile (a measure shown).
//
// Purpose: `MeasureDef`, `TileDef`, `OwnFieldDef` (an own formula, L25.11), `AnaDef` (the shapes) and `readDefs` (the reader of kv «anaDefs»: never throws,
//   drops what it cannot use and every unknown property).
// Does NOT: run a query or know the catalogue (measureCat.ts, measureUse.ts), change the list (commands/handlers/
//   anaDefs.ts) or draw (a later PR). It imports only `saved.ts` and the types: the commands that read the stored list
//   run in the renderer's first chunk (the engine would add ~17 KB gzip to it, see handlers/analyses.ts).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: users upgrade in place and an older or damaged `ilh.db` must never stop the start. Only the kinds 'measure' and
//   'tile', (L25.11) 'field' and (L25.16) 'rule' exist: the reader drops every other kind, so the entry of a newer version is left out
//   here and never written back wrong.
// Covering test: test/analytics-defs.test.ts.
import type { QGroupId } from './questions';
import { readTerm } from './formulaShape';
import { readRule, type RuleDef } from './ruleDefs';
import { readQuery } from './saved';
import type { FormulaMeasure, OwnField, Query, Term } from './types';

/** A question without its days and groups: the screen gives the days (and a split) when it asks. */
export type BaseQuery = Omit<Query, 'range' | 'by'>;
/** The ids of the groups of the gallery (the test checks the list against `QGROUPS` of questions.ts). */
export const GROUP_IDS: QGroupId[] = ['force', 'duty', 'status', 'exit', 'arms', 'cadre', 'hkai'];

/** A number the user follows. `id` is 'd' + a new id for an own measure, 'cat:<slug>' for the catalogue (never stored). */
export interface MeasureDef {
  id: string;
  kind: 'measure';
  /** Greek, 1 to 80 characters. */
  name: string;
  group: QGroupId | 'mine';
  /** ONE Greek sentence: what it counts and when. */
  meaning: string;
  base: BaseQuery;
  /** 'day' = a value for each day (a period shows its last day); 'period' = one total over the days. */
  per: 'day' | 'period';
  /** «% of» this question (e.g. Διαθέσιμοι as % of Δύναμη); the shown unit is then '%'. */
  partOf?: BaseQuery;
  good: 'up' | 'down' | 'mid';
  /** Set by the user only: the catalogue never sets it. */
  limit?: { value: number; side: 'min' | 'max' };
  /** Field keys the measure may be split by (checked with `fieldIn`). */
  splits?: string[];
  /** L25.12: a field of the SAME base source that gives a REASON for a change («Γιατί άλλαξε»); missing = «Πού άλλαξε» by the first split. */
  why?: string;
}
/** The colours of a tile; 'limit' = ok inside the limit, bad outside. */
export type TileColour = 'dark' | 'ok' | 'warn' | 'bad' | 'white' | 'limit';
/** A measure shown as a tile. */
export interface TileDef {
  id: string;
  kind: 'tile';
  /** A `MeasureDef` id: catalogue 'cat:…' or own 'd…'. */
  measure: string;
  /** Shown in CAPITALS on the screen; missing = the name of the measure. */
  title?: string;
  colour: TileColour;
  under: ('change' | 'limit' | 'spark')[];
  press: 'people' | 'measure';
  /** Only 'analyses' is used now; the others are for a later PR. */
  where: ('analyses' | 'today' | 'strength')[];
  order: number;
  /** L25.12: true = the user FOLLOWS the measure (a card on «Τα μεγέθη μου»); a tile with no `big` is the older small tile. */
  big?: true;
  /** L25.12: the limit of a followed measure (stored here, because only a followed measure keeps a limit). */
  limit?: { value: number; side: 'min' | 'max' };
}
/**
 * An own field (L25.11): a formula the user keeps. `per` 'total' = the number of a GROUP (it becomes the measure of a
 * question); 'person' = a number for each person (it becomes an own field of a question).
 */
export interface OwnFieldDef {
  id: string;
  kind: 'field';
  /** Greek, 1 to 80 characters. */
  name: string;
  per: 'person' | 'total';
  expr: Term;
  order?: number;
  /** L25.13b «Δείξε ως»: how the number is written (missing = a number). */
  show?: 'num' | 'pct' | 'people';
  /** L25.13b: decimals shown, 0 to 2 (missing = 1). */
  dec?: 0 | 1 | 2;
  /** L25.13b «Καλό είναι»: which way is good (missing = none said). */
  good?: 'up' | 'down' | 'mid';
}
/** What `state.anaDefs` holds. */
export type AnaDef = MeasureDef | TileDef | OwnFieldDef | RuleDef;

const COLOURS: TileColour[] = ['dark', 'ok', 'warn', 'bad', 'white', 'limit'];
const UNDER = ['change', 'limit', 'spark'] as const;
const WHERE = ['analyses', 'today', 'strength'] as const;
const GOOD = ['up', 'down', 'mid'];
/** The catalogue ids start so; an own id never does. */
export const CAT_PREFIX = 'cat:';
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const text = (x: unknown): x is string => typeof x === 'string' && x !== '';
const pick = <T extends string>(x: unknown, list: readonly T[]): T[] =>
  Array.isArray(x) ? list.filter((k) => x.includes(k)) : [];

/** The base question of a stored one: the light check of `readQuery` (a dummy range), then no range and no groups. */
function readBase(x: unknown): BaseQuery | null {
  if (!isObj(x)) return null;
  const q = readQuery({ ...x, range: { from: '2000-01-01', to: '2000-01-01' }, by: undefined });
  if (!q) return null;
  const { range: _range, by: _by, ...base } = q;
  return base;
}

function readMeasure(e: Record<string, unknown>): MeasureDef | null {
  const base = readBase(e.base);
  if (!base || !text(e.id) || !text(e.name) || !text(e.meaning) || e.id.startsWith(CAT_PREFIX)) return null;
  if (e.per !== 'day' && e.per !== 'period') return null;
  if (!GOOD.includes(e.good as string)) return null;
  const group = e.group === 'mine' || GROUP_IDS.includes(e.group as QGroupId) ? (e.group as MeasureDef['group']) : null;
  if (!group) return null;
  const m: MeasureDef = {
    id: e.id,
    kind: 'measure',
    name: e.name,
    group,
    meaning: e.meaning,
    base,
    per: e.per,
    good: e.good as MeasureDef['good'],
  };
  const part = readBase(e.partOf);
  if (part) m.partOf = part;
  const l = e.limit;
  if (isObj(l) && typeof l.value === 'number' && Number.isFinite(l.value) && (l.side === 'min' || l.side === 'max'))
    m.limit = { value: l.value, side: l.side };
  if (Array.isArray(e.splits)) m.splits = e.splits.filter((k): k is string => text(k));
  if (text(e.why)) m.why = e.why;
  return m;
}

function readTile(e: Record<string, unknown>): TileDef | null {
  if (!text(e.id) || !text(e.measure)) return null;
  const t: TileDef = {
    id: e.id,
    kind: 'tile',
    measure: e.measure,
    colour: COLOURS.includes(e.colour as TileColour) ? (e.colour as TileColour) : 'dark',
    under: pick(e.under, UNDER),
    press: e.press === 'people' ? 'people' : 'measure',
    where: Array.isArray(e.where) ? pick(e.where, WHERE) : ['analyses'],
    order: typeof e.order === 'number' && Number.isFinite(e.order) ? e.order : 0,
  };
  if (typeof e.title === 'string' && e.title.trim()) t.title = e.title;
  if (e.big === true) t.big = true;
  const l = e.limit;
  if (isObj(l) && typeof l.value === 'number' && Number.isFinite(l.value) && (l.side === 'min' || l.side === 'max'))
    t.limit = { value: l.value, side: l.side };
  return t;
}

function readField(e: Record<string, unknown>): OwnFieldDef | null {
  const expr = readTerm(e.expr);
  if (!expr || !text(e.id) || !text(e.name) || e.id.startsWith(CAT_PREFIX)) return null;
  if (e.per !== 'person' && e.per !== 'total') return null;
  const f: OwnFieldDef = { id: e.id, kind: 'field', name: e.name, per: e.per, expr };
  if (typeof e.order === 'number' && Number.isFinite(e.order)) f.order = e.order;
  if (e.show === 'num' || e.show === 'pct' || e.show === 'people') f.show = e.show;
  if (e.dec === 0 || e.dec === 1 || e.dec === 2) f.dec = e.dec;
  if (e.good === 'up' || e.good === 'down' || e.good === 'mid') f.good = e.good;
  return f;
}
/** The own-field key a definition gets: 'f:' + its id as a-z, 0-9 and '-' (at most 40; an id with none of them gives 'f:x'). */
export const ownKeyOf = (id: string): string => 'f:' + (id.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 40) || 'x');
/** The formula measure of a definition with `per` 'total', else null. */
export const formulaOf = (d: OwnFieldDef): FormulaMeasure | null =>
  d.per === 'total' ? { kind: 'formula', expr: d.expr, label: d.name } : null;
/** The own field of a definition with `per` 'person', else null. */
export const ownFieldOf = (d: OwnFieldDef): OwnField | null =>
  d.per === 'person' ? { key: ownKeyOf(d.id), label: d.name, expr: d.expr } : null;

const READERS: Record<string, (e: Record<string, unknown>) => AnaDef | null> = {
  measure: readMeasure,
  tile: readTile,
  field: readField,
  rule: readRule,
};

/**
 * The definitions from a stored value of any shape. Never throws: what is not an object, has no text id, has a kind
 * other than 'measure', 'tile', 'field' or 'rule' (L25.16: the numbers of a finding rule, ruleDefs.ts), or misses a required part is left out; unknown properties
 * are dropped. A measure with a catalogue id ('cat:…') is left out: the catalogue is code, never stored. A tile with a
 * bad colour reads as 'dark', with a bad press as 'measure', with no `where` as 'analyses'.
 */
export function readDefs(x: unknown): AnaDef[] {
  if (!Array.isArray(x)) return [];
  return x.flatMap((e): AnaDef[] => {
    if (!isObj(e) || !text(e.id)) return [];
    const d = READERS[e.kind as string]?.(e) ?? null;
    return d ? [d] : [];
  });
}
