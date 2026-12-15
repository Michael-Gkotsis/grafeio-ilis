// The left column: «Οι αναλύσεις μου» (the kept analyses) and «+ Νέα ανάλυση».
//
// Purpose: `KeptList` lists `state.analyses` (of the office shown) and opens one in the sentence; the one open is marked.
// Does NOT: change the list (the buttons of the head do, through useKept.ts).
// Owner layer: renderer/pages/analyses. Why: in another office or «Όλη η Μονάδα» the list is the copy's, only to open.
// Covering test: test/analyses-screen.test.ts.
import { Button } from '../../../shared/ui';
import { cx } from '../../../shared/lib/cx';
import type { AnalysisModel } from '../model/useAnalysis';
import type { KeptModel } from '../model/useKept';

/** The list of kept analyses. */
export function KeptList({ m, k }: { m: AnalysisModel; k: KeptModel }) {
  return (
    <nav className="an__kept" aria-label="Οι αναλύσεις μου">
      <h2 className="an__kept-title">Οι αναλύσεις μου</h2>
      <Button variant="outline" size="sm" onClick={m.fresh}>
        + Νέα ανάλυση
      </Button>
      <button
        type="button"
        className={cx('an__kept-item', 'an__kept-board', m.page === 'board' && 'is-on')}
        aria-current={m.page === 'board' || undefined}
        onClick={m.openBoard}
      >
        Πίνακας ελέγχου
      </button>
      {k.kept.length === 0 ? (
        <p className="an__note">Δεν έχεις κρατήσει καμία ακόμα.</p>
      ) : (
        <ul className="an__kept-list">
          {k.kept.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                className={cx('an__kept-item', m.page === 'edit' && a.id === m.openId && 'is-on')}
                aria-current={(m.page === 'edit' && a.id === m.openId) || undefined}
                onClick={() => m.open(a)}
              >
                {a.name}
                {a.pin !== undefined && (
                  <span className="an__kept-pin" data-tip="Στον πίνακα ελέγχου" role="img" aria-label="Στον πίνακα ελέγχου">
                    {' '}
                    ◆
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
