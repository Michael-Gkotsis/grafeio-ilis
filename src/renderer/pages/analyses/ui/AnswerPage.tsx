// The answer page: the question as the title, the chart, the people of the pressed bar, and the bar of the actions (mockup b3).
//
// Purpose: `AnswerPage` draws «‹ Οι ερωτήσεις μου», the title and «Άλλαξε την ερώτηση» (back to the steps), the menu of a
//   kept analysis (rename, copy, delete), «Φαίνεται ως» and «Σειρά», the chart card and at the right «Ποιοι είναι» for the
//   pressed mark, and the dock.
// Does NOT: run the question (useAnalysis.ts) or save (useKept.ts, useAnswerSave.ts).
// Owner layer: renderer/pages/analyses. Why: in another office or «Όλη η Μονάδα» the commands leave (`<Writable>`), the
//   question and the Excel stay.
// Covering test: test/analyses-screen.test.ts.
import { useRef, useState } from 'react';
import { Button, Card, MoreMenu, PageHeader } from '../../../shared/ui';
import { Writable, useStore } from '../../../shared/model';
import { AnaToFormDialog } from '../../../features/ana-to-form';
import { anaOfAnswer } from '../../../../core/analytics/anaTable';
import { plainOf } from '../model/sheetOf';
import { answerSay, honestNote } from '../model/say';
import type { AnalysisModel } from '../model/useAnalysis';
import { useAnswerSave } from '../model/useAnswerSave';
import { useDist } from '../model/useDist';
import { useMatrixLook } from '../model/useMatrixLook';
import type { KeptModel } from '../model/useKept';
import { cx } from '../../../shared/lib/cx';
import { sentenceText, shownKind, titleOf, type BarOrder } from '../model/view';
import { AnswerDock } from './AnswerDock';
import { AnswerKinds, OrderPick } from './AnswerBar';
import { distTitle, PartResult } from './PartResult';
import { WhoList } from './WhoList';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The menu of a kept analysis. */
function KeptMenu({ k }: { k: KeptModel }) {
  return (
    <Writable>
      <MoreMenu
        sections={[
          {
            key: 'kept',
            rows: [
              ...(k.locked ? [] : [{ key: 'rename', label: 'Μετονομασία', onClick: () => k.setAsk('rename') }]),
              {
                key: 'copy',
                label: k.locked ? 'Αντιγραφή στα δικά μου' : 'Αντιγραφή',
                onClick: () => k.setAsk('copy'),
              },
              ...(k.locked
                ? []
                : [{ key: 'delete', label: 'Διαγραφή…', danger: true, onClick: () => k.setAsk('delete') }]),
            ],
          },
        ]}
      />
    </Writable>
  );
}

/** The page. */
export function AnswerPage({ m, k }: { m: AnalysisModel; k: KeptModel }) {
  const [order, setOrder] = useState<BarOrder>('desc');
  const [toForm, setToForm] = useState(false);
  const { today } = useStore();
  const root = useRef<HTMLDivElement>(null);
  const out = useAnswerSave();
  const matrix = useMatrixLook();
  const { table: t, answered: q, error } = m;
  // the answer of ANOTHER question stays on the screen only while the next one is made (the steps do that); here it would
  // sit under a new title, so it waits
  const got = t && q && same(q, m.q) ? { t, q } : null;
  const kind = got ? shownKind(got.q, m.chart, got.t) : null;
  const { dist } = useDist(m.scope, got?.q ?? null, kind === 'dist');
  const asDist = kind === 'dist' && dist ? dist : null;
  const title = k.current?.name ?? titleOf(m.q);
  return (
    <div className="an__main an__answer" ref={root}>
      <PageHeader title={title} sub={sentenceText(m.q)}>
        <Button variant="ghost" onClick={m.fresh}>
          ‹ Οι ερωτήσεις μου
        </Button>
        <Button variant="outline" onClick={m.toSteps}>
          Άλλαξε την ερώτηση
        </Button>
        {k.current && <KeptMenu k={k} />}
      </PageHeader>
      <div className="an__answer-bar">
        <span className="an__note">Φαίνεται ως</span>
        <AnswerKinds m={m} t={got?.t} matrix={matrix} />
        <OrderPick value={order} onChange={setOrder} on={kind === 'bars'} />
      </div>
      <p className="an__busy" role="status">
        {m.busy ? 'Υπολογισμός…' : ''}
      </p>
      {error && (
        <p className="an__error" role="alert">
          {error}
        </p>
      )}
      {got && kind && (
        <div className={cx('an__answer-grid', !m.pick && 'an__answer-grid--one')}>
          <Card>
            {answerSay(got.t) && <p className="an__say">{answerSay(got.t)}</p>}
            <PartResult
              q={got.q}
              t={got.t}
              chart={m.chart}
              pick={m.pick}
              onPick={m.setPick}
              order={order}
              who={false}
              edit={m.setQ}
              matrix={matrix}
              dist={dist}
            />
            <p className="an__note">
              {[honestNote(kind), 'Πάτα ένα σημάδι για να δεις τα άτομα.'].filter(Boolean).join(' ')}
            </p>
          </Card>
          {m.pick && (
            <WhoList
              q={got.q}
              t={asDist ? asDist.table : got.t}
              cell={m.pick}
              onClose={() => m.setPick(null)}
              onTable={asDist ? undefined : m.toPeople}
              title={asDist ? distTitle(asDist.table, m.pick) : undefined}
            />
          )}
        </div>
      )}
      <AnswerDock
        k={k}
        busy={out.busy}
        excel={got ? () => out.save(title, got.q, got.t, root.current, asDist?.table) : null}
        form={got && kind === 'table' ? () => setToForm(true) : null}
      />
      {toForm && got && (
        <AnaToFormDialog
          ana={anaOfAnswer(got.q, title, today)}
          heads={plainOf(got.q, got.t).heads}
          onClose={() => setToForm(false)}
        />
      )}
    </div>
  );
}
