// The question of the cadre import for a rank the app does not know (P-013).
// Purpose: `RankAsk` shows each unknown rank («ΜΥ») with who has it and a list of the ΗΚΑΙ rows to put it in.
// Does NOT: choose a row by itself (the button of the dialog stays closed until every rank has a row) or save anything.
// Owner layer: renderer/pages/settings. Why: a civilian or an unusual rank used to go to «Λοχίες» with no question, and the
//   ΗΚΑΙ then counted one more sergeant.
// Covering test: test/pr228-rank-ask.test.ts.
import { Alert, Select, type ValueEvent } from '../../../../shared/ui';

/** Props of `RankAsk`. */
export interface RankAskProps {
  ranks: { rank: string; who: string[] }[];
  rows: string[];
  chosen: Record<string, string>;
  onChoose: (rank: string, row: string) => void;
}

/** One line per unknown rank: «ΜΥ (Α. Βάκης): γραμμή ΗΚΑΙ ▾». */
export function RankAsk({ ranks, rows, chosen, onChoose }: RankAskProps) {
  return (
    <Alert tone="warn">
      <div className="stack">
        <span>
          <b>Βαθμός που η εφαρμογή δεν ξέρει.</b> Διάλεξε σε ποια γραμμή της ΗΚΑΙ μετρά, αλλιώς θα μετρούσε ως Λοχίας.
        </span>
        {ranks.map((x) => (
          <div key={x.rank} className="field">
            <label className="field__label" htmlFor={'ra-' + x.rank}>
              {x.rank} ({x.who.slice(0, 3).join(', ')}
              {x.who.length > 3 ? ' και ' + (x.who.length - 3) + ' ακόμα' : ''})
            </label>
            <Select
              id={'ra-' + x.rank}
              className="ui-input"
              aria-label={'Γραμμή ΗΚΑΙ για τον βαθμό ' + x.rank}
              value={chosen[x.rank] || ''}
              onChange={(e: ValueEvent) => onChoose(x.rank, e.target.value)}
            >
              <option value="">— διάλεξε γραμμή</option>
              {rows.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          </div>
        ))}
      </div>
    </Alert>
  );
}
