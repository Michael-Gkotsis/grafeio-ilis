// The «Στοιχεία» tab of the soldier sheet.
// Purpose: `InfoTab` lists what the Δυναμολόγιο has for the soldier, with the «Δικαίωμα ΔΝ» switch.
// Does NOT: derive the texts (model/view.ts); the switch writes through the `updatePerson` command.
// Owner layer: renderer/widgets/person-sheet. Why: moved verbatim from screens/people.ts (Phase 5.3c).
// Covering test: test/people.test.ts.
import type { ChangeEvent } from 'react';
import { roomTxt, unitOf, type Person, type Settings } from '../../../../shared/domain';
import { dischargeLabel, essoMonthsOf, isUnit, personDischarge } from '../../../../shared/mode';
import { dutyLimitInfo, type LimitInfo } from '../../../../core/duty/dutyLimit';
import { isEpop, monthTxt, noDutySet, NONE_KEY, skipTxt } from '../../../../shared/rules';
import { HeldBlock } from '../../../entities/asset';
import { NewWeaponButton } from '../../../features/weapon-entry';
import { rkShort } from '../../../entities/person';
import { Writable } from '../../../shared/model';
import { siLine } from '../model/siLine';
import type { PersonSheetModel } from '../model/usePersonSheet';
import type { PersonSheetView } from '../model/view';

/** Unit mode: the «Απόλυση περίπου» row (month and year), from the ΕΣΣΟ and the service time; else nothing. */
function dischargeRow(settings: Settings, p: Person) {
  const d = isUnit(settings) ? personDischarge(p, essoMonthsOf(settings)) : null;
  if (!d) return null;
  return (
    <>
      <dt>Απόλυση περίπου</dt>
      <dd>
        {dischargeLabel(d)}{' '}
        <span className="muted" style={{ fontSize: '12px' }}>
          ({p.serve === 9 ? '9' : '12'} μήνες θητεία)
        </span>
      </dd>
    </>
  );
}

/** The «Όριο υπηρεσιών» row (Michael 24/11): the count against the limit; red-when over it. */
function limitRow(lim: LimitInfo | null) {
  if (!lim) return null;
  return (
    <>
      <dt>Όριο υπηρεσιών</dt>
      <dd>
        <span className={lim.over ? 'lim is-over' : 'lim'}>
          {lim.txt}
          {lim.per === 'month' ? ' τον μήνα' : ''}
        </span>{' '}
        <span className="muted" style={{ fontSize: '12px' }}>
          ({lim.own ? 'δικό του όριο' : 'από τους κανόνες υπηρεσιών'}
          {lim.over ? ' · πάνω από το όριο' : ''})
        </span>
      </dd>
    </>
  );
}

/** The switch «Καμία υπηρεσία» of the soldier: one press = one `setCap` command = one undo. */
function noDutyRow({ state, run, toast, ...m }: PersonSheetModel) {
  const p = m.p!;
  const on = noDutySet(state, p.id);
  return (
    <>
      <dt>Καμία υπηρεσία</dt>
      <dd>
        <label className="kv__check">
          <Writable>
            <input
              type="checkbox"
              className="ui-check"
              checked={on}
              onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                const on = e.target.checked;
                if (await run({ t: 'setCap', pid: p.id, key: NONE_KEY, v: on ? 'off' : 'clear' }, false))
                  toast({ text: rkShort(p) + (on ? ': καμία υπηρεσία' : ': κάνει ξανά υπηρεσίες') });
              }}
            />
          </Writable>
          <span>{on ? 'Ναι' : 'Όχι'}</span>
        </label>
        <span className="muted" style={{ fontSize: '12px' }}>
          {' '}
          Ναι = η συμπλήρωση δεν τον βάζει σε καμία υπηρεσία
        </span>
      </dd>
      {groupSkipRow(p, m.today)}
    </>
  );
}

/** The group exceptions of the soldier that are on or still to come (PR 2.4): «Χωρίς υπηρεσία ως dd/mm», «Χωρίς ένοπλη ως dd/mm». */
function groupSkipRow(p: PersonSheetModel['p'], today: string) {
  const ks = (p?.skips || []).filter((k) => (k.grp || k.armed) && k.to >= today);
  if (!ks.length) return null;
  return (
    <>
      <dt>Εξαίρεση</dt>
      <dd>{ks.map((k) => skipTxt(k)).join(' · ')}</dd>
    </>
  );
}

/** The switch «Δικαίωμα ΔΝ»: one press = one `updatePerson`; a read-only office sees only «Ναι»/«Όχι». */
function dnRow({ run, toast, ...m }: PersonSheetModel) {
  const p = m.p!;
  return (
    <>
      <dt>Δικαίωμα ΔΝ</dt>
      <dd>
        <label className="kv__check">
          <Writable>
            <input
              type="checkbox"
              className="ui-check"
              checked={!!p.dn}
              onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                const dn = e.target.checked;
                if (await run({ t: 'updatePerson', person: { ...p, dn } }, false))
                  toast({ text: rkShort(p) + (dn ? ' έχει δικαίωμα ΔΝ' : ' δεν έχει δικαίωμα ΔΝ') });
              }}
            />
          </Writable>
          <span>{p.dn ? 'Ναι' : 'Όχι'}</span>
        </label>
      </dd>
    </>
  );
}

/** The tab: a plain function the sheet calls, not a component (so it adds no render of its own). */
export function infoTab(m: PersonSheetModel, view: PersonSheetView) {
  const { state, today } = m;
  const p = m.p!;
  const { lists, si } = view;
  return (
    <dl className="kv">
      <dt>Βαθμός</dt>
      <dd>{p.rank || '—'}</dd>
      <dt>Προέλευση</dt>
      <dd>{p.origin || '—'}</dd>
      <dt>Ο/Σ</dt>
      <dd>{p.spec || '—'}</dd>
      <dt>Επίθετο</dt>
      <dd>{p.last || '—'}</dd>
      <dt>Όνομα</dt>
      <dd>{p.first || '—'}</dd>
      <dt>Πατρώνυμο</dt>
      <dd>{p.father || '—'}</dd>
      <dt>ΑΣΜ</dt>
      <dd className="num">{p.asm || '—'}</dd>
      <dt>Τηλέφωνο</dt>
      <dd className="num">{p.phone || '—'}</dd>
      <dt>Θάλαμος</dt>
      <dd>
        {roomTxt(p)}{' '}
        <span className="muted" style={{ fontSize: '12px' }}>
          ({unitOf(p, state.settings)})
        </span>
      </dd>
      <dt>Πόστο</dt>
      <dd>{p.post || '—'}</dd>
      <dt>Ρόλος</dt>
      <dd>{p.role || '—'}</dd>
      <dt>
        <abbr data-tip="Σωματική ικανότητα (από το Δυναμολόγιο)">Σ.Ι.</abbr>
      </dt>
      <dd>{siLine(si)}</dd>
      {isEpop(p, lists) && (
        <>
          <dt>Υπηρεσίες τον μήνα</dt>
          <dd>
            {monthTxt(state, today, p, true)}{' '}
            <span className="muted" style={{ fontSize: '12px' }}>
              (ΕΠΟΠ/ΟΒΑ: μόνο με το χέρι)
            </span>
          </dd>
        </>
      )}
      {limitRow(dutyLimitInfo(state, today, p))}
      {noDutyRow(m)}
      {dnRow(m)}
      {p.notes && (
        <>
          <dt>Σημ. Δυναμολογίου</dt>
          <dd>{p.notes}</dd>
        </>
      )}
      <HeldBlock pid={p.id} />
      {p.active && !p.weapon && (
        <>
          <dt>Όπλο</dt>
          <dd>
            <NewWeaponButton pid={p.id} />
          </dd>
        </>
      )}
      {dischargeRow(state.settings, p)}
    </dl>
  );
}
