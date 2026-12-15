// The four key numbers above the cards of the «Πίνακας ελέγχου»: Δύναμη, Διαθέσιμοι, Απόντες, Κενές θέσεις αύριο.
//
// Purpose: `BoardKpis` draws one button for each tile (label, number, the line under it); a press opens the question of the
//   tile in the editor, where a mark leads to «Ποιοι είναι» when the answer has people.
// Does NOT: ask the questions (useBoard.ts) or word the lines (model/board.ts `tileViews`).
// Owner layer: renderer/pages/analyses. Why: the approved mockup B4 puts the key numbers first; «Απόντες» opens the people of
//   today by type (the ready question `status-today`), because the ΗΚΑΙ numbers have no people behind them.
// Covering test: test/analyses-board.test.ts.
import { questionQuery, READY } from '../../../../core/analytics/questions';
import type { Query } from '../../../../core/analytics/types';
import { cx } from '../../../shared/lib/cx';
import type { TileAsk, TileId } from '../model/board';
import type { BoardModel } from '../model/useBoard';
import type { AnalysisModel } from '../model/useAnalysis';

const TONE_CLASS = { ok: 'is-ok', warn: 'is-warn', bad: 'is-bad', none: '' } as const;

/** The question a press on a tile opens: the tile's own, except «Απόντες» (the people of today by type). */
export function openOf(id: TileId, asks: TileAsk[], today: string): Query {
  const people = READY.find((q) => q.id === 'status-today');
  const own = asks.find((a) => a.id === id)?.q as Query;
  return id === 'apo' && people ? questionQuery(people, today) : own;
}

/** The row of tiles. */
export function BoardKpis({ b, m, today }: { b: BoardModel; m: AnalysisModel; today: string }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset adds border and legend styling; same as the chips of the Gallery
    <div className="an__board-kpis" role="group" aria-label="Βασικοί αριθμοί">
      {b.tiles.map((t) => (
        <button
          key={t.id}
          type="button"
          className={cx('an__bk', TONE_CLASS[t.tone])}
          data-tile={t.id}
          onClick={() =>
            m.startQuery(openOf(t.id, b.asks, today), t.id === 'empty' ? 'bars' : t.id === 'apo' ? 'bars' : 'line')
          }
        >
          <span className="an__bk-label">{t.label}</span>
          <span className="an__bk-num">{t.value}</span>
          <span className="an__bk-sub">{t.sub}</span>
        </button>
      ))}
    </div>
  );
}
