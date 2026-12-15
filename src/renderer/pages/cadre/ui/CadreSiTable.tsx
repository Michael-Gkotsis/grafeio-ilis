// One table of Στελέχη › Υπηρεσίες στελεχών › «Σ.Ι. και καταστάσεις» (PA.6a, mockup B15): rows × services, «Ναι» / «Όχι» cells.
// Purpose: `SiTable` draws the title, an optional line, the table in its own box and the two buttons under it.
// Does NOT: run a command (the caller passes the actions), read the store (memo rows get props only) or know a rule.
// Owner layer: renderer/pages/cadre. Why: the Σ.Ι. table and the status table are the same shape, so one component draws both.
//   A read-only office gets plain words, no button.
// Covering test: test/pa6-cadre-si-screen.test.ts.
import { memo } from 'react';
import type { CadreService } from '../../../../core/model/cadreRecord';
import { Button } from '../../../shared/ui';
import { cellTip, memberCount, type SiRowView } from '../model/cadreSi';

/** Props of one row. */
interface RowProps {
  row: SiRowView;
  services: CadreService[];
  canWrite: boolean;
  /** Σ.Ι. rows show how many members have it. */
  counts: boolean;
  onFlip: (row: SiRowView, i: number) => void;
}

const Row = memo(function Row({ row, services, canWrite, counts, onFlip }: RowProps) {
  return (
    <tr className="csi__row">
      <th scope="row" className="csi__c csi__name">
        <span>{row.label}</span>
        {counts && row.members > 0 && <small className="csi__count">{memberCount(row.members)}</small>}
      </th>
      {services.map((v, i) => {
        const does = row.does[i];
        const cls = 'csi__cell' + (does ? '' : ' csi__cell--no');
        const word = does ? 'Ναι' : 'Όχι';
        return (
          <td key={v.id} className="csi__c csi__svc">
            {canWrite ? (
              <button type="button" className={cls} data-tip={cellTip(does, true)} onClick={() => onFlip(row, i)}>
                {word}
              </button>
            ) : (
              <span className={cls}>{word}</span>
            )}
          </td>
        );
      })}
    </tr>
  );
});

/** Props of `SiTable`. */
export interface SiTableProps {
  title: string;
  line?: string;
  rows: SiRowView[];
  services: CadreService[];
  canWrite: boolean;
  counts: boolean;
  /** Something differs from the default: «Όπως τα έφερε η εφαρμογή» is open. */
  stored: boolean;
  onFlip: (row: SiRowView, i: number) => void;
  onAllYes: () => void;
  onReset: () => void;
}

/** A table with its title and buttons. */
export function SiTable(p: SiTableProps) {
  return (
    <section className="csi__sec">
      <h3 className="csi__title">{p.title}</h3>
      {p.line && <p className="csi__line">{p.line}</p>}
      <div className="csi__box">
        <table className="csi__table">
          <thead>
            <tr>
              <th className="csi__c csi__h csi__name">{p.counts ? 'Σ.Ι.' : 'Κατάσταση'}</th>
              {p.services.map((v) => (
                <th key={v.id} className="csi__c csi__h" data-tip={v.name}>
                  {v.short}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {p.rows.map((r) => (
              <Row
                key={r.key}
                row={r}
                services={p.services}
                canWrite={p.canWrite}
                counts={p.counts}
                onFlip={p.onFlip}
              />
            ))}
          </tbody>
        </table>
      </div>
      {p.canWrite && (
        <div className="csi__btns">
          <Button size="sm" variant="outline" onClick={p.onAllYes}>
            Όλες «Ναι»
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!p.stored}
            data-tip={p.stored ? undefined : 'Δεν έχεις αλλάξει τίποτα'}
            onClick={p.onReset}
          >
            Όπως τα έφερε η εφαρμογή
          </Button>
        </div>
      )}
    </section>
  );
}
