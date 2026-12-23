// The duty totals of a period, the same for soldiers and cadre.
//
// Purpose: `DutyTotals`: the choices, the search of the page, the table and the lines under it.
// Does NOT: collect the duties (core/cadre/dutyTallyPeople.ts, given as `people` and `cols` by the page).
// Owner layer: renderer/widgets/duty-totals. Why: two pages show it.
// Covering test: test/duty-totals-screens.test.ts.
import type { ReactNode } from 'react';
import type { TallyCol, TallyPerson } from '../../../../core/cadre/dutyTally';
import { useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { useDutyTotals, type DutyTotalsModel } from '../model/useDutyTotals';
import { notesOf, WHO_WORD, type TotalsWho } from '../model/totalsView';
import { TotalsBar } from './TotalsBar';
import { TotalsTable } from './TotalsTable';

export interface DutyTotalsProps {
  who: TotalsWho;
  people: TallyPerson[];
  cols: TallyCol[];
  /** the search and the filters of the page */
  find: ReactNode;
  /** the rows the search keeps (stable while nothing changes) */
  keep: (key: string) => boolean;
}

function Body({ who, m }: { who: TotalsWho; m: DutyTotalsModel }) {
  const { today } = useStore();
  if (m.tooLong)
    return (
      <div className="dtot__say">
        <p>Ανά μέρα φαίνονται ως 3 μήνες. Το Excel έχει όλες τις μέρες.</p>
        <Button variant="outline" onClick={m.showLastMonths}>
          Δείξε τους τελευταίους 3 μήνες
        </Button>
      </div>
    );
  if (m.empty) return <p className="dtot__say">Δεν υπάρχουν υπηρεσίες σε αυτό το διάστημα.</p>;
  const notes = notesOf(m.rows, m.by, m.to, today);
  return (
    <>
      <TotalsTable m={m} who={who} />
      {notes.length > 0 && <p className="note dtot__note">{notes.join(' ')}</p>}
    </>
  );
}

export function DutyTotals({ who, people, cols, find, keep }: DutyTotalsProps) {
  const m = useDutyTotals(people, cols, keep);
  return (
    <div className="dtot">
      <TotalsBar who={who} m={m} />
      {find}
      {people.length ? <Body who={who} m={m} /> : <p className="dtot__say">Δεν υπάρχουν {WHO_WORD[who]}.</p>}
    </div>
  );
}
