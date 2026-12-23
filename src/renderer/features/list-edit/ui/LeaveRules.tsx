// The section «Κανόνες αδειών στρατιωτών» under the list «Είδη άδειας» (G1 part 2, mockup 1).
// Purpose: `LeaveRules` draws a row for each leave kind (Είδος | Δικαιούται | Το πολύ | Κοινό όριο | «Άλλαξε»), the common-limit row and
//   «Όπως τα έφερε η εφαρμογή» (with a question that lists what changes). Every press runs ONE command (model/useLeaveRules.ts).
// Does NOT: hold the words (model/leaveRulesView.ts) or count days.
// Owner layer: renderer/features/list-edit. Why: the rules live next to the leave kinds they belong to.
// Covering test: test/leave-rules-ui.test.ts.
import { Fragment, useState, type ChangeEvent } from 'react';
import { setRuleId } from '../../../../core/fek/rules';
import { RARE_MAX } from '../../../../core/leaves/groups';
import { commonPerMonth } from '../../../../core/leaves/rules';
import { LEAVE_SET_NAME, LEAVE_SETS, type LeaveSet } from '../../../../core/leaves/sets';
import { FekLink, Writable } from '../../../shared/model';
import { Button, Dialog, Segmented } from '../../../shared/ui';
import { commonFekDiff, commonLine, fekDiff, rareFekDiff, rareLine, type RuleRow } from '../model/leaveRulesView';
import { useLeaveRules, type LeaveRulesModel } from '../model/useLeaveRules';
import { LeaveRuleDialog } from './LeaveRuleDialog';

/** The window of the common limit: days for each month of service. */
function CommonDialog({ m }: { m: LeaveRulesModel }) {
  const [v, setV] = useState(String(m.perMonth));
  const n = Number(v);
  const ok = v.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 31;
  return (
    <Dialog
      title="Κοινό όριο αδειών"
      onClose={m.close}
      footer={
        <>
          <Button variant="outline" onClick={m.close}>
            Άκυρο
          </Button>
          <Button disabled={!ok} why={ok ? undefined : 'Γράψε μέρες από 0 ως 31'} onClick={() => m.saveCommon(n)}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <div className="field lrules__num">
        <label className="field__label" htmlFor="lr-common">
          Μέρες για κάθε μήνα θητείας
        </label>
        <input
          id="lr-common"
          className="ui-input"
          type="number"
          min="0"
          value={v}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setV(e.target.value)}
        />
      </div>
    </Dialog>
  );
}

/** The question of the reset: what goes back to the app's values. */
function ResetDialog({ m }: { m: LeaveRulesModel }) {
  return (
    <Dialog
      title="Όπως τα έφερε η εφαρμογή"
      description="Αυτοί οι κανόνες γυρίζουν στις τιμές της εφαρμογής:"
      dirty={false}
      onClose={m.close}
      footer={
        <>
          <Button variant="outline" onClick={m.close}>
            Άκυρο
          </Button>
          <Button onClick={m.reset}>Ναι, γύρισέ τους</Button>
        </>
      }
    >
      <ul className="note">
        {(m.plan || []).map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </Dialog>
  );
}

/** Whose rules the table shows. */
const SETS = LEAVE_SETS.map((value) => ({ value, label: LEAVE_SET_NAME[value] }));

/** «Άλλαξε από το ΦΕΚ: …» with the button that goes back to it. */
function FekLine({ text, onBack }: { text: string; onBack: () => void }) {
  return (
    <span className="lrules__fek">
      {text}
      <Writable>
        <Button size="sm" variant="link" onClick={onBack}>
          Όπως το ΦΕΚ
        </Button>
      </Writable>
    </span>
  );
}

/** One kind: its row and, when the clerk changed a rule of a ΦΕΚ, the line under it. */
function RuleLine({ r, m }: { r: RuleRow; m: LeaveRulesModel }) {
  const con = m.set === 'con';
  const diff = fekDiff(r.rule, m.set, r.ready);
  return (
    <Fragment>
      <tr>
        <td className="lrules__td">{r.name}</td>
        <td className="lrules__td">{r.sentence}</td>
        <td className="lrules__td">{r.most}</td>
        {con && <td className="lrules__td">{r.inLimit ? '✓' : '—'}</td>}
        <td className="lrules__td">
          <Writable>
            <Button size="sm" variant="outline" onClick={() => m.setOpen({ w: 'rule', key: r.key })}>
              Άλλαξε
            </Button>
          </Writable>
        </td>
      </tr>
      {diff && (
        <tr>
          <td className="lrules__td" colSpan={con ? 5 : 4}>
            <FekLine text={diff} onBack={() => m.saveRule(r.def)} />
          </td>
        </tr>
      )}
    </Fragment>
  );
}

/** The shared limit of Αγροτική, Φοιτητική and Θεομηνίας: empty = no limit. */
function RareDialog({ m }: { m: LeaveRulesModel }) {
  const [v, setV] = useState(m.rare === null ? '' : String(m.rare));
  const n = v.trim() === '' ? null : Number(v);
  const ok = n === null || (Number.isInteger(n) && n >= 0 && n <= 1000);
  return (
    <Dialog
      title="Αγροτική, φοιτητική και θεομηνίας μαζί"
      onClose={m.close}
      footer={
        <>
          <Button variant="outline" onClick={m.close}>
            Άκυρο
          </Button>
          <Button disabled={!ok} why={ok ? undefined : 'Γράψε ακέραιο αριθμό ημερών'} onClick={() => m.saveRare(n)}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <div className="field lrules__num">
        <label className="field__label" htmlFor="lr-rare">
          Το πολύ (μέρες)
        </label>
        <input
          id="lr-rare"
          className="ui-input"
          type="number"
          min="0"
          placeholder="κανένα"
          value={v}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setV(e.target.value)}
        />
      </div>
    </Dialog>
  );
}

/** The line of the shared limit, under the table of the conscripts. */
function RareRow({ m }: { m: LeaveRulesModel }) {
  const diff = rareFekDiff(m.rare);
  return (
    <div className="lrules__common">
      <span>
        {rareLine(m.rare)} <FekLink id="leaveRare" />
      </span>
      <Writable>
        <Button size="sm" variant="outline" onClick={() => m.setOpen({ w: 'rare' })}>
          Άλλαξε
        </Button>
      </Writable>
      {diff && <FekLine text={diff} onBack={() => m.saveRare(RARE_MAX)} />}
    </div>
  );
}

/** The common limit (conscripts) and the reset of the whole set. */
function CommonRow({ m }: { m: LeaveRulesModel }) {
  const con = m.set === 'con';
  const diff = con ? commonFekDiff(m.perMonth) : null;
  return (
    <div className="lrules__common">
      {con && (
        <span>
          {commonLine(m.perMonth)} <FekLink id="leaveCommon" />
        </span>
      )}
      <Writable>
        {con && (
          <Button size="sm" variant="outline" onClick={() => m.setOpen({ w: 'common' })}>
            Άλλαξε
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          disabled={!m.plan}
          data-tip={m.plan ? undefined : 'Όλοι οι κανόνες είναι ήδη όπως τους έφερε η εφαρμογή'}
          onClick={() => m.setOpen({ w: 'reset' })}
        >
          Όπως τα έφερε η εφαρμογή
        </Button>
      </Writable>
      {diff && <FekLine text={diff} onBack={() => m.saveCommon(commonPerMonth({}))} />}
    </div>
  );
}

/** The heading of the set; its «ΦΕΚ» link follows the set on screen. */
const Heading = ({ set }: { set: LeaveSet }) => (
  <h3 className="lrules__h">
    Κανόνες αδειών στρατιωτών <FekLink id={setRuleId(set)} />
  </h3>
);

/** The table, the common-limit row and the open window. */
export function LeaveRules() {
  const m = useLeaveRules();
  const con = m.set === 'con';
  const row = m.open?.w === 'rule' ? m.rows.find((r) => r.key === (m.open as { key: string }).key) : undefined;
  return (
    <section className="lrules" id="st-leave-rules">
      <Heading set={m.set} />
      <Segmented value={m.set} onChange={m.setSet} items={SETS} />
      <table className="lrules__table">
        <thead>
          <tr>
            <th className="lrules__th">Είδος</th>
            <th className="lrules__th">Δικαιούται</th>
            <th className="lrules__th">Το πολύ</th>
            {con && <th className="lrules__th">Κοινό όριο</th>}
            <th className="lrules__th" />
          </tr>
        </thead>
        <tbody>
          {m.rows.map((r) => (
            <RuleLine key={r.key} r={r} m={m} />
          ))}
        </tbody>
      </table>
      {con && <RareRow m={m} />}
      <CommonRow m={m} />
      {row && <LeaveRuleDialog key={row.key} row={row} set={m.set} onSave={m.saveRule} onClose={m.close} />}
      {m.open?.w === 'common' && <CommonDialog m={m} />}
      {m.open?.w === 'rare' && <RareDialog m={m} />}
      {m.open?.w === 'reset' && m.plan && <ResetDialog m={m} />}
    </section>
  );
}
