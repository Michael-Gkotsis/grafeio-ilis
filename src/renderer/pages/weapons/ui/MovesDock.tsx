// The bar at the bottom of «Κινήσεις»: the paper buttons, or, with ticked moves, the dark bar of the group actions.
// Purpose: `MovesDock`: «N κινήσεις», «Είσοδος (N)…», «Διόρθωση λόγου/ώρας (N)…», «Καθάρισε».
// Does NOT: hold state (`s` comes from model/useMoves.ts) or write a move (the dialogs do).
// Owner layer: renderer/pages/weapons. Why: new look, step 2: the same bar as «Όπλα ανά άτομο».
// Covering test: test/weapons-moves-screen.test.ts.
import type { ReactNode } from 'react';
import { cx } from '../../../shared/lib/cx';
import type { MovesApi } from '../model/useMoves';

/** The bottom bar. `paper` = header, signatures, Excel and print. */
export function MovesDock({ s, paper }: { s: MovesApi; paper: ReactNode }) {
  const { selRows, selIn, selFix, setInFor, setBulkFix, setSel } = s;
  const ticked = selRows.length > 0;
  return (
    <div
      className={cx('wdock', ticked && 'wdock--ticked')}
      role="toolbar"
      aria-label={ticked ? 'Κινήσεις που τσέκαρες' : 'Χαρτί'}
    >
      {ticked ? (
        <>
          <b className="wdock__word">{selRows.length + (selRows.length === 1 ? ' κίνηση' : ' κινήσεις')}</b>
          <span className="wdock__reasons">
            {selIn.length > 0 && (
              <button type="button" className="wdock__reason" onClick={() => setInFor(selIn)}>
                Είσοδος ({selIn.length})…
              </button>
            )}
            <button
              type="button"
              className="wdock__reason"
              onClick={() => setBulkFix(selFix)}
              data-tip="Άλλαξε μαζί τον λόγο ή την ώρα εξόδου: μία εγγραφή στο Ιστορικό, μία αναίρεση"
            >
              Διόρθωση λόγου/ώρας ({selFix.length})…
            </button>
          </span>
          <span className="wdock__end">
            <button type="button" className="wdock__link" onClick={() => setSel(new Set())}>
              Καθάρισε
            </button>
          </span>
        </>
      ) : (
        paper
      )}
    </div>
  );
}
