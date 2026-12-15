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

/** The title, the button and the kept analyses (also the end of the left column of «Τα μεγέθη μου»). */
export function KeptBlock({ m, k }: { m: AnalysisModel; k: KeptModel }) {
  return (
    <>
      <h2 className="an__kept-title">Οι αναλύσεις μου</h2>
      <Button variant="outline" size="sm" onClick={m.fresh}>
        + Νέα ανάλυση
      </Button>
      {k.kept.length === 0 ? (
        <p className="an__note">Δεν έχεις κρατήσει καμία ακόμα.</p>
      ) : (
        <ul className="an__kept-list">
          {k.kept.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                className={cx('an__kept-item', a.id === m.openId && 'is-on')}
                aria-current={a.id === m.openId || undefined}
                onClick={() => m.open(a)}
              >
                {a.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** The list of kept analyses. */
export function KeptList({ m, k }: { m: AnalysisModel; k: KeptModel }) {
  return (
    <nav className="an__kept" aria-label="Οι αναλύσεις μου">
      <KeptBlock m={m} k={k} />
    </nav>
  );
}
