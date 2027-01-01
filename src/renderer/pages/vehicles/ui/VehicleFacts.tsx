// The body of the card of a vehicle: the coloured state line, the data and «Τελευταία».
// Purpose: `StateLine` says why the vehicle is out or due and offers the one press that answers it; `Facts` lists the
//   maintenance, the readings, the driver and the holder; `Latest` lists the events, newest first.
// Does NOT: open a dialog by itself (the card passes `onDlg`) or decide when a vehicle is due (core/assets).
// Owner layer: renderer/pages/vehicles. Why: new look: the three tabs of the card are one page that scrolls.
// Covering test: test/oximata-redesign.test.ts.
import { Fragment, useState, type ReactNode } from 'react';
import { holderOut, STATE_TXT, type AssetRow } from '../../../../core/assets/assets';
import { proposedNext } from '../../../../core/assets/vehicleDue';
import { driverText, numTxt, vehName } from '../../../../core/assets/vehicles';
import { dmy } from '../../../../core/lib/dates';
import type { AssetEvent } from '../../../../core/model/assets';
import { accsOf, assetRef, holderSaid, useAssetDo } from '../../../features/asset-edit';
import { useStore } from '../../../shared/model';
import { Badge, Button } from '../../../shared/ui';
import type { VehicleDialog } from '../model/useVehicles';
import { eventLine, maintLine, putLabel, shortDay, sinceOf, stateWord } from '../model/words';

/** «Τελευταία» draws this many events until «Όλα». */
const EVENTS = 20;

interface Props {
  row: AssetRow;
  today: string;
  warnDays: number;
  hist: AssetEvent[];
  onDlg: (t: VehicleDialog['t']) => void;
}

/** The coloured line: out of use (with «Επανήλθε») or maintenance due (with «Έγινε συντήρηση…»); else nothing. */
export function StateLine({ row, today, warnDays, hist, onDlg }: Props) {
  const doIt = useAssetDo();
  const a = row.a;
  if (a.state !== 'ok') {
    const since = sinceOf(a, hist);
    const why = [a.why, since && 'από ' + shortDay(since, today)].filter(Boolean).join(', ');
    const down = a.state !== 'writeoff';
    return (
      <div className="vcard__state is-bad">
        <div>
          <b>{STATE_TXT[a.state]}</b>
          {why && <div>{why}</div>}
        </div>
        {down && (
          <Button
            size="sm"
            onClick={() =>
              doIt({ t: 'assetState', ...assetRef(row), state: 'ok', date: today }, vehName(a) + ': επανήλθε')
            }
          >
            Επανήλθε
          </Button>
        )}
      </div>
    );
  }
  const m = maintLine(a, row.cat, today, warnDays);
  if (m.st !== 'soon' && m.st !== 'overdue') return null;
  return (
    <div className={'vcard__state is-' + m.tone}>
      <div>
        <b>{m.st === 'overdue' ? 'Καθυστέρηση συντήρησης' : 'Συντήρηση'}</b>
        <div>{m.text}</div>
      </div>
      <Button size="sm" onClick={() => onDlg('maint')}>
        Έγινε συντήρηση…
      </Button>
    </div>
  );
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

/** The next maintenance, or the offer to store the one that follows from the last («Βάλε 14/04», one undo). */
function NextRow({ row, today, warnDays }: Pick<Props, 'row' | 'today' | 'warnDays'>) {
  const doIt = useAssetDo();
  const a = row.a;
  const m = maintLine(a, row.cat, today, warnDays);
  if (m.text) {
    return (
      <>
        <dt>Συντήρηση</dt>
        <dd className={'vcard__due is-' + m.tone} data-tip={m.both ? 'Όποιο έρθει πρώτο' : undefined}>
          {m.text}
        </dd>
      </>
    );
  }
  const p = proposedNext(a, row.cat);
  if (p.next === undefined && p.nextKm === undefined) return null;
  const label = putLabel(p, row.cat, today);
  const put = () =>
    doIt(
      { t: 'saveAsset', asset: { ...a, maint: { ...a.maint, ...p } }, date: today },
      'Επόμενη συντήρηση ' + vehName(a) + ': ' + (p.next ? dmy(p.next) : numTxt(p.nextKm!)),
    );
  return (
    <>
      <dt>Συντήρηση</dt>
      <dd>
        Δεν έχει επόμενη συντήρηση
        <br />
        <Button size="sm" variant="outline" onClick={put}>
          {label}
        </Button>
      </dd>
    </>
  );
}

/** The data of the vehicle; a field with no value does not show. */
export function Facts({ row, today, warnDays }: Pick<Props, 'row' | 'today' | 'warnDays'>) {
  const { state } = useStore();
  const a = row.a;
  const c = row.cat;
  const lastMaint = [a.maint?.last ? dmy(a.maint.last) : '', a.maint?.lastKm != null ? numTxt(a.maint.lastKm) : '']
    .filter(Boolean)
    .join(' στα ');
  const accs = accsOf(a);
  return (
    <dl className="vcard__kv">
      <NextRow row={row} today={today} warnDays={warnDays} />
      {kv('Τελευταία συντήρηση', lastMaint)}
      {kv(
        c?.hours ? 'Ώρες κινητήρα' : 'Χιλιόμετρα',
        a.km != null && (
          <>
            <b>{numTxt(a.km)}</b>
            {a.kmOn && ', στις ' + shortDay(a.kmOn, today)}
          </>
        ),
      )}
      {kv(
        'Οδηγός',
        a.driver && (
          <>
            <b>{driverText(state, a.driver)}</b>
            <Out show={holderOut(state, a.driver)} />
          </>
        ),
      )}
      <dt>Χρεωμένο σε</dt>
      <dd>
        {holderSaid(state, a.holder)}
        <Out show={holderOut(state, a.holder)} />
      </dd>
      {a.state === 'ok' && kv('Κατάσταση', stateWord(a, state.assetLog, today).text)}
      {(c?.fields || []).map((f) => kv(f.name, a.extra?.[f.id]))}
      {kv('Παρελκόμενα', accs.map((x) => (x.qty > 1 ? x.name + ' ×' + x.qty : x.name)).join(' · '))}
      {kv('Παρατηρήσεις', a.note)}
    </dl>
  );
}

/** «Τελευταία»: fill-ups, readings, maintenance and state changes, newest first; the litres of all fill-ups above. */
export function Latest({ row, hist }: Pick<Props, 'row' | 'hist'>) {
  const [all, setAll] = useState(false);
  const fuels = hist.filter((e) => e.what === 'fuel');
  const litres = fuels.reduce((n, e) => n + (e.litres || 0), 0);
  const shown = all ? hist : hist.slice(0, EVENTS);
  return (
    <section className="vcard__last">
      <h4>Τελευταία</h4>
      {fuels.length > 0 && (
        <p className="vcard__fuel">
          {fuels.length + (fuels.length === 1 ? ' γέμισμα · ' : ' γεμίσματα · ') + numTxt(litres) + ' λίτρα συνολικά'}
        </p>
      )}
      {!hist.length && <p className="vcard__fuel">Καμία κίνηση ακόμα.</p>}
      <ul>
        {shown.map((e) => (
          <li key={e.id}>
            <time>{dmy(e.date)}</time>
            <span>{eventLine(e, row.cat)}</span>
          </li>
        ))}
      </ul>
      {hist.length > shown.length && (
        <Button variant="link" size="sm" onClick={() => setAll(true)}>
          Όλα ({hist.length})
        </Button>
      )}
    </section>
  );
}
