// Handler: the own measures and tiles of «Αναλύσεις» «Μεγέθη» (save, delete, move).
//
// Purpose: `handleAnaDef` runs `saveDef`, `deleteDef` and `moveDef`: each one changes `state.anaDefs` (kv «anaDefs»)
//   and nothing else.
// Does NOT: write Excel (`files: []`), run the question, or check its fields against the sources: like handlers/
//   analyses.ts it imports only the reader (`readDefs`, defs.ts) and never the engine or the catalogue code
//   (measureCat.ts): the commands run in the renderer's first chunk. So a tile may point to a catalogue measure by its
//   `CAT_PREFIX` id; whether that id exists is checked by the screen that offers the choice.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: the kv key `anaDefs` is stored per entry (`KV_ENTRIES` 'ids'), so one undo puts back only the entries changed
//   (deleting a measure with its tiles is ONE command, so one undo). A refusal is a thrown Greek error.
// Covering test: test/analytics-defs.test.ts.
import { CAT_PREFIX, readDefs, type AnaDef, type TileDef } from '../../analytics/defs';
import { RULE_NAMES } from '../../analytics/ruleDefs';
import { nameProblem } from '../../analytics/saved';
import type { AppState } from '../../model/state';
import type { CommandOf, Result } from '../types';

const quote = (n: string): string => '«' + n + '»';
const isTile = (d: AnaDef): d is TileDef => d.kind === 'tile';
const BAD = {
  tile: 'Το πλακίδιο δεν είναι σωστό',
  field: 'Ο τύπος του πεδίου δεν είναι σωστός',
  measure: 'Το μέγεθος δεν έχει σωστή ερώτηση',
  rule: 'Ο κανόνας δεν είναι σωστός',
} as const;

/** The clean definition, or a thrown Greek refusal: name of a measure, the shape, and the measure of a tile. */
function checked(def: AnaDef, list: AnaDef[]): AnaDef {
  if (def.kind === 'measure') {
    const bad = nameProblem(def.name);
    if (bad) throw new Error(bad.replace('την ανάλυση', 'το μέγεθος'));
    if (def.id.startsWith(CAT_PREFIX)) throw new Error('Το μέγεθος της εφαρμογής δεν αλλάζει');
  }
  if (def.kind === 'field') {
    const bad = nameProblem(def.name);
    if (bad) throw new Error(bad.replace('την ανάλυση', 'το πεδίο'));
  }
  const clean = readDefs([def.kind === 'measure' || def.kind === 'field' ? { ...def, name: def.name.trim() } : def])[0];
  if (!clean) throw new Error(BAD[def.kind]);
  if (
    clean.kind === 'tile' &&
    !clean.measure.startsWith(CAT_PREFIX) &&
    !list.some((d) => d.kind === 'measure' && d.id === clean.measure)
  )
    throw new Error('Το πλακίδιο δείχνει μέγεθος που δεν υπάρχει');
  return clean;
}

/** The title a history line shows for a definition: the name of a measure, the title of a tile or the measure's id. */
const titleOf = (d: AnaDef): string =>
  d.kind === 'tile' ? d.title || d.measure : d.kind === 'rule' ? RULE_NAMES[d.rule] : d.name;
const WORD = { measure: 'μεγέθους ', tile: 'πλακιδίου ', field: 'πεδίου ', rule: 'κανόνα ' } as const;

/**
 * Handler of the three definition commands. A new tile with `order` 0 goes last. Deleting a measure also deletes the
 * tiles that show it, and says how many.
 */
export function handleAnaDef(s: AppState, c: CommandOf<'saveDef' | 'deleteDef' | 'moveDef' | 'setFollow' | 'setTile'>): Result {
  const list = s.anaDefs || [];
  const put = (anaDefs: AnaDef[], text: string): Result => ({ state: { ...s, anaDefs }, text, files: [] });
  if (c.t === 'setFollow') return setFollow(s, list, c.tiles, c.note);
  if (c.t === 'setTile') return setTile(s, list, c.tiles, c.note);
  if (c.t === 'saveDef') {
    const d = checked(c.def, list);
    const old = list.find((x) => x.id === d.id);
    if (old && old.kind !== d.kind) throw new Error('Ο κωδικός το έχει άλλο είδος');
    const text = 'Αποθήκευση ' + WORD[d.kind] + quote(titleOf(d));
    const tilesN = list.filter(isTile).length;
    const next = d.kind === 'tile' && !old ? { ...d, order: d.order || tilesN + 1 } : d;
    return put(old ? list.map((x) => (x === old ? next : x)) : [...list, next], text);
  }
  const old = list.find((x) => x.id === c.id);
  if (!old) {
    if (c.t === 'deleteDef' && c.id.startsWith(CAT_PREFIX)) throw new Error('Το μέγεθος της εφαρμογής δεν διαγράφεται');
    throw new Error('Δεν βρέθηκε το ' + (c.t === 'moveDef' ? 'πλακίδιο' : 'μέγεθος'));
  }
  if (c.t === 'deleteDef') {
    const gone = (x: AnaDef): boolean => x === old || (old.kind === 'measure' && isTile(x) && x.measure === old.id);
    const n = list.filter((x) => x !== old && gone(x)).length;
    return put(
      list.filter((x) => !gone(x)),
      'Διαγραφή ' + WORD[old.kind] +
        quote(titleOf(old)) +
        (n ? ' και ' + n + (n === 1 ? ' πλακίδιο' : ' πλακίδια') : ''),
    );
  }
  return moveTile(s, old, c.dir, list);
}

/** Moves a tile one place among the tiles by `order`: the tiles are put in order, then it swaps with its neighbour. */
function moveTile(s: AppState, old: AnaDef, dir: 'up' | 'down', list: AnaDef[]): Result {
  if (!isTile(old)) throw new Error('Μόνο τα πλακίδια αλλάζουν θέση');
  const tiles = list
    .filter(isTile)
    .map((t, i) => ({ t, i }))
    .sort((a, b) => a.t.order - b.t.order || a.i - b.i)
    .map((x) => x.t);
  const at = tiles.indexOf(old);
  const to = at + (dir === 'up' ? -1 : 1);
  if (to < 0 || to >= tiles.length) throw new Error('Το πλακίδιο είναι ήδη ' + (dir === 'up' ? 'πρώτο' : 'τελευταίο'));
  const order = new Map<TileDef, number>(tiles.map((t, i) => [t, i + 1]));
  order.set(old, to + 1);
  order.set(tiles[to], at + 1);
  const anaDefs = list.map((x) =>
    isTile(x) && order.get(x) !== x.order ? { ...x, order: order.get(x) as number } : x,
  );
  return { state: { ...s, anaDefs }, text: 'Μετακίνηση πλακιδίου ' + quote(titleOf(old)), files: [] };
}

const isFollowed = (d: AnaDef): boolean => d.kind === 'tile' && d.big === true;
/**
 * `setFollow`: the followed tiles (`big`) become exactly `tiles` (cleaned by `readDefs`, a tile of a measure that does not
 * exist refused); every other definition stays where it is. One command = one undo, also the first one that writes the
 * default set.
 */
function setFollow(s: AppState, list: AnaDef[], tiles: TileDef[], note: string): Result {
  const clean = tiles.map((t) => checked({ ...t, big: true }, list)).filter((d): d is TileDef => isTile(d));
  const ids = new Set<string>();
  const unique = clean.filter((t) => !ids.has(t.id) && ids.add(t.id));
  const rest = list.filter((d) => !isFollowed(d) && !ids.has(d.id));
  return { state: { ...s, anaDefs: [...rest, ...unique] }, text: note, files: [] };
}

const isSmallTile = (d: AnaDef): boolean => d.kind === 'tile' && d.big !== true && d.where.includes('analyses');
/**
 * `setTile`: the small tiles of «Αναλύσεις» (no `big`) become exactly `tiles` (cleaned by `readDefs`, `big` taken off, a
 * tile of a measure that does not exist refused); every other definition stays. One command = one undo, also the first
 * one, which writes the default row together with the change.
 */
function setTile(s: AppState, list: AnaDef[], tiles: TileDef[], note: string): Result {
  const clean = tiles
    .map((t) => {
      const { big: _big, ...rest } = t;
      return checked({ ...rest, where: ['analyses'] }, list);
    })
    .filter((d): d is TileDef => isTile(d));
  const ids = new Set<string>();
  const unique = clean.filter((t) => !ids.has(t.id) && ids.add(t.id));
  const rest = list.filter((d) => !isSmallTile(d) && !ids.has(d.id));
  return { state: { ...s, anaDefs: [...rest, ...unique] }, text: note, files: [] };
}
