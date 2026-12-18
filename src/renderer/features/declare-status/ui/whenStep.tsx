// Step 3 of the declaration: from when to when, the times, the direction, and the penalty and ΣΤΕΠ fields.
// Purpose: `whenStep` returns the Dialog of step 3 (helpers are plain functions). Does NOT: hold state or logic; it reads `Declare` and `stepChrome`.
// Owner layer: renderer/features/declare-status. Why: step 3 was 230 lines of markup in one function (G1: it also draws the leave check).
// Covering test: test/screens-dialogs-forms.test.ts, test/status-fix.test.ts, test/leave-check-ui.test.ts.
import { dm, dow, daysBetween } from '../../../../shared/dates';
import { punLbl } from '../../../../shared/punish';
import { KOL_COLS, KOL_NO_COL } from '../../../../shared/domain';
import { OWN_COL_TAG, hkColsOf, statusLbl } from '../../../../shared/ranks';
import { canOpen } from '../../../../shared/rules';
import { timeNames } from '../../../../shared/hours';
import { destNote } from '../../../../shared/hkaiText';
import { HK } from '../../../../shared/unit';
import { Alert, Button, Combo, DateField, DateRangeField, Dialog, Select, TimeField } from '../../../shared/ui';
import { tipProps } from '../../../shared/lib/fieldTips';
import { timesHelp } from '../../../shared/lib/timesHelp';
import type { ChangeEvent } from 'react';
import { OverlapPick, PreField, PreTimeSlot, newOldOpts, type PrePatch } from '../../../entities/status';
import { timeOnly } from '../model/draft';
import type { Declare } from '../model/useDeclare';
import type { StepChrome } from './chrome';

/**
 * The departure and return times, and for a leave or honorary leave the early departure («Προαναχώρηση», Michael
 * 28/11): while it is on, its own time stands in place of the departure time.
 */
function timesFields(d: Declare) {
  const { state, cmd, set, timed, open, preOn } = d;
  const fromLabel = 'Ώρα ' + timeNames(cmd.type).fromG;
  return (
    <>
      {timed && (
        <div className="field">
          <div className="field-row">
            {preOn ? (
              <PreTimeSlot label={fromLabel} />
            ) : (
              <TimeField
                id="dpt-out"
                label={fromLabel}
                value={cmd.fromTime}
                onChange={(v: string) => set({ fromTime: timeOnly(v) })}
                help={'Προαιρετικό · ' + dow(cmd.from) + ' ' + dm(cmd.from)}
              />
            )}
            {!open && (
              <TimeField
                id="dpt-in"
                label={'Ώρα ' + timeNames(cmd.type).toG}
                value={cmd.toTime}
                onChange={(v: string) => set({ toTime: timeOnly(v) })}
                help={'Προαιρετικό · ' + dow(cmd.to) + ' ' + dm(cmd.to)}
              />
            )}
          </div>
          <span className="field__help">{timesHelp(state.rules, state.settings)}</span>
        </div>
      )}
      {(cmd.type === 'LEAVE' || cmd.type === 'HON') && !open && (
        <PreField
          id="dppre"
          first={cmd.from}
          to={cmd.to}
          on={cmd.pre}
          date={cmd.preDate}
          time={cmd.preTime}
          onChange={(patch: PrePatch) => set(patch)}
        />
      )}
    </>
  );
}

/** Where an open record ends: a secondment in «Κινήσεις» (PR 2.32), the rest in «Ιατρικά». */
const untilText = (type: string) =>
  'Ισχύει μέχρι να πατήσεις ' + (type === 'APS' ? '«Επιστροφή…» στις Κινήσεις.' : '«Τελειώνει νωρίτερα» στα Ιατρικά.');

/** The date range, «Χωρίς λήξη», the times and the direction of a leave. */
function datesFields(d: Declare) {
  const { state, cmd, set, t, open } = d;
  return (
    <>
      {/* above the days, so the open list of «Από» never covers it (P-056 b) */}
      {canOpen(cmd.type) && (
        <label className="rule">
          <input
            type="checkbox"
            className="ui-check"
            checked={open}
            onChange={(e: ChangeEvent<HTMLInputElement>) => set({ open: e.target.checked })}
          />
          <span>
            <b>Χωρίς λήξη</b>
            <small>{untilText(cmd.type)} Στο Excel το «έως» μένει κενό.</small>
          </span>
        </label>
      )}
      <DateRangeField
        from={cmd.from}
        to={cmd.to}
        open={open}
        onBad={d.setToBad}
        focusTo={d.extend}
        fromTip="declare.from"
        toTip="declare.to"
        onChange={(from: string, to: string) => set({ from, to })}
      />
      {cmd.type === 'NOS' && !d.isKol && noteField(d)}
      {timesFields(d)}
      {t.cat === 'abs' && (
        <div className="field">
          <label className="field__label" htmlFor="dpdest" {...tipProps('declare.dest')}>
            Κατεύθυνση (προαιρετικό)
          </label>
          <input
            id="dpdest"
            className="ui-input"
            placeholder="π.χ. Κόρινθος"
            value={cmd.dest}
            onChange={(e: ChangeEvent<HTMLInputElement>) => set({ dest: e.target.value })}
          />
          <span className="field__help">
            {destNote({ type: cmd.type, kind: cmd.kind }, cmd.dest, state.settings.lists)}
          </span>
        </div>
      )}
    </>
  );
}

/** The penalty warnings and the fields of a penalty (who punished, when, why). */
function punFields(d: Declare) {
  const { cmd, set, isPun, max, dep, byList } = d;
  return (
    <>
      {isPun && max > 0 && (
        <Alert tone="warn">
          <span>
            {punLbl(cmd.kind)} πάνω από {max} ημέρες. Έλεγξε τη διάρκεια.
          </span>
        </Alert>
      )}
      {dep && (
        <span className="note">
          {daysBetween(cmd.from, cmd.to)} {daysBetween(cmd.from, cmd.to) === 1 ? 'ημέρα' : 'ημέρες'} στέρηση εξόδου. Οι
          μέρες με υπηρεσία ή βραδινή εκπαίδευση δεν μετράνε: η λήξη μετακινείται μόνη της.
        </span>
      )}
      {isPun && (
        <>
          <div className="field-row">
            <div className="field">
              <label className="field__label" htmlFor="dpby" {...tipProps('declare.by')}>
                Από ποιον (ποιος τιμώρησε)
              </label>
              <Combo
                id="dpby"
                className="ui-input"
                options={byList}
                placeholder="π.χ. ΛΧΙΑ ΔΟΚΙΜΙΟ"
                value={cmd.by}
                onChange={(e: { target: { value: string } }) => set({ by: e.target.value })}
              />
              {!cmd.by.trim() && (
                <span className="field__help">Αν μείνει κενό, στην {HK()} γράφεται «ΑΠΟ ΤΟΝ ……».</span>
              )}
            </div>
            <div className="field">
              <label className="field__label" htmlFor="dpon">
                Ημερομηνία τιμωρίας
              </label>
              <DateField
                id="dpon"
                className="ui-input"
                value={cmd.on}
                onChange={(e: { target: { value: string } }) => e.target.value && set({ on: e.target.value })}
              />
            </div>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="dprs" {...tipProps('declare.reason')}>
              Λόγος (διότι…)
            </label>
            <textarea
              id="dprs"
              className="ui-input"
              rows={2}
              placeholder="π.χ. απουσίαζε από το προσκλητήριο"
              value={cmd.reason}
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => set({ reason: e.target.value })}
            />
            <span className="field__help">
              Βγαίνει έτοιμο κείμενο για το Word στα «Ιατρικά και ποινές». Τον τιμωρήσαντα γράψε τον σε αιτιατική («ΛΧΙΑ
              ΔΟΚΙΜΙΟ») και στην {HK()} μπαίνει «ΑΠΟ ΤΟΝ ΛΧΙΑ ΔΟΚΙΜΙΟ»· για γυναίκα γράψε «την …» μπροστά.
            </span>
          </div>
        </>
      )}
    </>
  );
}

/** The fields of a ΣΤΕΠ / κωλυόμενος declaration. */
function kolFields(d: Declare) {
  const { cmd, set, isKol, state } = d;
  return (
    <>
      {isKol && (
        <>
          <div className="field">
            <label className="field__label" htmlFor="dsn" {...tipProps('declare.kol')}>
              Τι υπηρεσία *
            </label>
            <input
              id="dsn"
              className="ui-input"
              data-autofocus
              placeholder="π.χ. Υπηρεσία ΣΤΕΠ"
              value={cmd.note}
              onChange={(e: ChangeEvent<HTMLInputElement>) => set({ note: e.target.value })}
            />
            <span className="field__help">Φαίνεται στη Δύναμη, στο Σήμερα και στην καρτέλα του.</span>
          </div>
          <label className="rule">
            <input
              type="checkbox"
              className="ui-check"
              checked={cmd.minus}
              onChange={(e: ChangeEvent<HTMLInputElement>) => set({ minus: e.target.checked })}
            />
            <span>
              <b>Αφαιρείται από τους παρόντες</b>
              <small>
                Μετρά στους κωλυόμενους της Δύναμης και, αν διαλέξεις στήλη, της {HK()}. Αλλιώς μένει παρών, φαίνεται
                όμως ποιος είναι κωλυόμενος και γιατί.
              </small>
            </span>
          </label>
          {cmd.minus && (
            <div className="field">
              <label className="field__label" htmlFor="dskc" {...tipProps('declare.kolCol')}>
                Στήλη της {HK()} (προαιρετικό)
              </label>
              <Select
                id="dskc"
                className="ui-input"
                value={cmd.hkCol}
                onChange={(e: { target: { value: string } }) => set({ hkCol: e.target.value })}
              >
                <option value={KOL_NO_COL}>Καμία (δεν μπαίνει στην {HK()})</option>
                {KOL_COLS.map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
                {hkColsOf(state.settings.lists)
                  .filter((x) => x.grp === 'kol')
                  .map((x) => (
                    <option key={x.key} value={x.key}>
                      {x.name + OWN_COL_TAG}
                    </option>
                  ))}
              </Select>
            </div>
          )}
          <label className="rule">
            <input
              type="checkbox"
              className="ui-check"
              checked={cmd.noOut}
              onChange={(e: ChangeEvent<HTMLInputElement>) => set({ noOut: e.target.checked })}
            />
            <span>
              <b>Χωρίς έξοδο</b>
              <small>Δεν βγαίνει έξοδο τις μέρες αυτές. Αλλιώς βγαίνει κανονικά.</small>
            </span>
          </label>
        </>
      )}
    </>
  );
}

/** Leave overlap (Michael 28/11): after the warning, which leave the grids show on the overlapping days. */
function overlapAsk(d: Declare) {
  const { ack, ovAsk, ovRange, topNew, setTopNew, closeIt, setCloseIt, closeOn, full, state } = d;
  if (!ack || !ovAsk.length) return null;
  const lists = state.settings.lists;
  const canClose = closeOn !== '';
  return (
    <OverlapPick
      range={ovRange}
      label={canClose ? 'Έχει ήδη Νοσοκομείο από ' + dm(ovAsk[0].status.from) + ' (χωρίς λήξη)' : undefined}
      note={!canClose}
      value={closeIt ? 'close' : topNew ? 'new' : 'old'}
      onChange={(k: string) => {
        setCloseIt(k === 'close');
        if (k !== 'close') setTopNew(k === 'new');
      }}
      opts={newOldOpts(
        statusLbl(full, lists),
        ovAsk.map((o) => statusLbl(o.status, lists)),
        canClose ? closeOn : undefined,
      )}
    />
  );
}

/** The remark of a status that is not a ΣΤΕΠ: a hospital puts it right under the days, the others at the end. */
function noteField(d: Declare) {
  const { cmd, set, isPun } = d;
  const hospital = cmd.type === 'NOS';
  return (
    <div className="field">
      <label className="field__label" htmlFor="dsn" {...tipProps('declare.note')}>
        {isPun ? 'Παρατήρηση' : hospital ? 'Νοσοκομείο ή παρατήρηση' : 'Παρατήρηση (λόγος)'}
      </label>
      <input
        id="dsn"
        className="ui-input"
        placeholder={
          isPun
            ? 'Προαιρετικό, π.χ. αριθμός διαταγής'
            : hospital
              ? 'Προαιρετικό, π.χ. 401 ΓΣΝΑ'
              : 'Προαιρετικό, π.χ. γιατί ή αριθμός διαταγής'
        }
        value={cmd.note}
        onChange={(e: ChangeEvent<HTMLInputElement>) => set({ note: e.target.value })}
      />
    </div>
  );
}

/** PR 2.5 (P-237): the outs on the days of the new state, one tick (default on) that takes them out with it. */
function outsAsk(d: Declare) {
  const { ack, err, dropOuts, setDropOuts } = d;
  if (!ack || !err || typeof err === 'string' || !err.outs.length) return null;
  return (
    <label className="rule">
      <input
        type="checkbox"
        className="ui-check"
        checked={dropOuts}
        onChange={(e: ChangeEvent<HTMLInputElement>) => setDropOuts(e.target.checked)}
      />
      <span>
        <b>Βγάλε τις εξόδους αυτών των ημερών</b>
        <small>
          Οι έξοδοι αυτών των ημερών φεύγουν από τη λίστα. Τα αρχεία που έχουν ήδη βγει δεν ξαναγράφονται.
        </small>
      </span>
    </label>
  );
}

/** Step 3: from when to when, times, direction, penalty and ΣΤΕΠ fields, and the remark. */
export function whenStep(d: Declare, chrome: StepChrome) {
  const { statusFirst, setStep, ack, cmd, err, setErr, isKol, onClose, next } = d;
  const hospital = cmd.type === 'NOS';
  const { ttl, desc, dirty, sum, errNode, leave } = chrome;
  return (
    <Dialog
      title={ttl}
      description={desc}
      dirty={dirty}
      onClose={onClose}
      closeOnOverlay={false}
      footer={
        <>
          <Button
            variant="outline"
            onClick={() => {
              setErr(null);
              setStep(statusFirst ? 1 : 2);
            }}
          >
            Πίσω
          </Button>
          <Button onClick={next} disabled={d.toBad || !!d.stop} why={d.stop || 'Διόρθωσε πρώτα το «Έως».'}>
            Συνέχεια: Τι θα αλλάξει
          </Button>
        </>
      }
    >
      {sum}
      {datesFields(d)}
      {leave}
      {punFields(d)}
      {kolFields(d)}
      {!isKol && !hospital && noteField(d)}
      {err && (
        <Alert tone={ack ? 'warn' : 'bad'}>
          <span>{errNode}</span>
        </Alert>
      )}
      {overlapAsk(d)}
      {outsAsk(d)}
    </Dialog>
  );
}
