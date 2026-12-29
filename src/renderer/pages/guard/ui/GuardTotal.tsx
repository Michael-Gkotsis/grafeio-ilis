// «Υπηρεσίες» of several offices, or of one office below: who is on duty on a day. Read only.
//
// Purpose: `GuardTotal`: the day strip, the office buttons, the counters, in a total one line for each office, and the
//   list of the seats (all or only the empty ones).
// Does NOT: place anybody, make a paper or count by its own rules (model/totalDay.ts).
// Owner layer: renderer/pages/guard. Why: the normal screen works on one office's own services; a total has several.
// Covering test: test/office-guard-outs.test.ts.
import { useMemo, useState, type ReactNode } from 'react';
import { OfficeTag, RkName } from '../../../entities/person';
import { useNav, useScope, useShownDay, useStore } from '../../../shared/model';
import { DateBar, KpiStrip, OpenDayNote, PageHeader, Segmented } from '../../../shared/ui';
import { addDays } from '../../../../shared/dates';
import { fullName } from '../../../../shared/domain';
import { OfficeRow } from '../../../widgets/office-row';
import { OfficeTable, TotalList, type TotalRow } from '../../../widgets/office-table';
import { dutyTotals, officeCells, officeDuties, seatCounts, type DutyRow, type OfficeDuties } from '../model/totalDay';

const HEADS = ['Θέσεις', 'Συμπληρωμένες', 'Κενές'];
const LIST_HEADS = ['Υπηρεσία', 'Θέση', 'Ώρες', 'Όνομα'];

interface Open {
  person: (p: NonNullable<DutyRow['person']>) => void;
  cadre: (id: string) => void;
}

function who(r: DutyRow, open: Open): ReactNode {
  const { person, cadre } = r;
  if (cadre)
    return (
      <button type="button" className="linkish" onClick={() => open.cadre(cadre.id)}>
        {cadre.name}
      </button>
    );
  if (!person) return r.empty ? <span className="kenh-tag">Κενή</span> : '—';
  return (
    <button type="button" className="linkish" onClick={() => open.person(person)}>
      <RkName p={person} fn={fullName} />
    </button>
  );
}

function listRows(offices: OfficeDuties[], onlyEmpty: boolean, open: Open): TotalRow[] {
  return offices.flatMap((o) =>
    o.rows
      .filter((r) => !onlyEmpty || r.empty)
      .map((r) => ({
        key: o.id + ':' + r.key,
        cells: [
          r.service,
          r.seat,
          r.hours,
          <>
            {who(r, open)}
            <OfficeTag sub={o.name} />
          </>,
        ],
      })),
  );
}

export function GuardTotal() {
  const { state, today } = useStore();
  const nav = useNav();
  const all = !!useScope().all;
  const date = useShownDay(nav.params.guardDate);
  const setDate = (d: string) => nav.set({ guardDate: d });
  const [only, setOnly] = useState<'all' | 'empty'>('all');
  const offices = useMemo(() => officeDuties(state, date), [state, date]);
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(today, i));
  // empty seats of the strip's days; null when no office keeps duties
  const empties = useMemo(
    () =>
      new Map(
        days.map((d) => {
          const list = officeDuties(state, d);
          return [d, list.some((o) => o.kept) ? dutyTotals(list).empty : null] as const;
        }),
      ),
    [state, today],
  );
  const count = useMemo(() => seatCounts(date), [date]);
  const sum = dutyTotals(offices);
  const open: Open = {
    person: (p) => (p.cid ? nav.openCadre(p.cid) : nav.openPerson(p.id)),
    cadre: (id) => nav.openCadre(id),
  };
  return (
    <div className="guard__page">
      <PageHeader title="Υπηρεσίες" />
      <OfficeRow count={count} />
      <DateBar value={date} onChange={setDate} days={days} count={(d) => empties.get(d) ?? null} />
      <OpenDayNote value={date} onToday={() => setDate(today)} />
      <div className="guardtotal__kpis">
        <KpiStrip
          cells={[
            { key: 'seats', label: 'Θέσεις', value: sum.seats },
            { key: 'filled', label: 'Συμπληρωμένες', value: sum.filled },
            { key: 'empty', label: 'Κενές', value: sum.empty, tint: sum.empty ? 'bad' : undefined },
          ]}
        />
      </div>
      {all && <OfficeTable heads={HEADS} values={officeCells(offices)} total={[sum.seats, sum.filled, sum.empty]} />}
      <div className="toolbar">
        <Segmented
          label="Θέσεις"
          value={only}
          onChange={setOnly}
          items={[
            { value: 'all', label: 'Όλες' },
            { value: 'empty', label: 'Κενές' },
          ]}
        />
      </div>
      <TotalList
        key={date + only}
        heads={LIST_HEADS}
        rows={listRows(offices, only === 'empty', open)}
        empty={only === 'empty' ? 'Καμία κενή θέση.' : 'Καμία υπηρεσία αυτή τη μέρα.'}
      />
    </div>
  );
}
