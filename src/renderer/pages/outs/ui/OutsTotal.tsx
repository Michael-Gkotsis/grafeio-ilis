// «Εξοδούχοι» of several offices, or of one office below: who goes out on a day. Read only, no paper.
//
// Purpose: `OutsTotal`: the day strip, the office buttons, the counters, in a total one line for each office, and the
//   list of the men who go out, by kind.
// Does NOT: change an exit, make a paper or count by its own rules (model/totalOuts.ts).
// Owner layer: renderer/pages/outs. Why: the normal screen works on one office's own hours, rooms and switches.
// Covering test: test/office-guard-outs.test.ts.
import { useMemo, useState } from 'react';
import { OfficeTag, RkName } from '../../../entities/person';
import { useNav, useScope, useStore } from '../../../shared/model';
import { Badge, DateBar, KpiStrip, PageHeader, Segmented } from '../../../shared/ui';
import { fullName } from '../../../../shared/domain';
import { isSat } from '../../../../shared/weekend';
import { OfficeRow } from '../../../widgets/office-row';
import { OfficeTable, TotalList, type TotalRow } from '../../../widgets/office-table';
import {
  goingCounts,
  officeCells,
  officeOuts,
  outCells,
  outHeads,
  outTotals,
  type OfficeOuts,
} from '../model/totalOuts';
import { OUT_OPTS, OUT_OPTS_SAT, outDaysOf, valLbl, valTone, type OutVal } from '../model/view';

const LIST_HEADS = ['Όνομα', 'Τι', 'Παρατήρηση', 'Επιστροφή'];

/** The words of the choice buttons of the normal screen. */
const word = (v: OutVal): string => OUT_OPTS_SAT.find((x) => x.value === v)?.label ?? valLbl(v);

function listRows(offices: OfficeOuts[], kind: OutVal | 'all', open: (id: number) => void): TotalRow[] {
  return offices.flatMap((o) =>
    o.rows
      .filter((r) => kind === 'all' || r.what === kind)
      .map((r) => ({
        key: o.id + ':' + r.person.id,
        cells: [
          <>
            <button type="button" className="linkish" onClick={() => open(r.person.id)}>
              <RkName p={r.person} fn={fullName} />
            </button>
            <OfficeTag sub={o.name} />
          </>,
          <>
            <Badge tone={valTone(r.what)}>{word(r.what)}</Badge>
            {r.auto && <span className="note"> αυτόματα</span>}
          </>,
          r.note,
          r.back,
        ],
      })),
  );
}

export function OutsTotal() {
  const { state, today, tomorrow } = useStore();
  const nav = useNav();
  const all = !!useScope().all;
  const date = nav.params.outDate || today;
  const sat = isSat(date);
  const [picked, setKind] = useState<OutVal | 'all'>('all');
  const kind = picked === 'DNSK' && !sat ? 'all' : picked;
  const offices = useMemo(() => officeOuts(state, date), [state, date]);
  const days = outDaysOf(today, tomorrow);
  const notes = useMemo(
    () => new Map(days.concat(date).map((d) => [d, dayNote(officeOuts(state, d))])),
    [state, today, date],
  );
  const count = useMemo(() => goingCounts(date), [date]);
  const sum = outTotals(offices);
  return (
    <div>
      <PageHeader title="Εξοδούχοι" />
      <OfficeRow count={count} />
      <DateBar
        value={date}
        onChange={(d: string) => nav.set({ outDate: d })}
        days={days}
        note={(d) => notes.get(d) ?? ''}
      />
      <div className="outs__sums">
        <KpiStrip
          cells={[
            { key: 'out', label: 'Έξοδοι', value: sum.out },
            { key: 'dn', label: 'ΔΝ', value: sum.dn, sub: sat ? 'και ' + sum.dnsk + ' ΔΝ ΣΚ' : undefined },
            { key: 'stay', label: 'Μένουν', value: sum.stay },
            { key: 'away', label: 'Σε άδεια', value: sum.away },
          ]}
        />
      </div>
      {all && <OfficeTable heads={outHeads(sat)} values={officeCells(offices, sat)} total={outCells(sum, sat)} />}
      <div className="toolbar">
        <Segmented
          label="Έξοδοι"
          value={kind}
          onChange={setKind}
          items={[
            { value: 'all' as const, label: 'Όλοι' },
            // the words of the choice buttons of the normal screen
            ...(sat ? OUT_OPTS_SAT : OUT_OPTS).flatMap((x) => (x.value ? [{ value: x.value, label: x.label }] : [])),
          ]}
        />
      </div>
      <TotalList key={date + kind} heads={LIST_HEADS} rows={listRows(offices, kind, nav.openPerson)} empty="Κανένας." />
    </div>
  );
}

// The state of a day in words, as on the normal screen.
function dayNote(list: OfficeOuts[]): string {
  const t = outTotals(list);
  const dn = t.dn + t.dnsk;
  return t.out || dn ? t.out + (t.out === 1 ? ' έξοδος · ' : ' έξοδοι · ') + dn + ' ΔΝ' : 'κανένας';
}
