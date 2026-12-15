// The own TILES of «Αναλύσεις › Τα μεγέθη μου»: the small boxes in a row above the cards, and the changes of the row.
//
// Purpose: `isSmall` (a tile with no `big`), `DEFAULT_TILES` (the row shown until the user changes something),
//   `smallTiles` (the row in order), `putTile`, `dropTile`, `shiftTile` (each gives the WHOLE new row of small tiles, for
//   ONE `setTile` command), `nextTileId`.
// Does NOT: run a query, know the catalogue (it holds only ids) or write anything (commands/handlers/anaDefs.ts).
// Owner layer: core/analytics (pure: no fs, no Electron, no React). It imports only defs.ts types, so the command that
//   uses it stays in the renderer's first chunk (the engine would add ~17 KB gzip to it).
// Why: a small tile is a `TileDef` WITHOUT `big` and with `where` 'analyses'; a followed card has `big`. With no small tile
//   stored the screen shows the default row, which is NOT stored: the first change writes the whole row and the change
//   together, so one undo brings the default row back.
// Covering test: test/analyses-tiles.test.ts.
import type { AnaDef, TileColour, TileDef } from './defs';

/** The default row (catalogue ids): Δύναμη, Διαθέσιμοι (a share of the strength), Κωλυόμενοι, Απόντες, as in «Η Ίλη τώρα». */
export const DEFAULT_TILES: readonly { measure: string; colour: TileColour }[] = [
  { measure: 'cat:total', colour: 'dark' },
  { measure: 'cat:avail', colour: 'ok' },
  { measure: 'cat:kol', colour: 'warn' },
  { measure: 'cat:absent', colour: 'bad' },
];

/** True for a small tile of «Αναλύσεις» (a followed card has `big`). */
export const isSmall = (d: AnaDef): d is TileDef => d.kind === 'tile' && d.big !== true && d.where.includes('analyses');
const byOrder = (a: TileDef, b: TileDef): number => a.order - b.order;

const defaultTile = (x: (typeof DEFAULT_TILES)[number], i: number): TileDef => ({
  id: 'tile:' + x.measure,
  kind: 'tile',
  measure: x.measure,
  colour: x.colour,
  under: ['change'],
  // L25.12c: the four ΗΚΑΙ numbers list their people on a press, like the boxes of «Η Ίλη τώρα»
  press: 'people',
  where: ['analyses'],
  order: i + 1,
});

/** True when the user stored at least one small tile (else the default row shows). */
export const hasSmallStored = (defs: readonly AnaDef[]): boolean => defs.some(isSmall);
/** The small tiles in order: the stored ones by `order`, or the default row when none is stored. */
export function smallTiles(defs: readonly AnaDef[]): TileDef[] {
  const own = defs.filter(isSmall).sort(byOrder);
  return own.length ? own : DEFAULT_TILES.map(defaultTile);
}

const renumber = (tiles: TileDef[]): TileDef[] => tiles.map((t, i) => ({ ...t, order: i + 1 }));
/** A new id for a tile: 't' + the next number after the biggest 't<number>' in `defs`. */
export function nextTileId(defs: readonly AnaDef[]): string {
  const used = defs.flatMap((d) => (/^t(\d+)$/.test(d.id) ? [+d.id.slice(1)] : []));
  return 't' + (Math.max(0, ...used) + 1);
}
/** The new row with `tile` in it: it replaces the tile with the same id, else it goes last. */
export function putTile(defs: readonly AnaDef[], tile: TileDef): TileDef[] {
  const now = smallTiles(defs);
  return renumber(now.some((t) => t.id === tile.id) ? now.map((t) => (t.id === tile.id ? tile : t)) : [...now, tile]);
}
/** The new row without the tile `id`. */
export const dropTile = (defs: readonly AnaDef[], id: string): TileDef[] =>
  renumber(smallTiles(defs).filter((t) => t.id !== id));
/** The new row after the tile `id` moves one place; the same row when it cannot move. */
export function shiftTile(defs: readonly AnaDef[], id: string, dir: 'left' | 'right'): TileDef[] {
  const now = [...smallTiles(defs)];
  const at = now.findIndex((t) => t.id === id);
  const to = at + (dir === 'left' ? -1 : 1);
  if (at < 0 || to < 0 || to >= now.length) return renumber(now);
  [now[at], now[to]] = [now[to], now[at]];
  return renumber(now);
}
