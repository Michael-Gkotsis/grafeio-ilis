// The «Καταστάσεις» tab of the cadre sheet.
// Purpose: `AbsTab` shows today's state, the current and coming statuses (change / delete), the past ones, the month counter
//   and the days with 2 duties («Μετρά για 1/2», main #414).
// Does NOT: write anything itself (model/actions.ts) or open the dialogs (it asks the sheet through `setStFor`).
// Owner layer: renderer/widgets/cadre-sheet. Why: moved verbatim from screens/cadre.ts (Phase 5.3c).
// Covering test: test/cadre.test.ts.
import { GROUP_NAME, cadreStatusOf, cadreStateOn, colShort } from '../../../../shared/cadre';
import { daysBetween, dm, dow } from '../../../../shared/dates';
import { rangeTxt } from '../../../../shared/cadrePlan';
import type { Cadre, CadreAbs } from '../../../../shared/domain';
import { HK } from '../../../../shared/unit';
import { CADRE_TONE, absRange, cadreStatusBadge } from '../../../entities/person';
import { Writable } from '../../../shared/model';
import { Badge, Button } from '../../../shared/ui';
import { OnceToggle } from '../../../features/duty-once';
import { onceKeyOfCadre } from '../../../../core/duty/dutyOnce';
import { fnShown } from '../../../shared/lib/functions';
import { deleteAbs, deleteNoDuty } from '../model/actions';
import type { CadreSheetModel } from '../model/useCadreSheet';
import type { CadreSheetView } from '../model/view';

/** «7 μέρες, χρεώνονται 5» of a leave with days that are not charged. */
function charged(m: CadreSheetModel, a: CadreAbs) {
  if (!a.free || m.state.settings.cadreLeave?.count === 'working') return null;
  const n = daysBetween(a.from, a.to);
  return <span> · {(n === 1 ? '1 μέρα' : n + ' μέρες') + ', χρεώνονται ' + Math.max(0, n - a.free)}</span>;
}

/** One status line, with «Αλλαγή» (only for the current and coming ones) and «Διαγραφή». */
function absLine(m: CadreSheetModel, lists: CadreSheetView['lists'], a: CadreAbs, edit: boolean) {
  const st = cadreStatusOf(a, lists);
  const hkai = fnShown(m.state.settings, 'hkai');
  return (
    <li key={a.id}>
      <div>
        <Badge tone={CADRE_TONE[st.group]}>{st.label}</Badge>{' '}
        {a.pun?.kind && <b>{a.pun.kind} </b>}
        <b>
          {dow(a.from)} {absRange(a)}
        </b>
        {charged(m, a)}
        {hkai ? (
          <small>
            {st.group === 'list'
              ? 'Δεν μετρά στην ' + HK()
              : GROUP_NAME[st.group] + ', στήλη «' + colShort(st.col, lists) + '»'}
            {a.note ? ' · ' + a.note : ''}
          </small>
        ) : (
          <small>{[st.group !== 'list' && GROUP_NAME[st.group], a.note].filter(Boolean).join(' · ')}</small>
        )}
      </div>
      {/* «Αλλαγή» and «Σβήσε» write: none in a read-only office (Office levels 1.7) */}
      <Writable>
        {edit && (
          <Button size="sm" variant="ghost" onClick={() => m.setStFor({ abs: a })}>
            Αλλαγή
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => deleteAbs(m, a)}>
          Σβήσε
        </Button>
      </Writable>
    </li>
  );
}

/** The days he asked for no duty: notes for the schedule only. */
function noDutyField(m: CadreSheetModel, noDuty: CadreSheetView['noDuty'], hkai: boolean) {
  return (
    <div className="field" data-cadre-noduty="">
      <span className="field__label">Δεν θέλει υπηρεσία</span>
      <ul className="rec">
        {noDuty.map((x) => (
          <li key={x.id}>
            <div>
              <b>
                {dow(x.from)} {rangeTxt(x)}
              </b>
              <small>
                {hkai ? (
                  <>Μόνο για το πρόγραμμα, δεν είναι κατάσταση και δεν μπαίνει στην {HK()}</>
                ) : (
                  'Μόνο για το πρόγραμμα, δεν είναι κατάσταση'
                )}
                {x.note ? ' · ' + x.note : ''}
              </small>
            </div>
            <Writable>
              <Button size="sm" variant="ghost" onClick={() => deleteNoDuty(m, x.id)}>
                Σβήσε
              </Button>
            </Writable>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The tab: a plain function the sheet calls, not a component (so it adds no render of its own). */
export function absTab(m: CadreSheetModel, c: Cadre, view: CadreSheetView) {
  const { state, today } = m;
  const { lists, next, past, month, both, noDuty, twice } = view;
  const hkai = fnShown(state.settings, 'hkai');
  const duty = fnShown(state.settings, 'cadre.duty');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="field">
        <span className="field__label">Σήμερα</span>
        <div>
          {c.active ? (
            cadreStatusBadge(cadreStateOn(state, c.id, today), state.settings.lists, hkai)
          ) : hkai ? (
            <Badge tone="outline">Εκτός δύναμης: δεν μετρά στην {HK()}</Badge>
          ) : (
            <Badge tone="outline">Εκτός δύναμης</Badge>
          )}
        </div>
      </div>
      <div className="field">
        <span className="field__label">Τωρινές και επόμενες καταστάσεις</span>
        {next.length ? (
          <ul className="rec">{next.map((a) => absLine(m, lists, a, true))}</ul>
        ) : (
          <p className="note" style={{ margin: 0 }}>
            {hkai ? <>Καμία. Χωρίς κατάσταση μετρά παρών στην {HK()}.</> : 'Καμία.'}
          </p>
        )}
      </div>
      {past.length > 0 && (
        <div className="field">
          <span className="field__label">Προηγούμενες</span>
          <ul className="rec">{past.map((a) => absLine(m, lists, a, false))}</ul>
        </div>
      )}
      {duty && noDuty.length > 0 && noDutyField(m, noDuty, hkai)}
      {duty && month && (
        <div className="field">
          <span className="field__label">Υπηρεσίες τον μήνα</span>
          <div data-cadre-month="">
            {month}{' '}
            {fnShown(state.settings, 'guard') && (
              <span className="muted" style={{ fontSize: '12px' }}>
                {both ? '(μαζί: πρόγραμμα στελεχών και θέσεις στρατιωτών)' : '(μόνο με το χέρι, στις Υπηρεσίες)'}
              </span>
            )}
          </div>
        </div>
      )}
      {duty && twice.length > 0 && twiceField(c, twice)}
    </div>
  );
}

/** «Μέρες με 2 υπηρεσίες»: the 1/2 switch of each day (main #414). */
function twiceField(c: Cadre, twice: CadreSheetView['twice']) {
  return (
    <div className="field" data-cadre-twice="">
      <span className="field__label">Μέρες με 2 υπηρεσίες</span>
      <ul className="rec">
        {twice.map(({ d, n }) => (
          <li key={d}>
            <div>
              <b>
                {dow(d)} {dm(d)}
              </b>
              <small>{n} υπηρεσίες · μετρά για</small>
            </div>
            <OnceToggle date={d} who={onceKeyOfCadre(c.id)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
