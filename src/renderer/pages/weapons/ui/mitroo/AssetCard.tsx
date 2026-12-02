// The card of the selected item of the register: data, actions and history.
// Purpose: `AssetCard` shows one weapon or item of material and the buttons that open the dialogs (maintenance, repair,
//   write-off, assign, delete for good).
// Does NOT: write anything itself (the dialogs of features/asset-edit do) or know which dialog is open.
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/assets.ts AssetCard, #346). The history is the log
//   of the item, newest first.
// Covering test: test/screens-assets.test.ts.
import { Fragment, useMemo, type ReactNode } from 'react';
import {
  assetHistory,
  EVENT_TXT,
  holderOut,
  holderText,
  maintState,
  maintTxt,
  rowPlace,
  sameNo,
  STATE_TXT,
  type AssetRow,
} from '../../../../../core/assets/assets';
import { dmy } from '../../../../../core/lib/dates';
import type { AssetCfg } from '../../../../../core/model/assets';
import { useStore } from '../../../../shared/model';
import { Alert, Badge, Button } from '../../../../shared/ui';
import type { MitrooDialog } from '../../model/useMitroo';

/** Props of `AssetCard`. */
export interface AssetCardProps {
  row: AssetRow;
  all: AssetRow[];
  cfg: AssetCfg;
  today: string;
  onDlg: (t: MitrooDialog['t']) => void;
}

/** One «name / value» pair; nothing when the value is empty. */
const kv = (k: string, v: ReactNode) =>
  v ? (
    <Fragment key={k}>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </Fragment>
  ) : null;

/** The buttons: repair and write-off turn into «back» buttons when the item is already in that state. */
function Actions({ row, onDlg }: Pick<AssetCardProps, 'row' | 'onDlg'>) {
  const a = row.a;
  const inRepair = a.state === 'repair' || a.state === 'immobile';
  return (
    <div className="mit__acts">
      <Button size="sm" onClick={() => onDlg('maint')}>
        Έγινε συντήρηση…
      </Button>
      <Button size="sm" variant="outline" onClick={() => onDlg('repair')}>
        {inRepair ? 'Επέστρεψε από επισκευή' : 'Προς επισκευή…'}
      </Button>
      <Button size="sm" variant="outline" onClick={() => onDlg('writeoff')}>
        {a.state === 'writeoff' ? 'Όχι πια προς διαγραφή' : 'Προς διαγραφή…'}
      </Button>
      <Button size="sm" variant="outline" onClick={() => onDlg('assign')}>
        Χρέωσε σε…
      </Button>
      {a.state === 'writeoff' && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onDlg('gone')}
          data-tip="Φεύγει από το μητρώο (μένει το ιστορικό)"
        >
          Διαγράφηκε οριστικά…
        </Button>
      )}
    </div>
  );
}

/** The card. */
export function AssetCard({ row, all, cfg, today, onDlg }: AssetCardProps) {
  const { state } = useStore();
  const a = row.a;
  const c = row.cat;
  const hist = useMemo(() => assetHistory(state.assetLog, row.key), [state.assetLog, row.key]);
  const dup = sameNo(all, row);
  const m = maintState(a, today, cfg.warnDays);
  return (
    <aside className="ui-card mit__card" aria-label="Καρτέλα" data-asset-card="">
      <div className="mit__card-head">
        <div>
          <h3>{[a.type, a.no].filter(Boolean).join(' · ')}</h3>
          <div className="muted">
            {c?.name || 'Χωρίς κατηγορία'} · Καρτέλα {c?.kind === 'material' ? 'υλικού' : 'όπλου'}
          </div>
        </div>
        <Button size="sm" variant="outline" onClick={() => onDlg('edit')}>
          Αλλαγή…
        </Button>
      </div>
      {row.link && (
        <p className="note mit__link">
          Από το Δυναμολόγιο: ο κάτοχος, ο τύπος και η θέση του οπλοβαστού αλλάζουν από την καρτέλα «Όπλα»
          {row.stored ? '' : '· δεν έχει ακόμα εγγραφή στο μητρώο'}.
        </p>
      )}
      {dup.length > 0 && (
        <Alert tone="warn">
          Ο ίδιος αριθμός υπάρχει και σε: {dup.map((x) => holderText(state, x.a.holder)).join(', ')}
        </Alert>
      )}
      <dl className="kv mit__kv">
        <dt>Χρεωμένο σε</dt>
        <dd>
          <b>{holderText(state, a.holder)}</b>
          {holderOut(state, a.holder) ? (
            <>
              {' '}
              <Badge tone="warn" data-tip="Χρεωμένο σε άτομο εκτός δύναμης: ξεχρέωσέ το ή άλλαξε κάτοχο">
                εκτός δύναμης
              </Badge>
            </>
          ) : (
            ''
          )}
        </dd>
        {kv('Θέση', rowPlace(cfg, row))}
        <dt>Κατάσταση</dt>
        <dd>
          <b>{STATE_TXT[a.state]}</b>
          {a.why ? ' · ' + a.why : ''}
        </dd>
        {a.warOnly && (
          <>
            <dt>Χρήση</dt>
            <dd>
              <b>Μόνο εμπόλεμη</b>
            </dd>
          </>
        )}
        {kv('Ποσότητα', (a.qty || 0) > 1 ? a.qty : '')}
        {kv('Τελευταία συντήρηση', a.maint?.last ? dmy(a.maint.last) : '')}
        {(a.maint?.next || a.maint?.every || c?.every) && (
          <>
            <dt>Επόμενη συντήρηση</dt>
            <dd>
              {a.maint?.next ? <b>{dmy(a.maint.next)}</b> : '—'}
              {m !== 'none' && m !== 'ok' ? (
                <>
                  {' '}
                  <Badge tone={m === 'overdue' ? 'bad' : 'warn'}>{maintTxt(a, today)}</Badge>
                </>
              ) : (
                ''
              )}{' '}
              <small className="muted">κάθε {a.maint?.every ?? c?.every ?? '—'} μήνες</small>
            </dd>
          </>
        )}
        {(c?.fields || []).map((f) => kv(f.name, a.extra?.[f.id]))}
        {kv('Παρελκόμενα', a.acc)}
        {kv('Θέση στο αρχείο μονάδας', a.fileWord)}
        {kv('Παρατηρήσεις', a.note)}
      </dl>
      <Actions row={row} onDlg={onDlg} />
      <h4>Ιστορικό</h4>
      {hist.length ? (
        <ul className="mit__hist">
          {hist.map((e) => (
            <li key={e.id}>
              <b>{dmy(e.date)}</b> {EVENT_TXT[e.what]}
              {e.text ? ': ' + e.text : ''}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Κανένα γεγονός ακόμα.</p>
      )}
    </aside>
  );
}
