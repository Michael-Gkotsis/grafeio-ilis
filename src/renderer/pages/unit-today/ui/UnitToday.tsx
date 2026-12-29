// «Σήμερα» of a total: four counters, the jobs of the own office, and one row for each office below (Office levels PR 1.5).
//
// Purpose: `UnitToday` reads the lines of the total (`useTotalData`) and draws the counters, `above`, the late offices as a
//   `NextStep` and the table. A press on a counter opens «Δύναμη» with all people; a press on an office shows that office.
// Does NOT: change anything (it is read only), compute the numbers (main does, with the ΗΚΑΙ counts of each office) or
//   decide the words (model/view.ts).
// Owner layer: renderer/pages/unit-today. Why: a unit with companies needs one page where the late ones and the strength
//   show together; the company «Σήμερα» is a page of one office and stays as it is.
// Covering test: test/unit-today.test.ts, test/levels-all.test.ts.
import { useMemo, type ReactNode } from 'react';
import { Badge, Button, KpiStrip, NextStep, PageHeader, type KpiCell } from '../../../shared/ui';
import { useNav, useScope, useStore, useTotalData, type TotalData } from '../../../shared/model';
import { officeWords, totalRow, type OfficeWords } from '../../../../core/org';
import { unitKindOf } from '../../../../core/model/unit';
import type { OrgRowLine } from '../../../../shared/ipc/org';
import { UnitSumButton } from '../../../features/unit-sum';
import { OfficeTable } from '../../../widgets/office-table';
import { RosterEachButton } from './RosterEachButton';
import * as V from '../model/view';

/** The words for the offices below: by their level and the unit kind of the ones whose copy is here. */
function useWords(lines: OrgRowLine[], root?: string): OfficeWords {
  const { state } = useStore();
  const { allState } = useScope();
  const parts = (root ? state : (allState ?? state)).joined?.parts;
  return useMemo(() => {
    const offices = V.officesBelow(lines, root);
    const ids = new Set(offices.map((o) => o.id));
    const kinds = (parts ?? []).flatMap((p) => (ids.has(p.id) ? [unitKindOf(p.home.settings)] : []));
    return officeWords(offices, kinds);
  }, [lines, root, parts]);
}

/** Δύναμη, Διαθέσιμοι, Κωλυόμενοι, Απόντες: the «Σύνολο» of the table. */
function Counters({ lines }: { lines: OrgRowLine[] }) {
  const nav = useNav();
  const total = totalRow(lines);
  const cell = (key: string, label: string, value: number | undefined, tint: KpiCell['tint']): KpiCell => ({
    key,
    label,
    value: value ?? '',
    tint,
    onPick: () => nav.go('strength', { svWho: 'all' }),
  });
  return (
    <KpiStrip
      cells={[
        cell('total', 'Δύναμη', total?.total, 'dyn'),
        cell('avail', 'Διαθέσιμοι', total?.avail, 'ok'),
        cell('kol', 'Κωλυόμενοι', total?.kol, 'warn'),
        cell('apo', 'Απόντες', total?.apo, 'bad'),
      ]}
    />
  );
}

/** One row for each office below, with its ▸ for the offices under it. */
function Offices({ lines, data, words }: { lines: OrgRowLine[]; data: TotalData; words: OfficeWords }) {
  const marks = useMemo(
    () =>
      new Map(
        [...V.todayMarks(lines)].map(([id, m]) => [
          id,
          <Badge key={id} tone={m.tone}>
            {m.text}
          </Badge>,
        ]),
      ),
    [lines],
  );
  const values = useMemo(() => V.todayCells(lines, data.split), [lines, data.split]);
  return (
    <OfficeTable
      title={V.tableTitle(words)}
      aside={V.packsText(lines, data.root)}
      heads={V.HEADS}
      values={values}
      strength={V.STRENGTH}
      total={V.todayTotal(lines, data.split)}
      marks={marks}
      closed={V.closedOffices(lines)}
      note={V.noSplitNote(lines)}
    />
  );
}

/** The page; it is drawn only in a total. `above` = what the own office has to do, over the table. */
export function UnitToday({ above }: { above?: ReactNode }) {
  const { today } = useStore();
  const { setScope, root } = useScope();
  const data = useTotalData();
  const lines = data?.lines ?? null;
  const words = useWords(lines ?? [], root);
  const note = lines && V.lateNote(V.lateOffices(lines), lines);
  return (
    <div className="ut">
      <PageHeader title="Σήμερα" sub={lines ? undefined : data?.error || 'Φορτώνει…'}>
        {!root && <UnitSumButton date={today} />}
        {!root && <RosterEachButton date={today} word={words.acc} />}
      </PageHeader>
      {lines && <Counters lines={lines} />}
      {above}
      {note && (
        <NextStep
          tone="warn"
          title={note.title}
          actions={note.one && <Button onClick={() => setScope(note.one!.office.id)}>{V.seeWord(note.one)}</Button>}
        />
      )}
      {lines && data && <Offices lines={lines} data={data} words={words} />}
    </div>
  );
}
