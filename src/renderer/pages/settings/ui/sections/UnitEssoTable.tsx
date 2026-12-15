// «Ρυθμίσεις › ΕΣΣΟ και κινήσεις» in unit mode: the ΕΣΣΟ of the people, with how many are in and out of strength and
//   when each is discharged.
// Purpose: `UnitEssoTable`, with «Ποιοι» (the roster with that ΕΣΣΟ only) and «Απόλυση ΕΣΣΟ…».
// Does NOT: discharge anyone itself (features/unit-moves DischargeDialog does).
// Owner layer: renderer/pages/settings. Why: unit mode (Michael, 13/11) replaces the «current ΕΣΣΟ» card with this.
// Covering test: test/unit-mode.test.ts.
import { useMemo, useState } from 'react';
import { MONTHS } from '../../../../../shared/dates';
import { ESSO_SERIES, parseEsso, type EssoSeries } from '../../../../../shared/esso';
import {
  ESSO_MONTH,
  daysToDischarge,
  dischargeLabel,
  essoDischarge,
  essoMonthsOf,
  essoRows,
  type EssoMonths,
  type EssoRow,
} from '../../../../../shared/mode';
import { DischargeDialog } from '../../../../features/unit-moves';
import { useNav, useStore } from '../../../../shared/model';
import { Badge, Button, Card, Select, type ValueEvent } from '../../../../shared/ui';

/** One row: the ΕΣΣΟ, the counts, the discharge month (with «σε N μέρες» or «πέρασε») and the two buttons. */
function essoRow(
  r: EssoRow,
  today: string,
  em: EssoMonths,
  go: (txt: string) => void,
  discharge: (txt: string) => void,
) {
  const d = essoDischarge(r.esso, 12, em);
  const n = daysToDischarge(d, today);
  const why = r.active ? '' : 'Κανείς δεν είναι σε δύναμη';
  return (
    <tr key={r.txt}>
      <td className="nw">
        <b>{r.txt}</b>
      </td>
      <td className="legend__n">{r.active}</td>
      <td className="legend__n">{r.inactive}</td>
      <td>
        {dischargeLabel(d)}
        {n >= 0 && n <= 30 && (
          <>
            {' '}
            <Badge tone="warn">
              σε {n} {n === 1 ? 'μέρα' : 'μέρες'}
            </Badge>
          </>
        )}
        {n < 0 && r.active > 0 && (
          <>
            {' '}
            <Badge tone="bad">πέρασε</Badge>
          </>
        )}
      </td>
      <td>
        <Button
          size="sm"
          variant="outline"
          disabled={!r.active}
          why={why}
          onClick={() => go(r.txt)}
          data-tip="Στρατιώτες, μόνο αυτή η ΕΣΣΟ"
        >
          Ποιοι
        </Button>
        <Button size="sm" variant="outline" disabled={!r.active} why={why} onClick={() => discharge(r.txt)}>
          Απόλυση ΕΣΣΟ…
        </Button>
      </td>
    </tr>
  );
}

/** The card of the ΕΣΣΟ in the unit. */
export function UnitEssoTable() {
  const { state, run, today } = useStore();
  const nav = useNav();
  const em = essoMonthsOf(state.settings);
  // the enlist month of each series changes at once (with undo); Settings keep only the series you changed
  const setMonth = (s: EssoSeries, m: number) => {
    const cur = { ...(state.settings.essoMonth || {}) };
    if (m === ESSO_MONTH[s]) delete cur[s];
    else cur[s] = m;
    return run(
      {
        t: 'setSettings',
        settings: { essoMonth: Object.keys(cur).length ? cur : undefined },
        text: 'μήνας κατάταξης ' + s + '΄ ΕΣΣΟ: ' + MONTHS[m - 1],
      },
      false,
    );
  };
  const rows = useMemo(() => essoRows(state.people), [state.people]);
  const [dis, setDis] = useState<string | null>(null);
  const noEsso = state.people.filter((p) => p.active && !parseEsso(p.essos)).length;
  const go = (txt: string) => nav.go('people', { filter: 'esso:' + txt });
  return (
    <Card title="ΕΣΣΟ στη μονάδα">
      {rows.length ? (
        <table className="legend">
          <thead>
            <tr>
              <th>ΕΣΣΟ</th>
              <th className="legend__n">Σε δύναμη</th>
              <th className="legend__n">Εκτός δύναμης</th>
              <th>Απόλυση περίπου</th>
              <th></th>
            </tr>
          </thead>
          <tbody>{rows.map((r) => essoRow(r, today, em, go, setDis))}</tbody>
        </table>
      ) : (
        <p className="note" style={{ margin: 0 }}>
          Κανείς από τους στρατιώτες δεν έχει ΕΣΣΟ στην καρτέλα του.
        </p>
      )}
      {noEsso > 0 && (
        <p className="note">
          {noEsso} {noEsso === 1 ? 'στρατιώτης σε δύναμη δεν έχει' : 'στρατιώτες σε δύναμη δεν έχουν'} ΕΣΣΟ στην καρτέλα
          τους.
        </p>
      )}
      <div className="field-row" style={{ alignItems: 'flex-end' }}>
        {ESSO_SERIES.map((s) => (
          <div className="field" key={s} style={{ flex: 'none' }}>
            <label className="field__label" htmlFor={'em-' + s}>
              Μήνας κατάταξης {s}΄
            </label>
            <Select
              id={'em-' + s}
              className="ui-select"
              value={String(em[s])}
              onChange={(e: ValueEvent) => setMonth(s, +e.target.value)}
            >
              {MONTHS.map((n, i) => (
                <option key={n} value={String(i + 1)}>
                  {n}
                  {i + 1 === ESSO_MONTH[s] ? ' (προεπιλογή)' : ''}
                </option>
              ))}
            </Select>
          </div>
        ))}
      </div>
      <p className="note">
        Η απόλυση βγαίνει από τον μήνα κατάταξης κάθε σειράς (προεπιλογή: Α΄ Φεβρουάριος, Β΄ Μάιος, Γ΄ Αύγουστος, Δ΄
        Νοέμβριος· τον αλλάζεις παραπάνω) και 12 μήνες μετά. Είναι ενδεικτική: για όσους κάνουν μικρότερη θητεία ισχύει
        η ημερομηνία που θα ορίσεις εσύ.
      </p>
      {dis && <DischargeDialog esso={dis} onClose={() => setDis(null)} />}
    </Card>
  );
}
