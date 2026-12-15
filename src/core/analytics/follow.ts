// The measures the user FOLLOWS in «Αναλύσεις › Τα μεγέθη μου»: the list, the default set, and the changes of it.
//
// Purpose: `followed` (the followed tiles in order), `DEFAULT_FOLLOW` (the set shown until the user changes something),
//   `toggleFollow`, `moveFollow`, `setLimit` (each gives the WHOLE new list of followed tiles, for ONE `setFollow` command).
// Does NOT: run a query, know the catalogue (it holds only ids), or write anything (commands/handlers/anaDefs.ts).
// Owner layer: core/analytics (pure: no fs, no Electron, no React). It imports only defs.ts types, so the command that
//   uses it stays in the renderer's first chunk (the engine would add ~17 KB gzip to it).
// Why: a followed measure is a tile with `big: true` and `where: ['analyses']`. With none stored, the screen shows the
//   default set, which is NOT stored: the first change writes the whole set and the change together, so one undo
//   brings back the default set.
// Covering test: test/analyses-home.test.ts.
import type { AnaDef, TileDef } from './defs';

/** The measures of the default set, in order (catalogue ids). */
export const DEFAULT_FOLLOW: readonly string[] = [
  'cat:avail',
  'cat:absent',
  'cat:duties',
  'cat:empty-seats',
  'cat:leave-days',
  'cat:weapons-out',
];

/** The id of the tile that follows `measure`: stable, so a default tile written later is the same tile. */
export const tileIdOf = (measure: string): string => 'f:' + measure;

const isFollow = (d: AnaDef): d is TileDef => d.kind === 'tile' && d.big === true && d.where.includes('analyses');
const byOrder = (a: TileDef, b: TileDef): number => a.order - b.order;

/** A tile that follows `measure` at place `order`. */
function tileFor(measure: string, order: number, limit?: TileDef['limit']): TileDef {
  return {
    id: tileIdOf(measure),
    kind: 'tile',
    measure,
    colour: 'dark',
    under: ['change', 'limit', 'spark'],
    press: 'measure',
    where: ['analyses'],
    order,
    big: true,
    ...(limit ? { limit } : {}),
  };
}

/** True when the user has stored at least one followed measure (else the default set shows). */
export const hasStored = (defs: readonly AnaDef[]): boolean => defs.some(isFollow);

/** The followed tiles in order: the stored ones by `order`, or the default set when none is stored. */
export function followed(defs: readonly AnaDef[]): TileDef[] {
  const own = defs.filter(isFollow).sort(byOrder);
  return own.length ? own : DEFAULT_FOLLOW.map((id, i) => tileFor(id, i + 1));
}
/** The measure ids followed, in order. */
export const followedIds = (defs: readonly AnaDef[]): string[] => followed(defs).map((t) => t.measure);
/** The tile of `measure` if it is followed. */
export const tileOf = (defs: readonly AnaDef[], measure: string): TileDef | undefined =>
  followed(defs).find((t) => t.measure === measure);

const renumber = (tiles: TileDef[]): TileDef[] => tiles.map((t, i) => ({ ...t, order: i + 1 }));

/** The new list after a press on the star of `measure`: followed = removed, not followed = last. */
export function toggleFollow(defs: readonly AnaDef[], measure: string): TileDef[] {
  const now = followed(defs);
  return renumber(
    now.some((t) => t.measure === measure) ? now.filter((t) => t.measure !== measure) : [...now, tileFor(measure, 0)],
  );
}
/** The new list after `measure` moves one place; the same list when it cannot move. */
export function moveFollow(defs: readonly AnaDef[], measure: string, dir: 'up' | 'down'): TileDef[] {
  const now = [...followed(defs)];
  const at = now.findIndex((t) => t.measure === measure);
  const to = at + (dir === 'up' ? -1 : 1);
  if (at < 0 || to < 0 || to >= now.length) return renumber(now);
  [now[at], now[to]] = [now[to], now[at]];
  return renumber(now);
}
/** The new list with the limit of a followed `measure` set (`undefined` = no limit); a measure not followed changes nothing. */
export function setLimit(defs: readonly AnaDef[], measure: string, limit: TileDef['limit'] | undefined): TileDef[] {
  return renumber(
    followed(defs).map((t) => {
      if (t.measure !== measure) return t;
      const { limit: _old, ...rest } = t;
      return limit ? { ...rest, limit } : rest;
    }),
  );
}
