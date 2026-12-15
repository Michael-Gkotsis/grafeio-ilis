// «Πρόσθεσε» of the window «Άλλαξε τις κάρτες»: the kept analyses that are not on the board, then the ready questions.
//
// Purpose: `BoardAdd` lists the user's kept analyses off the board and the ready questions by group (`QGROUPS`), with a search
//   (`normGreek`); a press adds the card at the end of the draft. A full board (`BOARD_MAX`) disables every row.
// Does NOT: save anything (BoardDialog.tsx).
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-board.test.ts.
import { useState } from 'react';
import { BOARD_MAX } from '../../../../core/analytics/saved';
import { QGROUPS, READY } from '../../../../core/analytics/questions';
import type { SavedAnalysis } from '../../../../core/analytics/types';
import { normGreek } from '../../../../core/lib/text';
import { Button } from '../../../shared/ui';
import { addKept, addReady, isIn, keyOfReady, type DraftCard } from '../model/boardDraft';

const FULL_WHY = BOARD_MAX + ' κάρτες το πολύ';

/** The lists to add from. */
export function BoardAdd({
  kept,
  list,
  set,
}: {
  kept: SavedAnalysis[];
  list: DraftCard[];
  set: (f: (l: DraftCard[]) => DraftCard[]) => void;
}) {
  const [find, setFind] = useState('');
  const want = normGreek(find);
  const hit = (t: string) => !want || normGreek(t).includes(want);
  const full = list.length >= BOARD_MAX;
  const mine = kept.filter((a) => !isIn(list, a.id) && hit(a.name));
  return (
    <section aria-label="Πρόσθεσε">
      <h3 className="an__rpart-title">Πρόσθεσε</h3>
      <input
        className="ui-input"
        aria-label="Αναζήτηση"
        placeholder="Αναζήτηση"
        value={find}
        onChange={(e) => setFind(e.target.value)}
      />
      <div className="an__badd">
        {mine.length > 0 && <h4 className="an__badd-group">Οι αναλύσεις μου</h4>}
        {mine.map((a) => (
          <Button
            key={a.id}
            variant="ghost"
            size="sm"
            disabled={full}
            why={FULL_WHY}
            onClick={() => set((l) => addKept(l, a))}
          >
            {a.name}
          </Button>
        ))}
        {QGROUPS.map((g) => {
          const qs = READY.filter((q) => q.group === g.id && !isIn(list, keyOfReady(q)) && hit(q.title));
          return qs.length === 0 ? null : (
            <div key={g.id}>
              <h4 className="an__badd-group">{g.label}</h4>
              {qs.map((q) => (
                <Button
                  key={q.id}
                  variant="ghost"
                  size="sm"
                  disabled={full}
                  why={FULL_WHY}
                  data-ready-add={q.id}
                  onClick={() => set((l) => addReady(l, q))}
                >
                  {q.title}
                </Button>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}
