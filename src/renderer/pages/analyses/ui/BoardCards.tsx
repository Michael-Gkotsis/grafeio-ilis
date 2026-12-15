// The cards of the «Πίνακας ελέγχου»: a kept analysis each, with its answer in the look of the editor.
//
// Purpose: `BoardCards` draws a grid of `BoardCard`: the name, the period line, «Άνοιξε» (the analysis in the editor) and the
//   answer through `PartResult` (a press on a mark opens «Ποιοι είναι»; the pressed cell is the card's own state). A question
//   that fails shows its Greek error inside the card.
// Does NOT: ask the questions (useBoard.ts) or change the cards (BoardDialog.tsx).
// Owner layer: renderer/pages/analyses. Why: a card takes one or two columns of the grid (`wide`); one column under 1100 px.
// Covering test: test/analyses-board.test.ts.
import { useState } from 'react';
import { Button } from '../../../shared/ui';
import { cx } from '../../../shared/lib/cx';
import { periodLine } from '../model/board';
import type { AnalysisModel } from '../model/useAnalysis';
import type { BoardModel, CardItem } from '../model/useBoard';
import type { Cell } from '../model/view';
import { PartResult } from './PartResult';

function BoardCard({ item, span, m }: { item: CardItem; span: BoardModel['span']; m: AnalysisModel }) {
  const [pick, setPick] = useState<Cell | null>(null);
  const { a, answer } = item;
  return (
    <section className={cx('an__bcard', a.wide && 'an__bcard--wide')} data-card={a.id} aria-label={a.name}>
      <header className="an__rpart-head">
        <div>
          <h3 className="an__rpart-title">{a.name}</h3>
          <p className="an__rcard-line">{periodLine(span)}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => m.open(a)}>
          Άνοιξε
        </Button>
      </header>
      {answer.state === 'wait' && <p className="an__busy">Υπολογισμός…</p>}
      {answer.state === 'error' && (
        <p className="an__error" role="alert">
          {answer.error}
        </p>
      )}
      {answer.state === 'query' && (
        <PartResult q={answer.q} t={answer.table} chart={a.chart} pick={pick} onPick={setPick} />
      )}
    </section>
  );
}

/** The grid of cards, in the order of the board. */
export function BoardCards({ cards, span, m }: { cards: CardItem[]; span: BoardModel['span']; m: AnalysisModel }) {
  return (
    <div className="an__bgrid">
      {cards.map((c) => (
        <BoardCard key={c.a.id} item={c} span={span} m={m} />
      ))}
    </div>
  );
}
