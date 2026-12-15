// What the engine remembers about one unit's template file (a «profile»), and how it is stored in settings.tplProfiles.
// Only types and the safe loader live here (no imports), so settings code can use them without pulling in the engine.
// The engine itself (fingerprint, matching, re-locating) is in tplProfile.ts.
export const PROFILE_VERSION = 1;
export type ProfileKind = 'hkai' | 'hkal' | 'services' | 'roster' | 'weapons' | 'duties' | 'outs' | 'rooms';
export const PROFILE_KINDS: ProfileKind[] = [
  'hkai',
  'hkal',
  'services',
  'roster',
  'weapons',
  'duties',
  'outs',
  'rooms',
];
export type RegionType = 'list' | 'matrix' | 'grid';
// how an element was found: sure by the engine, suggested and accepted by the user, or set by the user
export type Found = 'auto-sure' | 'auto-suggest' | 'user';
export type ElType = 'col' | 'row' | 'label';
// 0-based coordinates; r/c are where it was when the profile was made (it may have moved since)
export interface TplElement {
  concept: string;
  type: ElType;
  sheet: string;
  region: number;
  r?: number;
  c?: number;
  text: string;
  how: Found;
}
export interface RegionSig {
  sheet: string;
  index: number;
  type: RegionType;
  tokens: string[];
  r1: number;
  c1: number;
}
export interface SheetPrint {
  name: string;
  roles: string[];
  tokens: string[];
}
export interface Fingerprint {
  sheets: SheetPrint[];
  regions: RegionSig[];
}
// «ignore this column/row» marks, found again by their header text
export interface IgnoreMark {
  type: 'col' | 'row';
  sheet: string;
  region: number;
  text: string;
  r?: number;
  c?: number;
}
// The unit's own ΗΚΑΙ/ΗΚΑΛ rules (core/excel-in/hkRules.ts): a column or row the lexicon cannot know, mapped by the user. Keys are phraseKey(header text).
// Stored as plain JSON: cols → { t: 'state', keys } | { t: 'placed'|'attached'|'force'|'avail'|'prov' } | { t: 'sum', of: [...] }; rows → { keys, origins?, ranks?, who? }
export interface HkRulesStore {
  cols: Record<string, unknown>;
  rows: Record<string, unknown>;
}
/**
 * Duty check (monthly grid) of the unit: what each code written in the day cells means.
 *   seat    a post of the app (Θ1 → ward guard 1)        kind    a service of the kind without a post
 *   status  a status, not a service (ΕΞ, ΑΔΕΙΑ, ΕΥ, post ΕΣΤ…)   ignore  not a service / text that stays as it is
 * `text` is the code as the unit writes it (the app writes it back so); the key is its codeKey.
 */
export type DutyMeaning =
  | { t: 'seat'; k: string; text: string }
  | { t: 'kind'; kind: string; text: string }
  | { t: 'status'; id: string; name: string; text: string }
  | { t: 'ignore'; text: string };
export interface DutyProfile {
  codes: Record<string, DutyMeaning>;
  cols?: Record<string, string>; // role of a column (name, last, first, aa, asm, essos, post, sub) → the header the user chose
}
/**
 * Lists of the unit on a sheet that does not look like our forms (phase 3b): kind 'services' (a list of services), 'outs'
 * (the outs and the leaves side by side), 'rooms' (people in rooms, with VLOOKUP into a data list). Only what the user
 * chose; what the file shows by itself is found again each time.
 *   sheet  the sheet of the mapping (found again by its words if it has another name)
 *   posts  (services) «word of the file#N» → blk:<service> | post:<seat> | st:<state> (a list of people: ΑΠΕΣΠΑΣΜΕΝΟΙ, ΝΟΣΟΚΟΜΕΙΟ, Ε.Υ…) | ignore   (N = the Nth time the word appears)
 *   cols   role of a column → column (0-based); for outs with the prefix «o.» (outs) or «l.» (leaves)
 *   who    (rooms) sheet → who goes in: '' everyone with a room, else the name of the squadron/company
 *   show   (services) «word of the file#N» → keep (the block shows on the form but is not filled) | remove (the block is not on the form that comes out); the rest is filled as usual
 *   fit    (services) true = the rows and the hours of the mapped blocks follow the Numbers × People / Hours of the app (absent = the file stays as it is)
 *   name   (services / outs) name format in the unit's file: 'short' = «ΕΠΩΝΥΜΟ Α.» (no father's name); absent = the full name as always
 *   heads  (services / outs) same keys as `cols` → normalized heading text of the column when it was saved; if the file changes, the column is found again from it
 *   add    (services) duties of the app that the unit's file lacks and that go into the form that comes out: value «blk:<duty>» or «st:<state>» (a list of people), after = «word#N» of the block they follow ('' = at the end), like = «word#N» of the block whose look they copy
 */
export interface ListAdd {
  value: string;
  after: string;
  like: string;
}
export interface ListProfile {
  sheet: string;
  posts?: Record<string, string>;
  cols?: Record<string, number>;
  who?: Record<string, string>;
  sheets?: string[];
  show?: Record<string, 'keep' | 'remove'>;
  add?: ListAdd[];
  name?: 'short';
  heads?: Record<string, string>;
  fit?: true;
}
/** The role the user gave to a sheet of another unit's roster file (the master sheet is `RosterProfile.sheet`). */
export type RosterRole = 'abs' | 'pres' | 'summary' | 'skip';
/** The roster file of ANOTHER unit (kind 'roster'): only what the user chose; the rest is found again each time. */
export interface RosterProfile {
  sheet: string;
  cols: Record<string, string>;
  ignore: string[];
  order?: 'last-first' | 'first-last';
  roles: Record<string, RosterRole>;
  refill: string[];
  status: Record<string, string>;
  subs: Record<string, string>;
  ranks: Record<string, 'cadre' | 'soldier'>;
}
/** What the user said about a sheet of the weapons file of another unit. */
export type WeaponSheetRole = 'items' | 'derived' | 'skip';
/**
 * The weapons file of ANOTHER unit (kind 'weapons', phase 5): only what the user chose; the rest is found again each time.
 * roles: sheet -> items (a weapons list) | derived (comes from another sheet with formulas, not touched) | skip.
 * cats: sheet -> category of the register (`AssetCat.id`, or «new:name» until it is made) for a sheet whose types do not say it.
 * cols: role of a column (no, type, name, place, barrel, spare, note, rank, aa) -> the header the user picked; ignore: headers that are not read.
 * types: weapon type (phraseKey) -> id of a category | ignore. places: place word (phraseKey) -> `PlaceWord.means` | ignore.
 * holders: text in the name column that is not a person (phraseKey) -> free (not charged, the text stays in the note) | place | skip.
 */
export interface WeaponProfile {
  roles: Record<string, WeaponSheetRole>;
  cats: Record<string, string>;
  cols: Record<string, string>;
  ignore: string[];
  types: Record<string, string>;
  places: Record<string, string>;
  holders: Record<string, string>;
}
export interface TplProfile {
  v: number;
  id: string;
  kind: ProfileKind;
  name?: string;
  fp: Fingerprint;
  elements: TplElement[];
  words: Record<string, string>; // word the unit uses -> concept id (feeds the lexicon «learned» names)
  ignore: IgnoreMark[];
  rules?: HkRulesStore; // the unit's own columns/rows mapped to counting rules (hkRules.ts); until mapped they are warnings and never written
  back?: { num?: 'arabic' | 'greek'; date?: 'hk' | 'slash' | 'slash4'; line?: 'app' | 'person'; accepted?: string[] }; // the back side: format of a line, and the section words the user accepted as a proposal
  ignoreWords?: string[]; // words of the data sheet the user chose to ignore (phraseKey), kept between sessions
  wpn?: WeaponProfile; // kind 'weapons': the unit's own weapons file (core/excel-in/weaponUnit.ts)
  ros?: RosterProfile; // kind 'roster': the unit's own roster file (core/excel-in/rosterUnit.ts)
  duty?: DutyProfile; // kind 'duties': the unit's code vocabulary and the columns the user chose
  lst?: ListProfile; // kinds services / outs / rooms: the unit's own list layouts (see ListProfile)
  ours?: Record<string, string>; // cells the safe writer filled: 'sheet|r:c' -> the text written (a cell that still holds it may be overwritten)
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const arr = <T>(x: unknown, ok: (y: unknown) => y is T): T[] => (Array.isArray(x) ? x.filter(ok) : []);
const isEl = (x: unknown): x is TplElement =>
  isObj(x) &&
  typeof x.concept === 'string' &&
  typeof x.sheet === 'string' &&
  typeof x.text === 'string' &&
  (x.type === 'col' || x.type === 'row' || x.type === 'label') &&
  typeof x.region === 'number';
const isMark = (x: unknown): x is IgnoreMark =>
  isObj(x) &&
  (x.type === 'col' || x.type === 'row') &&
  typeof x.sheet === 'string' &&
  typeof x.text === 'string' &&
  typeof x.region === 'number';
const isRegion = (x: unknown): x is RegionSig =>
  isObj(x) && typeof x.sheet === 'string' && typeof x.index === 'number' && Array.isArray(x.tokens);
const isSheet = (x: unknown): x is SheetPrint =>
  isObj(x) && typeof x.name === 'string' && Array.isArray(x.tokens) && Array.isArray(x.roles);

// The back-side format: only the known values survive
const cleanBack = (b: Record<string, unknown>): NonNullable<TplProfile['back']> => ({
  ...(b.num === 'greek' || b.num === 'arabic' ? { num: b.num } : {}),
  ...(b.date === 'hk' || b.date === 'slash' || b.date === 'slash4' ? { date: b.date } : {}),
  ...(b.line === 'app' || b.line === 'person' ? { line: b.line } : {}),
  ...(Array.isArray(b.accepted) ? { accepted: b.accepted.filter((x): x is string => typeof x === 'string') } : {}),
});

const isDuty = (x: unknown): x is { codes: Record<string, unknown>; cols?: unknown } => isObj(x) && isObj(x.codes);
const str = (x: unknown): x is string => typeof x === 'string';
function cleanDuty(d: { codes: Record<string, unknown>; cols?: unknown }): DutyProfile {
  const codes: Record<string, DutyMeaning> = {};
  for (const [k, m] of Object.entries(d.codes)) {
    if (!isObj(m) || !str(m.text)) continue;
    if (m.t === 'seat' && str(m.k)) codes[k] = { t: 'seat', k: m.k, text: m.text };
    else if (m.t === 'kind' && str(m.kind)) codes[k] = { t: 'kind', kind: m.kind, text: m.text };
    else if (m.t === 'status' && str(m.id) && str(m.name))
      codes[k] = { t: 'status', id: m.id, name: m.name, text: m.text };
    else if (m.t === 'ignore') codes[k] = { t: 'ignore', text: m.text };
  }
  const cols: Record<string, string> = {};
  if (isObj(d.cols)) for (const [k, v] of Object.entries(d.cols)) if (str(v)) cols[k] = v;
  return { codes, ...(Object.keys(cols).length ? { cols } : {}) };
}

const strs = (o: unknown): Record<string, string> =>
  isObj(o) ? (Object.fromEntries(Object.entries(o).filter(([, v]) => str(v))) as Record<string, string>) : {};

// The roster of another unit: only strings and the known roles survive
function cleanRos(x: Record<string, unknown>): RosterProfile {
  const roles = Object.fromEntries(
    Object.entries(strs(x.roles)).filter(([, v]) => ['abs', 'pres', 'summary', 'skip'].includes(v)),
  ) as Record<string, RosterRole>;
  const ranks = Object.fromEntries(
    Object.entries(strs(x.ranks)).filter(([, v]) => v === 'cadre' || v === 'soldier'),
  ) as Record<string, 'cadre' | 'soldier'>;
  return {
    sheet: x.sheet as string,
    cols: strs(x.cols),
    ignore: Array.isArray(x.ignore) ? x.ignore.filter(str) : [],
    ...(x.order === 'last-first' || x.order === 'first-last' ? { order: x.order } : {}),
    roles,
    refill: Array.isArray(x.refill) ? x.refill.filter(str) : [],
    status: strs(x.status),
    subs: strs(x.subs),
    ranks,
  };
}

// The weapons file of another unit: only strings and the known roles survive
function cleanWpn(x: Record<string, unknown>): WeaponProfile {
  const roles = Object.fromEntries(
    Object.entries(strs(x.roles)).filter(([, v]) => ['items', 'derived', 'skip'].includes(v)),
  ) as Record<string, WeaponSheetRole>;
  const holders = Object.fromEntries(
    Object.entries(strs(x.holders)).filter(([, v]) => ['free', 'place', 'skip'].includes(v)),
  );
  return {
    roles,
    cats: strs(x.cats),
    cols: strs(x.cols),
    ignore: Array.isArray(x.ignore) ? x.ignore.filter(str) : [],
    types: strs(x.types),
    places: strs(x.places),
    holders,
  };
}

// The list layouts: only strings and whole non-negative column numbers survive
function cleanLst(x: Record<string, unknown>): ListProfile {
  const posts = strs(x.posts);
  const who = strs(x.who);
  const heads = strs(x.heads);
  const cols = isObj(x.cols)
    ? (Object.fromEntries(
        Object.entries(x.cols).filter(([, v]) => typeof v === 'number' && Number.isInteger(v) && v >= 0),
      ) as Record<string, number>)
    : {};
  const show = isObj(x.show)
    ? (Object.fromEntries(Object.entries(x.show).filter(([, v]) => v === 'keep' || v === 'remove')) as Record<
        string,
        'keep' | 'remove'
      >)
    : {};
  const add: ListAdd[] = Array.isArray(x.add)
    ? x.add
        .filter(
          (a): a is Record<string, unknown> =>
            isObj(a) &&
            typeof a.value === 'string' &&
            /^(blk|st):./.test(a.value) &&
            typeof a.after === 'string' &&
            typeof a.like === 'string' &&
            a.like !== '',
        )
        .map((a) => ({ value: a.value as string, after: a.after as string, like: a.like as string }))
    : [];
  return {
    sheet: x.sheet as string,
    ...(Object.keys(posts).length ? { posts } : {}),
    ...(Object.keys(cols).length ? { cols } : {}),
    ...(Object.keys(who).length ? { who } : {}),
    ...(Array.isArray(x.sheets) ? { sheets: x.sheets.filter(str) } : {}),
    ...(Object.keys(show).length ? { show } : {}),
    ...(add.length ? { add } : {}),
    ...(x.name === 'short' ? { name: 'short' as const } : {}),
    ...(Object.keys(heads).length ? { heads } : {}),
    ...(x.fit === true ? { fit: true as const } : {}),
  };
}

// Anything that may be in an old or damaged state file → valid profiles (absent = []). Profiles of a newer version are dropped
// (this build cannot read them), broken parts are cut away instead of crashing.
export function sanitizeProfiles(x: unknown): TplProfile[] {
  if (!Array.isArray(x)) return [];
  const out: TplProfile[] = [];
  for (const p of x) {
    if (
      !isObj(p) ||
      typeof p.id !== 'string' ||
      !PROFILE_KINDS.includes(p.kind as ProfileKind) ||
      typeof p.v !== 'number' ||
      p.v > PROFILE_VERSION ||
      !isObj(p.fp)
    )
      continue;
    const words: Record<string, string> = {};
    if (isObj(p.words)) for (const [k, v] of Object.entries(p.words)) if (typeof v === 'string') words[k] = v;
    out.push({
      v: p.v,
      id: p.id,
      kind: p.kind as ProfileKind,
      ...(typeof p.name === 'string' ? { name: p.name } : {}),
      fp: { sheets: arr(p.fp.sheets, isSheet), regions: arr(p.fp.regions, isRegion) },
      elements: arr(p.elements, isEl),
      words,
      ignore: arr(p.ignore, isMark),
      ...(isObj(p.rules)
        ? { rules: { cols: isObj(p.rules.cols) ? p.rules.cols : {}, rows: isObj(p.rules.rows) ? p.rules.rows : {} } }
        : {}),
      ...(isObj(p.back) ? { back: cleanBack(p.back) } : {}),
      ...(Array.isArray(p.ignoreWords)
        ? { ignoreWords: p.ignoreWords.filter((x): x is string => typeof x === 'string') }
        : {}),
      ...(isDuty(p.duty) ? { duty: cleanDuty(p.duty) } : {}),
      ...(isObj(p.ros) && typeof p.ros.sheet === 'string' ? { ros: cleanRos(p.ros) } : {}),
      ...(isObj(p.wpn) ? { wpn: cleanWpn(p.wpn) } : {}),
      ...(isObj(p.lst) && typeof p.lst.sheet === 'string' ? { lst: cleanLst(p.lst) } : {}),
      ...(isObj(p.ours)
        ? {
            ours: Object.fromEntries(Object.entries(p.ours).filter(([, v]) => typeof v === 'string')) as Record<
              string,
              string
            >,
          }
        : {}),
    });
  }
  return out;
}
export const profilesOf = (st: { tplProfiles?: unknown } | undefined): TplProfile[] =>
  sanitizeProfiles(st?.tplProfiles);
