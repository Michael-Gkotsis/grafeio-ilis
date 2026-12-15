// One part of a ready analysis: its title, «Άνοιξε στην επεξεργασία», and its answer in the look of the editor.
//
// Purpose: `ReadyPart` draws a part by its answer: a wait line, an error sentence, the table of offices (`PlainView`), or the
//   chart / table / number of a question with «Ποιοι είναι» on a press (`PartResult`; the pressed cell is the part's own state).
// Does NOT: ask the question (useReady.ts) or save anything.
// Owner layer: renderer/pages/analyses. Why: `data-part` marks the element so the Excel can find the svg of the chart to draw it.
// Covering test: test/analyses-ready.test.ts.
import { useState } from 'react';
import { isSpecial } from '../../../../core/analytics/ready';
import type { ChartKind } from '../../../../core/analytics/types';
import { Button } from '../../../shared/ui';
import type { ReadyItem } from '../model/useReady';
import type { Cell } from '../model/view';
import { PartResult } from './PartResult';
import { PlainView } from './PlainView';

/** The chart a part asks for ('auto' for a special part, which has no chart). */
const chartOf = (item: ReadyItem): ChartKind => (isSpecial(item.part) ? 'auto' : item.part.chart);

/** One part. `onEdit` opens its question in the sentence. */
export function ReadyPart({
  item,
  onEdit,
}: {
  item: ReadyItem;
  onEdit: (a: Extract<ReadyItem['answer'], { state: 'query' }>) => void;
}) {
  const [pick, setPick] = useState<Cell | null>(null);
  const { part, answer } = item;
  return (
    <section className="an__rpart" data-part={part.id} aria-label={part.title}>
      <header className="an__rpart-head">
        <h3 className="an__rpart-title">{part.title}</h3>
        {answer.state === 'query' && (
          <Button variant="ghost" size="sm" onClick={() => onEdit(answer)}>
            Άνοιξε στην επεξεργασία
          </Button>
        )}
      </header>
      {answer.state === 'wait' && <p className="an__busy">Υπολογισμός…</p>}
      {answer.state === 'error' && (
        <p className="an__error" role="alert">
          {answer.error}
        </p>
      )}
      {answer.state === 'plain' && <PlainView table={answer.table} />}
      {answer.state === 'query' && (
        <PartResult q={answer.q} t={answer.table} chart={chartOf(item)} pick={pick} onPick={setPick} />
      )}
    </section>
  );
}
