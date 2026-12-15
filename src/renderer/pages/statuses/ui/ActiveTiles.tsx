// The row of tiles «Ενεργές τώρα»: «Όλα» and one tile for each kind in force, each with its line of 30 days.
// Purpose: `ActiveTiles` draws the tiles of `tilesOf`; a press sets the kind that filters the list.
// Does NOT: count (model/whoView.ts does) or filter (the widget below the row does).
// Owner layer: renderer/pages/statuses. Why: @decision Michael 15/12 (PA.2, B1, B2, B5): the count of each kind is a
//   filter. The line starts at 0 (`sparkZero`), so a small change never looks big. `StatTile` is imported from its own
//   file: the whole chart kit stays out of the first file of the app.
// Covering test: test/pa2-who-screen.test.ts.
import { cx } from '../../../shared/lib/cx';
import { StatTile } from '../../../shared/ui/charts/StatTile';
import type { Tile } from '../model/whoView';

/** Props of `ActiveTiles`. */
export interface ActiveTilesProps {
  tiles: Tile[];
  /** The kind that filters the list; '' = «Όλα». */
  kind: string;
  /** Called with the kind of the pressed tile ('' for «Όλα»). */
  onPick: (kind: string) => void;
  /** True on the first paint, before the tiles are made: the row keeps its height and draws nothing. */
  wait?: boolean;
}

/** The tiles as buttons: the pressed one has `aria-pressed` and a frame. */
export function ActiveTiles({ tiles, kind, onPick, wait }: ActiveTilesProps) {
  return (
    <section className="stwho__tiles" aria-label="Ενεργές τώρα" aria-busy={wait || undefined}>
      <h3 className="stwho__cap">Ενεργές τώρα</h3>
      <div className={cx('stwho__row', wait && 'stwho__row--wait')}>
        {tiles.map((t) => {
          const on = t.kind === kind;
          return (
            <button
              key={t.kind || 'all'}
              type="button"
              className={cx('stwho__tile', on && 'is-on')}
              aria-pressed={on}
              onClick={() => onPick(t.kind)}
            >
              <StatTile label={t.label} value={String(t.n)} change={t.line} spark={t.series} sparkZero />
            </button>
          );
        })}
      </div>
    </section>
  );
}
