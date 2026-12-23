// One row of the two rank lists («Βαθμοί στρατιωτών», «Βαθμοί στελεχών») in columns, with the choice «Μετρά ως».
// Purpose: `rankRow` (name, ΗΚΑΙ row, «Μετρά ως», holders, hide) and `rankHead` (the names of the columns): plain
//   functions that build an `<li>`.
// Does NOT: hold state, build the ΗΚΑΙ row control or the buttons (ListRow.tsx passes them in) or decide the group
//   (core/people/rankSide.ts).
// Owner layer: renderer/features/list-edit. Why: @decision Michael 22/12; ListRow.tsx is at its size limit.
// Covering test: test/ranks-side-screen.test.ts.
import type { ReactNode } from 'react';
import { isSoldierRow, sideOfHkRow, sideOfRow } from '../../../../core/people/rankSide';
import type { ListRow } from '../../../../shared/ranks';
import { HK } from '../../../../shared/unit';
import { FekLink } from '../../../shared/model';
import { Badge, Select, type ValueEvent } from '../../../shared/ui';
import { current } from '../model/listsView';
import type { useLists } from '../model/useLists';
import './rankRow.css';

type ListsModel = ReturnType<typeof useLists>;

/** The parts of the row that ListRow.tsx builds for every list. */
export interface RankParts {
  hkRow: ReactNode;
  holders: ReactNode;
  action: ReactNode;
  who: ReactNode;
}

// «Μετρά ως»: nothing for a civilian row; a soldier row is always οπλίτης (shown, not open).
function sideSelect(m: ListsModel, r: ListRow) {
  const row = current(m.id, r, m.lists);
  if (sideOfHkRow(m.lists, row) === 'civ') return null;
  return (
    <Select
      className="ui-select"
      aria-label={'Μετρά ως: ' + r.name}
      disabled={isSoldierRow(row)}
      value={sideOfRow(m.lists, r.name, row) ?? 'nco'}
      onChange={(e: ValueEvent) => m.setRankSide(r, e.target.value === 'off' ? 'off' : 'nco')}
    >
      <option value="off">Αξιωματικός</option>
      <option value="nco">Οπλίτης</option>
    </Select>
  );
}

/** The first line of a rank list: what each column is. */
export const rankHead = (hkai: boolean) => (
  <li key="head" className="lrank lrank--head">
    <span>Βαθμός</span>
    <span>{hkai && 'Γραμμή στην ' + HK()}</span>
    <span>
      {hkai && (
        <>
          <span>Μετρά ως</span> <FekLink id="rankSide" />
        </>
      )}
    </span>
  </li>
);

/** The `<li>` of a rank. */
export function rankRow(m: ListsModel, r: ListRow, parts: RankParts) {
  return (
    <li key={r.name} className={r.hidden ? 'lrank muted' : 'lrank'}>
      <span className="lrank__name">
        <b className={r.hidden ? 'lrank__off' : undefined}>{r.name}</b>
        {r.builtin ? <Badge tone="outline">βασικό</Badge> : <Badge tone="info">δικό σου</Badge>}
      </span>
      <span className="lrank__hk">{parts.hkRow}</span>
      <span className="lrank__side">{m.shows.hkai && sideSelect(m, r)}</span>
      <span className="lrank__n">{parts.holders}</span>
      <span className="lrank__act">{parts.action}</span>
      {parts.who}
    </li>
  );
}
