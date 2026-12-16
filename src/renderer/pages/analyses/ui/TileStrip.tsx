// The row of small tiles above the cards of «Τι παρακολουθώ» (mockup S1): number, title in capitals, the lines under it.
//
// Purpose: `TileStrip` draws one `TileBox` for each tile of the row and «+ Πλακίδιο». The tile is ONE button (it opens the
//   page of its measure or the people panel); the pencil «Άλλαξε» next to it (inside `<Writable>`) opens the editor. Until
//   the answer arrives the tile shows «…» in a box of the same size, so nothing moves.
// Does NOT: ask the worker (MeasureHome.tsx queues the questions) or draw the editor and the people panel (TileEditor.tsx,
//   PressPanel.tsx).
// Owner layer: renderer/pages/analyses. Why: the tints are the ones of «Η Ίλη τώρα» on Σήμερα, so the same colour means the
//   same thing on both screens; the colour is never the only sign: the change line has an arrow and the limit is in words.
// Covering test: test/analyses-tiles-screen.test.ts.
import { cx } from '../../../shared/lib/cx';
import { Writable } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { SPARK } from '../model/tileView';
import type { TileItem, TilesModel } from '../model/useTiles';

/** The tiny line of 30 days under the lines. */
function Spark({ s }: { s: NonNullable<TileItem['shown']['spark']> }) {
  return (
    <svg className="an__tspark" viewBox={`0 0 ${SPARK.w} ${SPARK.h}`} aria-hidden="true">
      {s.limitY != null && <line className="an__tspark-limit" x1={0} x2={SPARK.w} y1={s.limitY} y2={s.limitY} />}
      <polyline className="an__tspark-line" points={s.points} fill="none" />
      <circle className="an__tspark-dot" cx={s.end.x} cy={s.end.y} r={2.5} />
    </svg>
  );
}

/** One tile with its pencil. */
function TileBox({ t, it }: { t: TilesModel; it: TileItem }) {
  const { shown } = it;
  const on = t.pressed?.tile.id === it.tile.id || t.editingId === it.tile.id;
  return (
    <li className={cx('an__tilewrap', 'an__tilewrap--' + shown.colour)}>
      <button
        type="button"
        className={cx('an__tile', 'an__tile--' + shown.colour, on && 'is-on')}
        data-tile={it.tile.id}
        aria-pressed={it.tile.press === 'people' ? t.pressed?.tile.id === it.tile.id : undefined}
        onClick={() => t.press(it.tile.id)}
      >
        <span className={cx('an__tile-n', shown.ready && shown.value == null && 'is-empty')}>
          {!shown.ready ? '…' : (shown.value ?? 'Χωρίς στοιχεία')}
        </span>
        <span className="an__tile-l">{shown.title}</span>
        {shown.under.length > 0 && (
          <span className={cx('an__tile-u', 'is-' + shown.tone)}>{shown.under.join(' · ')}</span>
        )}
        {shown.spark && <Spark s={shown.spark} />}
      </button>
      <Writable>
        <button
          type="button"
          className="an__tile-edit"
          aria-label={'Άλλαξε το πλακίδιο ' + shown.title}
          title="Άλλαξε το πλακίδιο"
          onClick={() => t.openEdit(it.tile.id)}
        >
          ✎
        </button>
      </Writable>
    </li>
  );
}

/** The strip. */
export function TileStrip({ t }: { t: TilesModel }) {
  return (
    <section className="an__tiles" aria-label="Πλακίδια">
      <ul className="an__tilerow">
        {t.items.map((it) => (
          <TileBox key={it.tile.id} t={t} it={it} />
        ))}
      </ul>
      <Writable>
        <div className="an__tilebar">
          <Button variant="outline" size="sm" onClick={t.openNew}>
            + Πλακίδιο
          </Button>
        </div>
      </Writable>
    </section>
  );
}
