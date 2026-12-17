// The menu of a picked span in Στρατιώτες › «Ημερολόγιο μήνα» (main #434, Michael 1/12, 7a).
// Purpose: `CalMenu`: «Διόρθωση» of a leave or medical record under the span, «Υπηρεσία…» and (one day with a duty)
//   «Άλλη θέση…», «Βάλε άλλον…», «Ανταλλαγή με άλλον…», «Βγάλ' τον» (main #438), then Άδεια…, Ιατρικό…, Έξοδος, ΔΝ,
//   Εξαίρεση από υπηρεσίες…, Άλλη κατάσταση…, «Κίνηση δύναμης…» (unit mode, main #463), «Σβήσε έξοδο / εξαίρεση»
//   and «Σβήσε καταστάσεις και άδειες» (Michael 17/12).
// Does NOT: write anything (it calls `go`; model/useMonthCal.tsx writes).
// Owner layer: renderer/pages/people. Why: the same menu look as the «Πρόγραμμα αδειών» of the cadre (mg-menu).
// Covering test: test/month-cal-7a.test.ts.
import { rangeTxt } from '../../../../core/cadre/plan';
import { dm } from '../../../../core/lib/dates';
import { autoOn } from '../../../../core/outs/autoOut';
import type { Status } from '../../../../core/model/status';
import { statusLbl } from '../../../../core/people/kinds';
import { rkShort } from '../../../entities/person';
import { useStore } from '../../../shared/model';
import type { CalPick } from '../model/useMonthCal';

/** What the menu needs to know about the exits of the span. */
export interface OutInfo {
  stay: boolean;
  stayOn: boolean;
  allOut: boolean;
}

/** Props of {@link CalMenu}. `empty`: no Έξοδος and no exception in the span, so «Σβήσε» is grey. */
export interface CalMenuProps {
  pick: CalPick;
  empty: boolean;
  /** The leave / medical records under the span (each gets a «Διόρθωση» line). */
  edits: Status[];
  /** «Υπηρεσία…» (main #438): `why` = why it is grey; `k` = the seat of the cell when the span is one day with a duty. */
  duty: { why: string | null; k?: string };
  /** The kinds of status under the span that «Σβήσε καταστάσεις» would cut (empty: that row is grey). */
  clearSt: string[];
  /** «Κίνηση δύναμης…» shows (unit mode, main #463). */
  mv: boolean;
  /** «Αυτόματοι εξοδούχοι»: `stay` = the span has automatic or «Μένει» days; `stayOn` = all of them have «Μένει»; `allOut` = every cell is an exit. */
  oi: OutInfo;
  go: (op: string, st?: Status) => void;
}

/** The menu. */
export function CalMenu({ pick, empty, edits, duty, clearSt, mv, oi, go }: CalMenuProps) {
  const { state } = useStore();
  const item = (op: string, label: string, sw: string, why?: string | null, tip?: string) => (
    <button
      type="button"
      role="menuitem"
      className="mg-menu__it"
      key={op}
      disabled={!!why}
      data-tip={why || tip}
      onClick={() => go(op)}
    >
      <i className={'mg-sw ' + sw} />
      <span>{label}</span>
    </button>
  );
  return (
    <>
      <div className="mg-menu__head">
        <b>{rkShort(pick.p)}</b>
        <span>{rangeTxt(pick)}</span>
      </div>
      <div className="mg-menu__list">
        {edits.map((st) => (
          <button type="button" role="menuitem" className="mg-menu__it" key={st.id} onClick={() => go('edit', st)}>
            <i className="mg-sw mg-abs" />
            <span>
              Άλλαξε: {statusLbl(st, state.settings.lists)} {dm(st.from)}
              {st.to !== st.from && !st.open ? '–' + dm(st.to) : ''}
            </span>
          </button>
        ))}
        {edits.length > 0 && <div className="mg-menu__sep" />}
        {item('duty', 'Υπηρεσία…', 'mg-duty', duty.why)}
        {duty.k && (
          <>
            {item('move', 'Άλλη θέση…', 'mg-duty')}
            {item('repl', 'Βάλε άλλον στη θέση του…', 'mg-duty')}
            {item('swap', 'Ανταλλαγή με άλλον…', 'mg-duty')}
            {item('rem', "Βγάλ' τον από την υπηρεσία", 'mg-duty')}
          </>
        )}
        <div className="mg-menu__sep" />
        {item('leave', 'Άδεια…', 'mg-abs')}
        {item('med', 'Ιατρικό…', 'mg-abs')}
        {item('OUT', oi.allOut ? 'Έξοδος ✓' : 'Έξοδος', 'mg-out', null)}
        {item('DN', 'Διανυκτέρευση', 'mg-out')}
        {oi.stay &&
          item(
            'STAY',
            oi.stayOn ? 'Μένει μέσα ✓' : 'Μένει μέσα',
            'mg-stay',
            null,
            'Τον κρατά μέσα εκείνη τη μέρα, αν και μπορεί να βγει. Το ίδιο με το κουμπί «Μένει» στους Εξοδούχους',
          )}
        {item('skip', 'Εξαίρεση από υπηρεσίες…', 'mg-skip')}
        {item('other', 'Άλλη κατάσταση…', 'mg-other')}
        {mv &&
          item('mv', 'Κίνηση δύναμης…', 'mg-mv', null, 'Λόγος κίνησης (π.χ. δικός σου) για τις μέρες που διάλεξες')}
        <div className="mg-menu__sep" />
        <button
          type="button"
          role="menuitem"
          className="mg-menu__it"
          disabled={empty}
          data-tip={empty ? 'Δεν υπάρχει έξοδος, «Μένει» ή εξαίρεση σε αυτές τις μέρες' : undefined}
          onClick={() => go('clear')}
        >
          <i className="mg-sw mg-clr">⌫</i>
          <span>{autoOn(state) ? 'Σβήσε έξοδο / μένει / εξαίρεση' : 'Σβήσε έξοδο / εξαίρεση'}</span>
        </button>
        <button
          type="button"
          role="menuitem"
          className="mg-menu__it"
          disabled={!clearSt.length}
          data-tip={
            clearSt.length
              ? 'Σβήνει: ' + clearSt.join(', ') + ' (οι μέρες πριν και μετά μένουν)'
              : 'Δεν υπάρχει κατάσταση ή άδεια σε αυτές τις μέρες'
          }
          onClick={() => go('clearSt')}
        >
          <i className="mg-sw mg-clr">⌫</i>
          <span>Σβήσε καταστάσεις και άδειες</span>
        </button>
      </div>
    </>
  );
}
