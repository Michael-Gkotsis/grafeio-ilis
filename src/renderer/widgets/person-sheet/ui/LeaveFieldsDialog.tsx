// «Άλλαξε» of the block «Άδειες»: the fields of the man that the leave rules read (G1 part 3, mockup 4).
// Purpose: `LeaveFieldsDialog` edits resident, months before, days taken before he came and the permission to go over a limit;
//   «Αποθήκευση» runs ONE `updatePerson` (one undo).
// Does NOT: count days or judge a leave. The «Παραμεθόριος» part shows only while the unit is in a border area.
// Owner layer: renderer/widgets/person-sheet. Covering test: test/leave-balance-ui.test.ts.
import { useState, type ChangeEvent } from 'react';
import { isReadyRow, rulesOf, TAP_KEY } from '../../../../core/leaves/rules';
import { autoLeaveSet, LEAVE_SET_NAME, LEAVE_SETS } from '../../../../core/leaves/sets';
import { AWAY_BEFORE, AWAY_KINDS, AWAY_WORD } from '../../../../core/statuses/awayDays';
import type { Person } from '../../../../shared/domain';
import { OverOkFields } from '../../../entities/leave-limit';
import { useStore } from '../../../shared/model';
import { Button, Dialog, Select, Switch, type ValueEvent } from '../../../shared/ui';
import { autoSetWords, leaveDraft, leavePerson, type LeaveDraft } from '../model/leaveBlock';

/** A whole-number box. */
function Num({ id, label, value, set }: { id: string; label: string; value: string; set: (v: string) => void }) {
  return (
    <div className="field lvb__num">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="ui-input"
        type="number"
        min="0"
        value={value}
        onChange={(e: ChangeEvent<HTMLInputElement>) => set(e.target.value)}
      />
    </div>
  );
}

/** The days of απόσπαση and διάθεση before he came (conscripts). */
function AwayBefore(p: { before: LeaveDraft['before']; onChange: (v: LeaveDraft['before']) => void }) {
  return AWAY_KINDS.map((k) => (
    <Num
      key={k}
      id={'lvf-' + AWAY_BEFORE[k]}
      label={'Πήρε πριν έρθει: ' + AWAY_WORD[k]}
      value={p.before[AWAY_BEFORE[k]] ?? ''}
      set={(v) => p.onChange({ ...p.before, [AWAY_BEFORE[k]]: v })}
    />
  ));
}

/** «Κανόνες αδειών»: by his rank and origin, or one set chosen by hand. */
function SetField(p: { auto: string; value: LeaveDraft['set']; onChange: (v: LeaveDraft['set']) => void }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor="lvf-set">
        Κανόνες αδειών
      </label>
      <Select
        id="lvf-set"
        className="ui-input"
        value={p.value}
        onChange={(e: ValueEvent) => p.onChange(e.target.value as LeaveDraft['set'])}
      >
        <option value="">{p.auto}</option>
        {LEAVE_SETS.map((k) => (
          <option key={k} value={k}>
            {LEAVE_SET_NAME[k]}
          </option>
        ))}
      </Select>
    </div>
  );
}

/** The window. */
export function LeaveFieldsDialog({ p, onClose }: { p: Person; onClose: () => void }) {
  const { state, run } = useStore();
  const [d, setD] = useState<LeaveDraft>(() =>
    leaveDraft(
      p,
      [...Object.keys(rulesOf(state.settings)), ...Object.values(AWAY_BEFORE)],
    ),
  );
  const set = d.set || autoLeaveSet(p, state.settings.lists);
  // a ready kind of the ΚΥΑ has no box until he has a number for it: ten empty boxes help nobody
  const kinds = Object.values(rulesOf(state.settings, set)).filter(
    (k) => (set === 'con' || k.key !== TAP_KEY) && (!isReadyRow(state.settings, k.key) || !!p.leaveBefore?.[k.key]),
  );
  const res = leavePerson(p, d);
  const save = async () => {
    if (res.ok && (await run({ t: 'updatePerson', person: res.person }, false))) onClose();
  };
  return (
    <Dialog
      title={'Άδειες: στοιχεία του ' + p.last}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!res.ok} why={res.ok ? undefined : res.error} onClick={save}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <div className="stack">
        <SetField auto={autoSetWords(state, p)} value={d.set} onChange={(v) => setD({ ...d, set: v })} />
        {state.settings.border && set === 'con' && (
          <>
            <Switch
              checked={d.resident}
              onChange={(resident) => setD({ ...d, resident })}
              label="Μόνιμος κάτοικος της περιοχής (χωρίς ΤΑΠ)"
            >
              Μόνιμος κάτοικος της περιοχής (χωρίς ΤΑΠ)
            </Switch>
            <Num
              id="lvf-bb"
              label="Μήνες παραμεθορίου πριν έρθει"
              value={d.borderBefore}
              set={(v) => setD({ ...d, borderBefore: v })}
            />
          </>
        )}
        <div className="field-row">
          {kinds.map((k) => (
            <Num
              key={k.key}
              id={'lvf-' + k.key}
              label={'Πήρε πριν έρθει: ' + k.name}
              value={d.before[k.key] ?? ''}
              set={(v) => setD({ ...d, before: { ...d.before, [k.key]: v } })}
            />
          ))}
          {set === 'con' && <AwayBefore before={d.before} onChange={(before) => setD({ ...d, before })} />}
        </div>
        <Switch
          checked={d.over.on}
          onChange={(on) => setD({ ...d, over: { ...d.over, on } })}
          label="Μπορεί να περάσει το όριο"
        >
          Μπορεί να περάσει το όριο
        </Switch>
        {d.over.on && <OverOkFields id="lvf-over" value={d.over} onChange={(over) => setD({ ...d, over })} />}
      </div>
    </Dialog>
  );
}
