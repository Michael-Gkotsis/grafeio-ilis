// The card of the selected vehicle: tabs «Στοιχεία», «Συντηρήσεις», «Καύσιμα», «Κινήσεις», and the action buttons.
// Purpose: `VehicleCard` shows one vehicle and opens the dialogs of features/asset-edit; «Επανήλθε» and «Σβήσε» run
//   their own command.
// Does NOT: know which dialog is open (the screen does) or change the vehicle in any other way.
// Owner layer: renderer/pages/vehicles. Why: ported from main (screens/vehicles.ts VehicleCard, #348). The history of the
//   vehicle (core/assets assetHistory) is cut into three lists by the kind of event.
// Covering test: test/screens-assets.test.ts, test/vehicles.test.ts.
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import {
  assetHistory,
  EVENT_TXT,
  holderOut,
  holderText,
  STATE_TXT,
  type AssetRow,
} from '../../../../core/assets/assets';
import { driverText, numTxt, unitTxt, vehMaint, vehName } from '../../../../core/assets/vehicles';
import { dmy } from '../../../../core/lib/dates';
import type { Asset, AssetCat, AssetCfg, AssetEvent } from '../../../../core/model/assets';
import { assetRef, useAssetDo } from '../../../features/asset-edit';
import { useStore } from '../../../shared/model';
import { Badge, Button, Tabs } from '../../../shared/ui';
import type { VehicleDialog } from '../model/useVehicles';

/** Props of `VehicleCard`. */
export interface VehicleCardProps {
  row: AssetRow;
  cfg: AssetCfg;
  today: string;
  onDlg: (t: VehicleDialog['t']) => void;
  onGone: () => void;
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
        <b>{holderText(state, a.holder)}</b>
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
      {kv('Παρελκόμενα', a.acc)}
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

/** The tabs «Συντηρήσεις», «Καύσιμα» and «Κινήσεις». */
function EventTab({
  tab,
  hist,
  fuels,
  maints,
  unit,
}: {
  tab: string;
  hist: AssetEvent[];
  fuels: AssetEvent[];
  maints: AssetEvent[];
  unit: string;
}) {
  if (tab === 'maint')
    return (
      <EventList
        events={maints}
        empty="Καμία συντήρηση ακόμα."
        line={(e) => (
          <>
            <b>{dmy(e.date)}</b>
            {e.km != null ? ' στα ' + numTxt(e.km) + ' ' + unit : ''}
            {e.text ? ': ' + e.text : ''}
          </>
        )}
      />
    );
  if (tab === 'fuel') {
    const litres = fuels.reduce((n, e) => n + (e.litres || 0), 0);
    return (
      <div>
        {fuels.length > 0 && (
          <p className="note" style={{ margin: '0 0 6px' }}>
            {fuels.length} γεμίσματα · {numTxt(litres)} λίτρα συνολικά
          </p>
        )}
        <EventList
          events={fuels}
          empty="Κανένα γέμισμα ακόμα."
          line={(e) => (
            <>
              <b>{dmy(e.date)}</b> {numTxt(e.litres || 0)} λίτρα
              {e.km != null ? ' · στα ' + numTxt(e.km) + ' ' + unit : ''}
            </>
          )}
        />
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
          {e.text ? ': ' + e.text : ''}
        </>
      )}
    />
  );
}

/** The card. */
export function VehicleCard({ row, cfg, today, onDlg, onGone }: VehicleCardProps) {
  const { state } = useStore();
  const doIt = useAssetDo();
  const a = row.a;
  const c = row.cat;
  const [tab, setTab] = useState('info');
  const hist = useMemo(() => assetHistory(state.assetLog, row.key), [state.assetLog, row.key]);
  const fuels = hist.filter((e) => e.what === 'fuel');
  const maints = hist.filter((e) => e.what === 'maint');
  const down = a.state === 'repair' || a.state === 'immobile';
  return (
    <aside className="ui-card mit__card veh__card" aria-label="Καρτέλα οχήματος" data-asset-card="">
      <div className="mit__card-head">
        <div>
          <h3>{vehName(a)}</h3>
          <div className="muted">{c?.name || 'Χωρίς κατηγορία'} · Καρτέλα οχήματος</div>
        </div>
        <Button size="sm" variant="outline" onClick={() => onDlg('edit')}>
          Αλλαγή…
        </Button>
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'info', label: 'Στοιχεία' },
          { value: 'maint', label: 'Συντηρήσεις' },
          { value: 'fuel', label: 'Καύσιμα' },
          { value: 'moves', label: 'Κινήσεις' },
        ]}
      />
      <div className="veh__body">
        {tab === 'info' ? (
          <InfoList row={row} today={today} warnDays={cfg.warnDays} fuels={fuels} />
        ) : (
          <EventTab tab={tab} hist={hist} fuels={fuels} maints={maints} unit={unitTxt(c)} />
        )}
      </div>
      <div className="mit__acts">
        <Button size="sm" onClick={() => onDlg('fuel')}>
          + Γέμισμα…
        </Button>
        <Button size="sm" variant="outline" onClick={() => onDlg('km')}>
          + Χιλιόμετρα…
        </Button>
        <Button size="sm" variant="outline" onClick={() => onDlg('maint')}>
          Έγινε συντήρηση…
        </Button>
        {down ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              doIt({ t: 'assetState', ...assetRef(row), state: 'ok', date: today }, vehName(a) + ': επανήλθε')
            }
          >
            Επανήλθε
          </Button>
        ) : (
          <>
            <Button size="sm" variant="outline" onClick={() => onDlg('immobile')}>
              Ακινησία…
            </Button>
            <Button size="sm" variant="outline" onClick={() => onDlg('repair')}>
              Προς επισκευή…
            </Button>
          </>
        )}
        <Button size="sm" variant="outline" onClick={() => onDlg('assign')}>
          Χρέωσε σε…
        </Button>
        <Button size="sm" variant="outline" onClick={() => onDlg('driver')}>
          Οδηγός…
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={async () => {
            if (await doIt({ t: 'deleteAsset', id: row.key }, 'Σβήστηκε το όχημα ' + vehName(a))) onGone();
          }}
          data-tip="Σβήνει το όχημα και το ιστορικό του (αναιρείται με Ctrl+Z)"
        >
          Σβήσε
        </Button>
      </div>
    </aside>
  );
}
