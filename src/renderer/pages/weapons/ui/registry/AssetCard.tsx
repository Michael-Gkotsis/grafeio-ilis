// The side card of the chosen item of the register: what it is doing now, its data, its history and the actions.
// Purpose: `AssetCard` shows one weapon or item of material: a coloured line with the state (with «Είσοδος» for a weapon
//   that is out), the fields that have a value, one history list (register events and, for a weapon, its exits and returns)
//   and the buttons; the rare actions are in «Περισσότερα ▾».
// Does NOT: write anything itself (the dialogs of features/asset-edit and features/weapon-move do) or know which dialog
//   is open.
// Owner layer: renderer/pages/weapons. Why: new look, steps 3 and 4: one view in place of the three tabs (main #346, #382).
// Covering test: test/screens-assets.test.ts, test/pr233-register-view.test.ts.
import { Fragment, useMemo, type ReactNode } from 'react';
import { maintTxt, maintState, rowPlace, sameNo, type AssetRow } from '../../../../../core/assets/assets';
import { assetTimeline, type AssetNow } from '../../../../../core/assets/weaponNow';
import { dm, dmy } from '../../../../../core/lib/dates';
import type { AssetCfg } from '../../../../../core/model/assets';
import { accsOf, holderSaid } from '../../../../features/asset-edit';
import { useStore } from '../../../../shared/model';
import { cx } from '../../../../shared/lib/cx';
import { dutyShows } from '../../../../shared/lib/dutyShows';
import { Alert, Badge, Button, Icon } from '../../../../shared/ui';
import { MenuBtn, type MenuItem } from '../../../../widgets/registry-kit';
import type { RegistryDialog } from '../../model/useRegistry';
import { sinceWords } from './RegistryCells';

/** Props of `AssetCard`. */
export interface AssetCardProps {
  row: AssetRow;
  all: AssetRow[];
  cfg: AssetCfg;
  today: string;
  now: AssetNow;
  onDlg: (t: RegistryDialog['t']) => void;
  /** «Είσοδος» of the open move. */
  onIn: (moveId: string) => void;
  onClose: () => void;
}

/** One «name / value» pair; nothing when the value is empty. */
const kv = (k: string, v: ReactNode) =>
  v ? (
    <Fragment key={k}>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </Fragment>
  ) : null;

/** The coloured line with the state. */
function State({ now, today, onIn, noDuty }: Pick<AssetCardProps, 'now' | 'today' | 'onIn'> & { noDuty: boolean }) {
  const out = now.k === 'out' || now.k === 'away';
  const tone = out ? 'out' : now.k === 'in' ? 'in' : 'bad';
  const why = now.duty && noDuty ? '' : now.why;
  const title = now.move && why ? now.word + ' για ' + why : now.word;
  const sub = now.move ? sinceWords(now.move, today, true) : why;
  const move = now.move;
  return (
    <div className={cx('acard__now', 'acard__now--' + tone)}>
      <div>
        <b>{title}</b>
        {sub && <span>{sub}</span>}
      </div>
      {move && <Button onClick={() => onIn(move.id)}>Είσοδος</Button>}
    </div>
  );
}

/** The fields that have a value. */
function Info({ row, all, cfg, today }: Pick<AssetCardProps, 'row' | 'all' | 'cfg' | 'today'>) {
  const { state } = useStore();
  const a = row.a;
  const c = row.cat;
  const weapon = c ? c.kind === 'weapon' : true;
  const dup = sameNo(all, row);
  const accs = accsOf(a);
  const m = maintState(a, today, cfg.warnDays);
  return (
    <>
      {dup.length > 0 && (
        <Alert tone="warn">
          Ο ίδιος αριθμός υπάρχει και σε: {dup.map((x) => holderSaid(state, x.a.holder)).join(', ')}
        </Alert>
      )}
      <dl className="acard__kv">
        <dt>Χρεωμένο σε</dt>
        <dd>{a.holder ? holderSaid(state, a.holder) : 'Αχρέωτο'}</dd>
        {kv('Θέση', rowPlace(cfg, row))}
        {kv('Παρελκόμενα', accs.length ? accs.map((x) => (x.qty > 1 ? x.name + ' ×' + x.qty : x.name)).join(', ') : '')}
        {kv('Χρήση', a.warOnly ? 'Μόνο εμπόλεμη' : '')}
        {kv('Ποσότητα', (a.qty || 0) > 1 || !weapon ? a.qty || 1 : '')}
        {kv('Τελ. συντήρηση', a.maint?.last ? dmy(a.maint.last) : '')}
        {(a.maint?.next || a.maint?.every || c?.every) && (
          <>
            <dt>Επόμ. συντήρηση</dt>
            <dd>
              {a.maint?.next ? dmy(a.maint.next) : '—'}
              {m !== 'none' && m !== 'ok' && (
                <>
                  {' '}
                  <Badge tone={m === 'overdue' ? 'bad' : 'warn'}>{maintTxt(a, today)}</Badge>
                </>
              )}{' '}
              <small className="muted">κάθε {a.maint?.every ?? c?.every ?? '—'} μήνες</small>
            </dd>
          </>
        )}
        {(c?.fields || []).map((f) => kv(f.name, a.extra?.[f.id]))}
        {kv('Στο αρχείο μονάδας', a.fileWord)}
        {kv('Παρατηρήσεις', a.note)}
      </dl>
    </>
  );
}

/** One list: the events of the item and the exits and returns of the weapon, newest first. */
function History({ row, today }: Pick<AssetCardProps, 'row' | 'today'>) {
  const { state } = useStore();
  const hist = useMemo(
    () => assetTimeline(row, state.assetLog, state.weaponLog),
    [row, state.assetLog, state.weaponLog],
  );
  return (
    <>
      <h4 className="acard__h">Ιστορικό</h4>
      {hist.length ? (
        <ul className="acard__hist">
          {hist.map((e) => (
            <li key={e.key}>
              <i>
                {e.day.slice(0, 4) === today.slice(0, 4) ? dm(e.day) : dmy(e.day)}
                {e.time ? ' ' + e.time : ''}
              </i>
              <span>{e.text}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="acard__none">Κανένα γεγονός ακόμα.</p>
      )}
    </>
  );
}

/** The buttons; the rare actions are in «Περισσότερα». */
function Actions({ row, onDlg }: Pick<AssetCardProps, 'row' | 'onDlg'>) {
  const a = row.a;
  const back = a.state === 'repair' || a.state === 'immobile';
  const more: MenuItem[] = [
    { label: 'Έγινε συντήρηση…', fn: () => onDlg('maint') },
    { label: a.state === 'writeoff' ? 'Όχι πια προς διαγραφή' : 'Προς διαγραφή…', fn: () => onDlg('writeoff') },
    ...(a.state === 'writeoff'
      ? [{ label: 'Διαγράφηκε οριστικά…', fn: () => onDlg('gone'), tip: 'Φεύγει από το μητρώο (μένει το ιστορικό)' }]
      : []),
  ];
  return (
    <div className="acard__acts">
      <Button size="sm" variant="outline" onClick={() => onDlg('assign')}>
        Χρέωσε σε…
      </Button>
      {a.holder && (
        <Button size="sm" variant="outline" onClick={() => onDlg('free')}>
          Ξεχρέωσε
        </Button>
      )}
      <Button size="sm" variant="outline" onClick={() => onDlg('repair')}>
        {back ? 'Επέστρεψε από επισκευή' : 'Για επισκευή…'}
      </Button>
      <Button size="sm" variant="outline" onClick={() => onDlg('edit')}>
        Άλλαξε
      </Button>
      <MenuBtn size="sm" label="Περισσότερα" items={more} />
    </div>
  );
}

/** The card. */
export function AssetCard(p: AssetCardProps) {
  const { state } = useStore();
  const { row, onClose } = p;
  const a = row.a;
  const h = row.link;
  const sub = [
    row.cat?.name || 'Χωρίς κατηγορία',
    h ? 'κύριο όπλο του ' + holderSaid(state, h).replace(/ \(στέλεχος\)$/, '') : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const title = [a.type, a.no].filter(Boolean).join(' ') || '—';
  return (
    <aside className="acard" aria-label="Καρτέλα" data-asset-card="">
      <div className="acard__head">
        <div>
          <h3 data-tip={title}>{title}</h3>
          <div className="acard__sub">{sub}</div>
        </div>
        <button type="button" className="acard__x" aria-label="Κλείσιμο καρτέλας" data-tip="Κλείσιμο" onClick={onClose}>
          {Icon.x}
        </button>
      </div>
      <State now={p.now} today={p.today} onIn={p.onIn} noDuty={!dutyShows(state.settings).guard} />
      <div className="acard__body">
        <Info {...p} />
        <History row={row} today={p.today} />
      </div>
      <Actions row={row} onDlg={p.onDlg} />
    </aside>
  );
}
