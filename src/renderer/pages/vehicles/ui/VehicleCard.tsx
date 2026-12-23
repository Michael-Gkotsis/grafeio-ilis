// The side card (420 px) of the selected vehicle: data, fuel and readings, history, and the actions.
// Purpose: `VehicleCard` shows one vehicle in three tabs (Στοιχεία / Καύσιμα-Χιλιόμετρα / Ιστορικό), four buttons and the
//   menu «Περισσότερα ▾»; it opens the dialogs of features/asset-edit; «Επανήλθε» and «Σβήσε» run their own command. ↑/↓ moves
//   to the next vehicle.
// Does NOT: know which dialog is open (the screen does) or change the vehicle in any other way.
// Owner layer: renderer/pages/vehicles. Why: ported from main (screens/vehicles.ts VehicleCard, #348, redesign #383, Michael
//   24/11). The history of the vehicle (core/assets assetHistory) is cut into the readings (fuel and km) and the rest.
// Covering test: test/oximata-redesign.test.ts, test/screens-assets.test.ts, test/vehicles.test.ts.
import { Fragment, useMemo, type ReactNode } from 'react';
import { assetHistory, EVENT_TXT, holderOut, STATE_TXT, type AssetRow } from '../../../../core/assets/assets';
import { driverText, numTxt, unitTxt, vehMaint, vehName } from '../../../../core/assets/vehicles';
import { dmy } from '../../../../core/lib/dates';
import type { Asset, AssetCat, AssetCfg, AssetEvent } from '../../../../core/model/assets';
import { accsOf, assetRef, useAssetDo } from '../../../features/asset-edit';
import { cx } from '../../../shared/lib/cx';
import { useStore } from '../../../shared/model';
import { Badge, Button, Icon } from '../../../shared/ui';
import { MenuBtn, type MenuItem } from '../../../widgets/registry-kit';
import type { VehicleDialog, VehicleTab } from '../model/useVehicles';
import { holderSaid } from '../../../features/asset-edit';

/** Props of `VehicleCard`. */
export interface VehicleCardProps {
  row: AssetRow;
  cfg: AssetCfg;
  today: string;
  tab: VehicleTab;
  setTab: (t: VehicleTab) => void;
  /** Place of the vehicle in the list (0-based) and the length of the list, for «3/20». */
  at: number;
  n: number;
  onDlg: (t: VehicleDialog['t']) => void;
  onGone: () => void;
  onClose: () => void;
  /** Drawn in the side panel of the frame «Ανά τύπο»: no «3/20», the wrapper is the sticky part. */
  inPanel?: boolean;
}

const kv = (k: string, v: ReactNode) =>
  v ? (
    <Fragment key={k}>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </Fragment>
  ) : null;

const Out = ({ show }: { show: boolean }) =>
  show ? (
    <>
      {' '}
      <Badge tone="warn">εκτός δύναμης</Badge>
    </>
  ) : null;

/** The text of the next maintenance: a date, a reading, or both. */
const nextText = (a: Asset, c: AssetCat | undefined): string =>
  [
    a.maint?.next ? dmy(a.maint.next) : '',
    a.maint?.nextKm != null ? 'στα ' + numTxt(a.maint.nextKm) + (c?.hours ? ' ώρ.' : '') : '',
  ]
    .filter(Boolean)
    .join(' ή ');

/** The tab «Στοιχεία». */
function InfoList({
  row,
  today,
  warnDays,
  fuels,
}: {
  row: AssetRow;
  today: string;
  warnDays: number;
  fuels: AssetEvent[];
}) {
  const { state } = useStore();
  const a = row.a;
  const c = row.cat;
  const m = vehMaint(a, c, today, warnDays);
  const lastFuel = fuels[0];
  const accs = accsOf(a);
  const nextTxt = nextText(a, c);
  const lastMaint = [a.maint?.last ? dmy(a.maint.last) : '', a.maint?.lastKm != null ? numTxt(a.maint.lastKm) : '']
    .filter(Boolean)
    .join(' στα ');
  const late =
    m.st === 'overdue'
      ? 'καθυστέρηση'
      : m.by === 'km'
        ? 'σε ' + numTxt(m.kmLeft!) + ' ' + unitTxt(c)
        : m.days === 0
          ? 'σήμερα'
          : 'σε ' + m.days + ' μέρες';
  return (
    <dl className="kv mit__kv">
      <dt>Χρεωμένο σε</dt>
      <dd>
        <b>{holderSaid(state, a.holder)}</b>
        <Out show={holderOut(state, a.holder)} />
      </dd>
      <dt>Οδηγός</dt>
      <dd>
        {a.driver ? (
          <>
            <b>{driverText(state, a.driver)}</b>
            <Out show={holderOut(state, a.driver)} />
          </>
        ) : (
          '—'
        )}
      </dd>
      <dt>{c?.hours ? 'Ώρες κινητήρα' : 'Χιλιόμετρα'}</dt>
      <dd>
        {a.km != null ? (
          <>
            <b>{numTxt(a.km)}</b>
            {a.kmOn ? (
              <>
                {' '}
                <small className="muted">στις {dmy(a.kmOn).slice(0, 5)}</small>
              </>
            ) : (
              ''
            )}
          </>
        ) : (
          '—'
        )}
      </dd>
      {lastMaint && (
        <>
          <dt>Τελευταία συντήρηση</dt>
          <dd>{lastMaint}</dd>
        </>
      )}
      {nextTxt && (
        <>
          <dt>Επόμενη συντήρηση</dt>
          <dd>
            <b>{nextTxt}</b>
            {m.st === 'soon' || m.st === 'overdue' ? (
              <>
                {' '}
                <Badge tone={m.st === 'overdue' ? 'bad' : 'warn'}>{late}</Badge>
              </>
            ) : (
              ''
            )}{' '}
            <small className="muted">όποιο έρθει πρώτο</small>
          </dd>
        </>
      )}
      {kv(
        'Ρεζερβουάρ',
        lastFuel
          ? 'τελευταίο γέμισμα ' +
              dmy(lastFuel.date).slice(0, 5) +
              ' · ' +
              numTxt(lastFuel.litres || 0) +
              ' λίτρα' +
              (lastFuel.km != null ? ' στα ' + numTxt(lastFuel.km) : '')
          : '',
      )}
      {(c?.fields || []).map((f) => kv(f.name, a.extra?.[f.id]))}
      {kv('Παρελκόμενα', accs.length ? accs.map((x) => (x.qty > 1 ? x.name + ' ×' + x.qty : x.name)).join(' · ') : '')}
      {kv('Παρατηρήσεις', a.note)}
      <dt>Κατάσταση</dt>
      <dd>
        <b>{STATE_TXT[a.state]}</b>
        {a.why ? ' · ' + a.why : ''}
      </dd>
    </dl>
  );
}

/** One list of events (or its empty text). */
function EventList({
  events,
  empty,
  line,
}: {
  events: AssetEvent[];
  empty: string;
  line: (e: AssetEvent) => ReactNode;
}) {
  if (!events.length) return <p className="muted">{empty}</p>;
  return (
    <ul className="mit__hist">
      {events.map((e) => (
        <li key={e.id}>{line(e)}</li>
      ))}
    </ul>
  );
}

/** The line of a reading (fuel stop or km reading). */
const readLine = (e: AssetEvent, unit: string): ReactNode => (
  <>
    <b>{dmy(e.date)}</b>{' '}
    {e.what === 'fuel'
      ? numTxt(e.litres || 0) + ' λίτρα' + (e.km != null ? ' · στα ' + numTxt(e.km) + ' ' + unit : '')
      : 'ένδειξη ' + (e.km != null ? numTxt(e.km) + ' ' + unit : '')}
  </>
);

/** The tabs «Καύσιμα / Χιλιόμετρα» and «Ιστορικό». */
function EventTab({
  tab,
  hist,
  reads,
  unit,
}: {
  tab: VehicleTab;
  hist: AssetEvent[];
  reads: AssetEvent[];
  unit: string;
}) {
  if (tab === 'fuel') {
    const fuels = reads.filter((e) => e.what === 'fuel');
    const litres = fuels.reduce((n, e) => n + (e.litres || 0), 0);
    return (
      <div>
        {reads.length > 0 && (
          <p className="note" style={{ margin: '0 0 6px' }}>
            {fuels.length} γεμίσματα · {numTxt(litres)} λίτρα συνολικά
          </p>
        )}
        <EventList events={reads} empty="Κανένα γέμισμα ή ένδειξη ακόμα." line={(e) => readLine(e, unit)} />
      </div>
    );
  }
  return (
    <EventList
      events={hist}
      empty="Καμία κίνηση ακόμα."
      line={(e) => (
        <>
          <b>{dmy(e.date)}</b> {EVENT_TXT[e.what]}
          {e.what === 'maint' && e.km != null ? ' στα ' + numTxt(e.km) + ' ' + unit : ''}
          {e.text ? ': ' + e.text : ''}
        </>
      )}
    />
  );
}

/** The buttons: the four main ones and the menu «Περισσότερα ▾». */
function Actions({ row, today, onDlg, onGone }: Pick<VehicleCardProps, 'row' | 'today' | 'onDlg' | 'onGone'>) {
  const doIt = useAssetDo();
  const a = row.a;
  const down = a.state === 'repair' || a.state === 'immobile';
  const more: MenuItem[] = [
    ...(down
      ? [
          {
            label: 'Επανήλθε',
            fn: () => {
              doIt({ t: 'assetState', ...assetRef(row), state: 'ok', date: today }, vehName(a) + ': επανήλθε');
            },
          },
        ]
      : [
          { label: 'Ακινησία…', fn: () => onDlg('immobile') },
          { label: 'Προς επισκευή…', fn: () => onDlg('repair') },
        ]),
    { label: 'Οδηγός…', fn: () => onDlg('driver') },
    { label: 'Χρέωσε σε…', fn: () => onDlg('assign') },
    { sep: true },
    {
      label: 'Σβήσε το όχημα',
      fn: async () => {
        if (await doIt({ t: 'deleteAsset', id: row.key }, 'Σβήστηκε το όχημα ' + vehName(a))) onGone();
      },
      tip: 'Σβήνει το όχημα και το ιστορικό του (αναιρείται με Ctrl+Z)',
    },
  ];
  return (
    <div className="op__acts">
      <Button size="sm" onClick={() => onDlg('fuel')}>
        + Γέμισμα…
      </Button>
      <Button size="sm" variant="outline" onClick={() => onDlg('km')}>
        {'+ ' + (row.cat?.hours ? 'Ώρες' : 'Χιλιόμετρα') + '…'}
      </Button>
      <Button size="sm" variant="outline" onClick={() => onDlg('maint')}>
        Έγινε συντήρηση…
      </Button>
      <Button size="sm" variant="outline" onClick={() => onDlg('edit')}>
        Άλλαξε
      </Button>
      <MenuBtn size="sm" label="Περισσότερα" items={more} />
    </div>
  );
}

/** The card. */
export function VehicleCard({
  row,
  cfg,
  today,
  tab,
  setTab,
  at,
  n,
  onDlg,
  onGone,
  onClose,
  inPanel,
}: VehicleCardProps) {
  const { state } = useStore();
  const a = row.a;
  const c = row.cat;
  const hist = useMemo(() => assetHistory(state.assetLog, row.key), [state.assetLog, row.key]);
  const reads = hist.filter((e) => e.what === 'fuel' || e.what === 'km');
  const tabs: [VehicleTab, string][] = [
    ['info', 'Στοιχεία'],
    ['fuel', 'Καύσιμα / ' + (c?.hours ? 'Ώρες' : 'Χιλιόμετρα') + ' (' + reads.length + ')'],
    ['hist', 'Ιστορικό (' + hist.length + ')'],
  ];
  return (
    <aside
      className={cx('ui-card op__card', inPanel && 'op__card--panel')}
      aria-label="Καρτέλα οχήματος"
      data-asset-card=""
    >
      <div className="op__card-head">
        <div>
          <h3>{vehName(a) || '—'}</h3>
          <div className="muted">
            {c?.name || 'Χωρίς κατηγορία'}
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
        {tabs.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
      </div>
      <div className="op__pbody">
        {tab === 'info' ? (
          <InfoList row={row} today={today} warnDays={cfg.warnDays} fuels={reads.filter((e) => e.what === 'fuel')} />
        ) : (
          <EventTab tab={tab} hist={hist} reads={reads} unit={unitTxt(c)} />
        )}
      </div>
      <Actions row={row} today={today} onDlg={onDlg} onGone={onGone} />
    </aside>
  );
}
