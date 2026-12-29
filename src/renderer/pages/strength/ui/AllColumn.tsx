// One column of the view «Όλοι»: a title, its four counters and the groups of names by reason.
// Purpose: `AllColumn`; soldiers and cadre use the same one. Each group shows its first 3 names and «+ n ακόμα».
// Does NOT: count or filter (the screen passes the numbers and the groups).
// Owner layer: renderer/pages/strength. Why: @decision Michael 15/12 (PA.3, B11): the same filter acts on both columns.
// Covering test: test/screens-strength-who.test.ts.
import type { ReactNode } from 'react';
import { OfficeTag, RkName } from '../../../entities/person';
import { useScope } from '../../../shared/model';
import { cx } from '../../../shared/lib/cx';
import { Card } from '../../../shared/ui';
import type { NameGroup, NameRow } from '../model/allView';

/** Props of `AllColumn`. */
export interface AllColumnProps {
  title: string;
  /** The counters (a `CadreKpis` or `StrengthKpis`). */
  kpis: ReactNode;
  groups: NameGroup[];
  /** Why the list is empty («Κανείς με αυτά τα φίλτρα.»). */
  empty: string;
  /** Opens the soldier or cadre sheet of a row. */
  onOpen: (row: NameRow) => void;
}

/** The column as a card. */
export function AllColumn({ title, kpis, groups, empty, onOpen }: AllColumnProps) {
  const total = !!useScope().all;
  return (
    <Card title={title}>
      <div className="strength__col">
        {kpis}
        {groups.length ? (
          groups.map((g) => (
            <section key={g.key} className="strength__grp">
              <h3 className="strength__grp-head">
                <b>{g.label}</b>
                <span className="num">{g.n}</span>
              </h3>
              <ul className="strength__rows">
                {g.rows.map((r) => (
                  <li key={r.key} className={cx('strength__line', total && 'strength__line--office')}>
                    <button type="button" className="linkish strength__name" onClick={() => onOpen(r)}>
                      {r.p ? <RkName p={r.p} /> : r.name}
                    </button>
                    <OfficeTag sub={r.p?.sub ?? r.c?.sub} />
                    <span className="strength__what">{r.what}</span>
                    <span className="strength__range">{r.range}</span>
                  </li>
                ))}
                {g.more > 0 && <li className="strength__more">+ {g.more} ακόμα</li>}
              </ul>
            </section>
          ))
        ) : (
          <div className="empty">{empty}</div>
        )}
      </div>
    </Card>
  );
}
