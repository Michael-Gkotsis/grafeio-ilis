// Which tiles «Κάνε κάτι τώρα» shows.
//
// Purpose: `tileKeys` (the first four open tiles, in a fixed order), `chosenTileKeys` (the tiles of a stored layout),
//   `paperWords` (the words of «Τα χαρτιά της μέρας»).
// Does NOT: draw them or hold the actions (ui/TodayTiles.tsx); the open rule of each tile is shared/lib/todayWidgets.ts.
// Owner layer: renderer/pages/today. Why: a tile of a closed function leaves and the next one takes its place
//   (@decision Michael 23/12). With everything open the four tiles are as before.
// Covering test: test/closed-today.test.ts.
import type { AppState } from '../../../../shared/domain';
import { HK } from '../../../../shared/unit';
import { fnShown } from '../../../shared/lib/functions';
import { DO_TILES, type TileKey } from '../../../shared/lib/todayWidgets';

export { declareWords, type TileKey } from '../../../shared/lib/todayWidgets';

/** Tiles that declare something or make papers: not in a child office shown read only. */
const ACTING: readonly TileKey[] = ['declare', 'forms', 'guard', 'arms', 'cduty'];

/** Every tile that is open now, in the fixed order, with no limit. */
const openTiles = (st: AppState['settings'], papers: number, readOnly: boolean): TileKey[] =>
  DO_TILES.filter((t) => t.shown(st) && !(readOnly && ACTING.includes(t.key)) && (t.key !== 'forms' || papers > 0)).map(
    (t) => t.key,
  );

/**
 * The tiles of the section, at most four.
 * @param papers - the open papers of the day (`dayItems`), for «Τα χαρτιά της μέρας»
 * @param readOnly - a child office: nothing that declares or makes papers
 */
export function tileKeys(st: AppState['settings'], papers: number, readOnly: boolean): TileKey[] {
  return openTiles(st, papers, readOnly).slice(0, 4);
}

/** The tiles of a stored layout: the chosen ones in their order that are open, with no limit; none chosen = `tileKeys`. */
export function chosenTileKeys(
  st: AppState['settings'],
  papers: number,
  readOnly: boolean,
  chosen?: readonly string[],
): TileKey[] {
  if (!chosen) return tileKeys(st, papers, readOnly);
  const open = openTiles(st, papers, readOnly);
  return chosen.flatMap((k) => open.filter((o) => o === k));
}

/** «Αυριανή ΦΡΟΥΡΑ, σημερινή ΗΚΑΙ και Εξοδούχοι»: the papers that are open. */
export function paperWords(st: AppState['settings']): string {
  const parts = [
    ...(fnShown(st, 'guard') ? ['Αυριανή ΦΡΟΥΡΑ'] : []),
    ...(fnShown(st, 'hkai') ? ['σημερινή ' + HK()] : []),
    ...(fnShown(st, 'outs') ? ['Εξοδούχοι'] : []),
  ];
  const head = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' και ' + parts[parts.length - 1] : parts[0];
  return (head ? head + ': ' : '') + 'ένας έλεγχος για όλα, μετά «Αποθήκευση όλων σε Excel» ή «Τύπωσε όλα»';
}
