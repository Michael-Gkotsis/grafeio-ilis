// The page «Πίνακας ατόμων»: three boxes (who goes in, the columns, the groups and the order) and the table (mockup s2).
//
// Purpose: `PeoplePage` holds nothing but the screen words: the definition lives in `useAnalysis` (`m.people`), the answers in
//   `usePeopleTable`. «Αποθήκευση σε Excel» sends the sheet of the whole table to the same IPC the answer page uses.
// «Βάλ' το σε έντυπο…» (L25.8a) puts the table into a form of «Έντυπα» through features/ana-to-form.
// Does NOT: save the table as a kept analysis.
// Owner layer: renderer/pages/analyses. Why: «Ποιοι…» must end in names, and the user must be able to shape the list the way
//   the tables of Έντυπα are shaped, with every number made by the engine.
// Covering test: test/analyses-people-screen.test.ts.
import { useState } from 'react';
import { Button, Card, PageHeader } from '../../../shared/ui';
import { cx } from '../../../shared/lib/cx';
import { useStore, Writable } from '../../../shared/model';
import { AnaToFormDialog } from '../../../features/ana-to-form';
import { anaOfPeople } from '../../../../core/analytics/anaTable';
import { viewSheet } from '../model/peopleTable';
import type { AnalysisModel } from '../model/useAnalysis';
import { useAnswerSave } from '../model/useAnswerSave';
import { usePeopleTable } from '../model/usePeopleTable';
import { withPeopleRange } from '../model/peopleEdit';
import { QUICK, quickOf, quickRange, rangeText } from '../model/words';
import { spanWords } from '../model/sheetOf';
import { PeopleCols } from './PeopleCols';
import { PeopleGrid } from './PeopleGrid';
import { PeopleLook } from './PeopleLook';
import { PeopleWho } from './PeopleWho';

const TITLE = 'Πίνακας ατόμων';

/** The page. */
export function PeoplePage({ m }: { m: AnalysisModel }) {
  const { state, today } = useStore();
  const d = m.people;
  const { view, error, busy } = usePeopleTable(m.scope, d, state);
  const out = useAnswerSave();
  const [toForm, setToForm] = useState(false);
  const set = (f: (x: typeof d) => typeof d) => m.setPeople(f);
  const box = { m, d, set };
  const quick = quickOf(d.range, today);
  const none = view.ready && view.people === 0;
  return (
    <div className="an__main an__people">
      <PageHeader title={TITLE} sub="Ποιοι μπαίνουν, ποιες στήλες, σε ομάδες, με σύνολα.">
        <Button variant="ghost" onClick={m.fresh}>
          ‹ Οι ερωτήσεις μου
        </Button>
        <Button
          variant="outline"
          disabled={!view.ready || out.busy}
          why="Περίμενε να τελειώσει ο υπολογισμός"
          onClick={() => void out.saveSheet(TITLE, viewSheet(TITLE, d, view, spanWords(d)))}
        >
          Αποθήκευση σε Excel
        </Button>
        <Writable>
          <Button
            variant="outline"
            disabled={!view.ready}
            why="Περίμενε να τελειώσει ο υπολογισμός"
            onClick={() => setToForm(true)}
          >
            Βάλ' το σε έντυπο…
          </Button>
        </Writable>
      </PageHeader>
      {/* biome-ignore lint/a11y/useSemanticElements: same as the other segmented rows of the screen */}
      <div className="an__seg" role="group" aria-label="Οι μέρες">
        {QUICK.map((r) => (
          <button
            key={r.id}
            type="button"
            className={cx('an__seg-btn', quick === r.id && 'is-on')}
            aria-pressed={quick === r.id}
            onClick={() => set((x) => withPeopleRange(x, quickRange(r.id, today)))}
          >
            {r.label}
          </button>
        ))}
        <span className="an__note">{rangeText(d.range)}</span>
      </div>
      <div className="an__pp-boxes">
        <PeopleWho {...box} />
        <PeopleCols {...box} />
        <PeopleLook {...box} />
      </div>
      <p className="an__busy" role="status">
        {busy ? 'Υπολογισμός…' : ''}
      </p>
      {error && (
        <p className="an__error" role="alert">
          {error}
        </p>
      )}
      <Card>
        {none ? (
          <p className="an__note">Κανείς δεν ταιριάζει με αυτούς τους όρους.</p>
        ) : (
          <PeopleGrid v={view} grouped={!!d.groupBy} />
        )}
      </Card>
      {toForm && (
        <AnaToFormDialog ana={anaOfPeople(d, TITLE, today)} heads={view.heads} onClose={() => setToForm(false)} />
      )}
    </div>
  );
}
