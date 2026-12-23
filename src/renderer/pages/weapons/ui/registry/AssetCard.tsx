// The side card (420 px) of the selected item of the register: data, usual accessories, history and the actions.
// Purpose: `AssetCard` shows one weapon or item of material in three tabs (Στοιχεία / Παρελκόμενα / Ιστορικό), one main
//   action, «Άλλαξε» and the menu «Περισσότερα ▾» (repair, write-off, delete for good); ↑/↓ moves to the next item.
// Does NOT: write anything itself (the dialogs of features/asset-edit do) or know which dialog is open.
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/assets.ts AssetCard, #346, redesign #382, Michael
//   24/11). The history is the log of the item, newest first.
// Covering test: test/screens-assets.test.ts, test/oplismos-redesign.test.ts.
import { Fragment, useMemo, type ReactNode } from 'react';
import {
  assetHistory,
  EVENT_TXT,
  holderOut,
  maintState,
  maintTxt,
  rowPlace,
  sameNo,
  STATE_TXT,
  type AssetRow,
} from '../../../../../core/assets/assets';
import { dmy } from '../../../../../core/lib/dates';
import { cx } from '../../../../shared/lib/cx';
import type { AssetCfg } from '../../../../../core/model/assets';
import { accsOf } from '../../../../features/asset-edit';
import { useStore } from '../../../../shared/model';
import { Alert, Badge, Button, Icon } from '../../../../shared/ui';
import type { RegistryDialog } from '../../model/useRegistry';
import { MenuBtn, type MenuItem } from '../../../../widgets/registry-kit';
import { holderSaid } from '../../../../features/asset-edit';

/** Which tab of the card is open. */
export type CardTab = 'info' | 'acc' | 'hist';

/** Props of `AssetCard`. */
export interface AssetCardProps {
  row: AssetRow;
  all: AssetRow[];
  cfg: AssetCfg;
  today: string;
  tab: CardTab;
  setTab: (t: CardTab) => void;
  /** Place of the row in the list (0-based) and the length of the list, for «3/20». */
  at: number;
  n: number;
  onDlg: (t: RegistryDialog['t']) => void;
  onClose: () => void;
  /** In the frame «Ανά τύπο» the card fills the panel: no own sticky place, no «3/20» (the list is in groups). */
  inPanel?: boolean;
}

/** One «name / value» pair; nothing when the value is empty. */
const kv = (k: string, v: ReactNode) =>
  v ? (
    <Fragment key={k}>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </Fragment>
  ) : null;

/** The holder without the kind in brackets: «ΛΧΙΑΣ ΠΑΠΑΣ», not «ΛΧΙΑΣ ΠΑΠΑΣ (στέλεχος)». */
const holderShort = (state: Parameters<typeof holderSaid>[0], h?: Parameters<typeof holderSaid>[1]) =>
  holderSaid(state, h).replace(/ \((στέλεχος|άλλη μονάδα|φυσικό πρόσωπο)\)$/, '');

/** The «Στοιχεία» tab. */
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
      <dl className="kv mit__kv">
        <dt>Χρεωμένο σε</dt>
        <dd>
          <b>{holderSaid(state, a.holder)}</b>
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
        {kv('Ποσότητα', (a.qty || 0) > 1 || !weapon ? a.qty || 1 : '')}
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
        {kv(
          'Παρελκόμενα',
          accs.length ? accs.map((x) => (x.qty > 1 ? x.name + ' ×' + x.qty : x.name)).join(' · ') : '',
        )}
        {kv('Θέση στο αρχείο μονάδας', a.fileWord)}
        {kv('Παρατηρήσεις', a.note)}
      </dl>
    </>
  );
}

/** The «Παρελκόμενα» and «Ιστορικό» tabs. */
function Lists({ row, tab }: { row: AssetRow; tab: CardTab }) {
  const { state } = useStore();
  const hist = useMemo(() => assetHistory(state.assetLog, row.key), [state.assetLog, row.key]);
  const accs = accsOf(row.a);
  if (tab === 'acc')
    return accs.length ? (
      <ul className="op__accs">
        {accs.map((x) => (
          <li key={x.name}>
            <span>{x.name}</span>
            <b>×{x.qty}</b>
          </li>
        ))}
      </ul>
    ) : (
      <p className="muted">Κανένα παρελκόμενο. Πρόσθεσέ τα από το «Άλλαξε».</p>
    );
  return hist.length ? (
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
  );
}

/** The buttons: one main action (maintenance for a weapon, charge for material), the others in the menu. */
function Actions({ row, onDlg }: Pick<AssetCardProps, 'row' | 'onDlg'>) {
  const a = row.a;
  const weapon = row.cat ? row.cat.kind === 'weapon' : true;
  const back = a.state === 'repair' || a.state === 'immobile';
  const repairItem = { label: back ? 'Επέστρεψε από επισκευή' : 'Προς επισκευή…', fn: () => onDlg('repair') };
  const more: MenuItem[] = [
    // a weapon has «Για επισκευή» as a button (PR 2.33), so the menu starts with the write-off
    ...(weapon ? [] : [repairItem]),
    { label: a.state === 'writeoff' ? 'Όχι πια προς διαγραφή' : 'Προς διαγραφή…', fn: () => onDlg('writeoff') },
    ...(a.state === 'writeoff'
      ? [{ label: 'Διαγράφηκε οριστικά…', fn: () => onDlg('gone'), tip: 'Φεύγει από το μητρώο (μένει το ιστορικό)' }]
      : []),
  ];
  const maint = (
    <Button size="sm" variant={weapon ? undefined : 'outline'} onClick={() => onDlg('maint')}>
      Έγινε συντήρηση…
    </Button>
  );
  const assign = (
    <Button size="sm" variant={weapon ? 'outline' : undefined} onClick={() => onDlg('assign')}>
      Χρέωσε σε…
    </Button>
  );
  return (
    <div className="op__acts">
      {weapon ? maint : assign}
      {weapon ? assign : maint}
      {weapon && a.holder && (
        <Button size="sm" variant="outline" onClick={() => onDlg('free')}>
          Ξεχρέωσε
        </Button>
      )}
      {weapon && (
        <Button size="sm" variant="outline" onClick={() => onDlg('repair')}>
          {back ? 'Επέστρεψε από επισκευή' : 'Για επισκευή…'}
        </Button>
      )}
      <Button size="sm" variant="outline" onClick={() => onDlg('edit')}>
        Άλλαξε
      </Button>
      <MenuBtn size="sm" label="Περισσότερα" items={more} />
    </div>
  );
}

const TABS: [CardTab, string][] = [
  ['info', 'Στοιχεία'],
  ['acc', 'Παρελκόμενα'],
  ['hist', 'Ιστορικό'],
];

/** The card. */
export function AssetCard(p: AssetCardProps) {
  const { state } = useStore();
  const { row, tab, setTab, at, n, onClose, inPanel } = p;
  const a = row.a;
  const hist = useMemo(() => assetHistory(state.assetLog, row.key), [state.assetLog, row.key]);
  const accN = accsOf(a).length;
  const sub = [row.cat?.name || 'Χωρίς κατηγορία', row.link ? 'κύριο όπλο του ' + holderShort(state, row.link) : '']
    .filter(Boolean)
    .join(' · ');
  const count = (k: CardTab) => (k === 'acc' ? ' (' + accN + ')' : k === 'hist' ? ' (' + hist.length + ')' : '');
  return (
    <aside className={cx('ui-card op__card', inPanel && 'op__card--panel')} aria-label="Καρτέλα" data-asset-card="">
      <div className="op__card-head">
        <div>
          <h3>{[a.type, a.no].filter(Boolean).join(' ') || '—'}</h3>
          <div className="muted">
            {sub}
            {!inPanel && (
              <>
                {' · '}
                <span data-tip="Με τα βέλη ↑/↓ πας στο προηγούμενο ή στο επόμενο">
                  ↑/↓ {at + 1}/{n}
                </span>
              </>
            )}
          </div>
        </div>
        <button type="button" className="op__x" aria-label="Κλείσιμο καρτέλας" data-tip="Κλείσιμο" onClick={onClose}>
          {Icon.x}
        </button>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: frozen DOM, the tab strip of the app (role=tablist) */}
      <div className="ui-tabs op__ptabs" role="tablist">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {l + count(k)}
          </button>
        ))}
      </div>
      <div className="op__pbody">{tab === 'info' ? <Info {...p} /> : <Lists row={row} tab={tab} />}</div>
      <Actions row={row} onDlg={p.onDlg} />
    </aside>
  );
}
