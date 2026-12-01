// «Ρυθμίσεις › ΕΣΣΟ και κινήσεις» in unit mode: the ΕΣΣΟ of the people, with how many are in and out of strength and
//   when each is discharged.
// Purpose: `UnitEssoTable`, with «Ποιοι» (the roster with that ΕΣΣΟ only) and «Απόλυση ΕΣΣΟ…».
// Does NOT: discharge anyone itself (features/unit-moves DischargeDialog does).
// Owner layer: renderer/pages/settings. Why: unit mode (Michael, 13/11) replaces the «current ΕΣΣΟ» card with this.
// Covering test: test/unit-mode.test.ts.
import { useMemo, useState } from 'react';
import { parseEsso } from '../../../../../shared/esso';
import { daysToDischarge, dischargeLabel, essoDischarge, essoRows, type EssoRow } from '../../../../../shared/mode';
import { DischargeDialog } from '../../../../features/unit-moves';
import { useNav, useStore } from '../../../../shared/model';
import { Badge, Button, Card } from '../../../../shared/ui';

/** One row: the ΕΣΣΟ, the counts, the discharge month (with «σε N μέρες» or «πέρασε») and the two buttons. */
function essoRow(r: EssoRow, today: string, go: (txt: string) => void, discharge: (txt: string) => void) {
  const d = essoDischarge(r.esso);
  const n = daysToDischarge(d, today);
  const why = r.active ? '' : 'Κανείς δεν είναι σε δύναμη';
  return (
    <tr key={r.txt}>
      <td className="nw">
        <b>{r.txt}</b>
      </td>
      <td>{r.active}</td>
      <td>{r.inactive}</td>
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
          data-tip="Δυναμολόγιο, μόνο αυτή η ΕΣΣΟ"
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
  const { state, today } = useStore();
  const nav = useNav();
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
              <th>Σε δύναμη</th>
              <th>Εκτός δύναμης</th>
              <th>Απόλυση περίπου</th>
              <th></th>
            </tr>
          </thead>
          <tbody>{rows.map((r) => essoRow(r, today, go, setDis))}</tbody>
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
      <p className="note">
        Η απόλυση βγαίνει από τον μήνα κατάταξης κάθε σειράς (Α΄ Φεβρουάριος, Β΄ Μάιος, Γ΄ Αύγουστος, Δ΄ Νοέμβριος) και
        12 μήνες μετά. Είναι ενδεικτική: για όσους κάνουν μικρότερη θητεία ισχύει η ημερομηνία που θα ορίσεις εσύ.
      </p>
      {dis && <DischargeDialog esso={dis} onClose={() => setDis(null)} />}
    </Card>
  );
}
