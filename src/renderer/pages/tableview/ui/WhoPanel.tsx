// «Ποιοι είναι»: the list behind one number.
//
// Purpose: `WhoPanel`: title with the count, a chip for each reason, the lines, the note.
// Does NOT: ask for the list (model/useTableview.ts `useWho`).
// Owner layer: renderer/pages/tableview.
// Why: a soldier's name opens his card only in the own office; elsewhere it is plain text.
// Covering test: test/tableview-screen.test.ts.
import { useState } from 'react';
import { MAX_VALUES, type WhoResult } from '../../../../core/tableview';
import { useNav, useReadOnly } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { menOf } from '../model/openAsTable';
import { whoKinds, whoRowsOf } from '../model/words';
import { Panel } from './Panel';

/** Props of `WhoPanel`. */
export interface WhoPanelProps {
  /** «Τετ 23/12» or «Θ1». */
  rowLabel: string;
  colId: string;
  colName: string;
  /** undefined while the list is asked. */
  who: WhoResult | undefined;
  /** The people are of the own office: a name opens the card. */
  own: boolean;
  /** The functions that are closed: no card of that kind, and no table of soldiers. Missing = all open. */
  closed?: { people?: boolean; cadre?: boolean; soldiers?: boolean };
  onClose: () => void;
  /** «Άνοιξε ως πίνακα» with the soldiers of the list shown and the pressed reason ('' = none). */
  onTable: (pids: number[], kind: string) => void;
}

interface ListProps {
  who: Extract<WhoResult, { ok: true }>;
  kind: string;
  own: boolean;
  closed: NonNullable<WhoPanelProps['closed']>;
}

function List({ who, kind, own, closed }: ListProps) {
  const nav = useNav();
  const readOnly = useReadOnly();
  // a name opens a card only when the function of the card is open
  const person = own && !readOnly && !closed.people;
  const cadre = own && !readOnly && !closed.cadre;
  const rows = whoRowsOf(who, kind);
  const ids = rows.flatMap((r) => (r.pid === undefined ? [] : [r.pid]));
  const cids = rows.flatMap((r) => (r.cid === undefined ? [] : [r.cid]));
  return (
    <table className="tv__who">
      <thead>
        <tr>
          {who.heads.map((h) => (
            <th key={h} scope="col" className="tv__whoh">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={[r.pid, r.cid, r.name, ...r.cells].join('|')}>
            <th scope="row" className="tv__whon">
              {r.pid !== undefined && person ? (
                <button type="button" className="tv__link" onClick={() => nav.openPerson(r.pid!, ids)}>
                  {r.name}
                </button>
              ) : r.cid !== undefined && cadre ? (
                <button type="button" className="tv__link" onClick={() => nav.openCadre(r.cid!, cids)}>
                  {r.name}
                </button>
              ) : (
                r.name
              )}
            </th>
            {r.cells.map((c, k) => (
              <td key={who.heads[k + 1]} className="tv__whoc">
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The panel. */
export function WhoPanel({ rowLabel, colId, colName, who, own, closed = {}, onClose, onTable }: WhoPanelProps) {
  const [kind, setKind] = useState('');
  const title = [rowLabel, colName, who?.ok ? String(who.n) : ''].filter(Boolean).join(' · ');
  // the new table has soldiers as its lines, so it goes with «Στρατιώτες»
  const men = who?.ok && own && !closed.soldiers ? menOf(whoRowsOf(who, kind)) : [];
  const foot =
    men.length > 0 && men.length <= MAX_VALUES ? (
      <Button variant="outline" onClick={() => onTable(men, kind)}>
        Άνοιξε ως πίνακα
      </Button>
    ) : undefined;
  return (
    <Panel title={title} onClose={onClose} foot={foot}>
      {who && !who.ok && (
        <p className="tv__error" role="alert">
          {who.error}
        </p>
      )}
      {who?.ok && (
        <>
          <div className="tv__chips">
            {whoKinds(who, colId).map((k) => (
              <button
                key={k.kind}
                type="button"
                className="tv__chip"
                aria-pressed={kind === k.kind}
                onClick={() => setKind(kind === k.kind ? '' : k.kind)}
              >
                {k.kind || 'Χωρίς αιτία'} <span className="tv__chip-n">{k.n}</span>
              </button>
            ))}
          </div>
          {who.rows.length > 0 && <List who={who} kind={kind} own={own} closed={closed} />}
          {who.note && <p className="tv__note">{who.note}</p>}
        </>
      )}
    </Panel>
  );
}
