// «Σήμερα · Όλη η Μονάδα»: one row per office below with its numbers of the day, and the total (Office levels PR 1.5).
//
// Purpose: `UnitToday` loads `orgRows` for the day of the app and draws the late offices as a `NextStep`, the table and
//   the «Σύνολο» row. «Άνοιξε ›» and «Δες τον» switch to that office.
// Does NOT: change anything (it is read only), compute the numbers (main does, with the ΗΚΑΙ counts of each office) or
//   decide the words (model/view.ts).
// Owner layer: renderer/pages/unit-today. Why: a unit with companies needs one page where the late ones and the strength
//   show together; the company «Σήμερα» is a page of one office and stays as it is.
// Covering test: test/levels-all.test.ts.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Badge, Button, Card, NextStep, PageHeader } from '../../../shared/ui';
import { useOrg, useScope, useStore } from '../../../shared/model';
import type { OrgRowLine } from '../../../../shared/ipc/org';
import { eachWord, type OfficeRow } from '../../../../core/org';
import { UnitSumButton } from '../../../features/unit-sum';
import { RosterEachButton } from './RosterEachButton';
import { lateNote, lateOffices, officeColumn, officesBelow, seeWord, shownRows, subTitle, subUnitRows, unitRows, unitTitle, unitTotal } from '../model/view';

const COLS = ['total', 'apo', 'kol', 'avail', 'guardsN'] as const;
/** The five numbers of a row, or empty cells when no package came. */
const NUMS = (r: OfficeRow | null): [string, number | string][] => COLS.map((k) => [k, r ? r[k] : '']);

/** The page; it is drawn only in the scope «Όλη η Μονάδα». `above` = what the own office has to do, over the table. */
export function UnitToday({ above }: { above?: ReactNode }) {
  const { org } = useOrg();
  const { today, state } = useStore();
  const { setScope, root } = useScope();
  const [lines, setLines] = useState<OrgRowLine[] | null>(null);
  const [error, setError] = useState('');
  // which rows show the offices below them: screen state only, closed at start
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setOpen((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  useEffect(() => {
    let live = true;
    window.api.orgRows(today, root).then((r) => {
      if (!live) return;
      if (r.ok) setLines(r.rows);
      else setError(r.error);
    });
    return () => {
      live = false;
    };
  // a package taken changes `org`, a change of the own office changes `state`; the old rows stay meanwhile
  }, [today, root, org, state]);
  if (!org) return null;
  const note = lines && lateNote(lateOffices(lines), lines);
  const rows = lines ? (root ? subUnitRows(lines, root) : unitRows(lines)) : [];
  const total = unitTotal(rows);
  return (
    <div className="ut">
      <PageHeader title={root ? subTitle(org, root) : unitTitle(org.self)} sub={lines ? undefined : error || 'Φορτώνει…'}>
        {!root && <UnitSumButton date={today} />}
        {!root && (
          <RosterEachButton date={today} word={'Δυναμολόγιο ανά ' + eachWord(officesBelow(lines ?? []))} />
        )}
      </PageHeader>
      {above}
      {note && (
        <NextStep
          tone="warn"
          title={note.title}
          actions={note.one && <Button onClick={() => setScope(note.one!.office.id)}>{seeWord(note.one)}</Button>}
        />
      )}
      {lines && (
        <Card flush={true} title="Τα γραφεία σήμερα">
          <table className="ut__table">
            <thead>
              <tr>
                {[officeColumn(lines), 'Δύναμη', 'Απόντες', 'Κωλυόμενοι', 'Διαθέσιμοι', 'Υπηρεσία', 'Στοιχεία της'].map(
                  (h, i) => (
                    <th key={h} scope="col" className={i > 0 && i < 6 ? 'ut__num' : undefined}>
                      {h}
                    </th>
                  ),
                )}
                <th scope="col">
                  <span className="ut__sr">Άνοιξε</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shownRows(rows, open).map(({ row: r, depth }) => (
                <tr key={r.id}>
                  <th
                    scope="row"
                    className={depth ? 'ut__sub' : undefined}
                    style={depth ? ({ '--ut-depth': depth } as CSSProperties) : undefined}
                  >
                    {r.sub && (
                      <button
                        type="button"
                        className="ut__tw"
                        aria-expanded={open.has(r.id)}
                        aria-label={(open.has(r.id) ? 'Κλείσε τα γραφεία κάτω από ' : 'Άνοιξε τα γραφεία κάτω από ') + r.name}
                        onClick={() => toggle(r.id)}
                      >
                        {open.has(r.id) ? '▾' : '▸'}
                      </button>
                    )}
                    {r.name}
                  </th>
                  {NUMS(r.row).map(([k, n]) => (
                    <td key={k} className="ut__num">
                      {n}
                    </td>
                  ))}
                  <td>
                    {!r.self && (
                      <Badge tone={r.tone} className="ut__date">
                        {r.fresh}
                      </Badge>
                    )}
                    {r.behind && <span className="ut__behind">{r.behind}</span>}
                  </td>
                  <td className="ut__act">
                    {!depth && !r.noApp && (
                      <Button size="sm" variant="ghost" onClick={() => setScope(r.self ? null : r.id)}>
                        Άνοιξε ›
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            {total && (
              <tfoot>
                <tr>
                  <th scope="row">Σύνολο</th>
                  {NUMS(total).map(([k, n]) => (
                    <td key={k} className="ut__num">
                      {n}
                    </td>
                  ))}
                  <td />
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </Card>
      )}
    </div>
  );
}
