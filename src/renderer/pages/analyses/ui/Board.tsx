// The «Πίνακας ελέγχου»: the key numbers on top, one choice of period for all, then up to 8 kept analyses as cards.
//
// Purpose: `Board` draws the head (title, the period, «Άλλαξε τις κάρτες», «‹ Ερωτήσεις»), the four key numbers and the
//   cards; with no card it says so in one sentence. The dialog opens from the head.
// Does NOT: ask the questions (useBoard.ts) or write the cards (BoardDialog.tsx runs `setBoard`).
// Owner layer: renderer/pages/analyses. Why: «Άλλαξε τις κάρτες» is inside `<Writable>`: in another office or «Όλη η Μονάδα»
//   the board is shown (its cards are the copy's) and never changed. The period is screen state, nothing saved.
// Covering test: test/analyses-board.test.ts.
import { useState } from 'react';
import type { QSpan } from '../../../../core/analytics/questions';
import { Writable, useStore } from '../../../shared/model';
import { Button, PageHeader, Select } from '../../../shared/ui';
import { PERIODS } from '../model/board';
import type { AnalysisModel } from '../model/useAnalysis';
import { useBoard } from '../model/useBoard';
import { BoardCards } from './BoardCards';
import { BoardDialog } from './BoardDialog';
import { BoardKpis } from './BoardKpis';

/** The open board. */
export function Board({ m }: { m: AnalysisModel }) {
  const b = useBoard(m);
  const { today } = useStore();
  const [change, setChange] = useState(false);
  return (
    <div className="an__main an__board">
      <PageHeader title="Πίνακας ελέγχου" sub="Οι βασικοί αριθμοί και οι αναλύσεις που διάλεξες, για την ίδια περίοδο.">
        <Select
          className="ui-select"
          aria-label="Περίοδος"
          value={b.span}
          onChange={(e) => b.setSpan(e.target.value as QSpan)}
        >
          {PERIODS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </Select>
        <Writable>
          <Button variant="outline" onClick={() => setChange(true)}>
            Άλλαξε τις κάρτες
          </Button>
        </Writable>
        <Button variant="ghost" onClick={m.fresh}>
          ‹ Ερωτήσεις
        </Button>
      </PageHeader>
      <BoardKpis b={b} m={m} today={today} />
      {b.cards.length === 0 ? (
        <p className="an__note an__board-empty">
          Ο πίνακας δεν έχει κάρτες ακόμα. Με «Άλλαξε τις κάρτες» βάζεις ως 8 αναλύσεις.
        </p>
      ) : (
        <BoardCards cards={b.cards} span={b.span} m={m} />
      )}
      {change && <BoardDialog onClose={() => setChange(false)} />}
    </div>
  );
}
