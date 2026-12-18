// The section «Κανόνες αδειών στρατιωτών» under the list «Είδη άδειας» (G1 part 2, mockup 1).
// Purpose: `LeaveRules` draws a row for each leave kind (Είδος | Δικαιούται | Το πολύ | Κοινό όριο | «Άλλαξε»), the common-limit row and
//   «Όπως τα έφερε η εφαρμογή» (with a question that lists what changes). Every press runs ONE command (model/useLeaveRules.ts).
// Does NOT: hold the words (model/leaveRulesView.ts) or count days.
// Owner layer: renderer/features/list-edit. Why: the rules live next to the leave kinds they belong to.
// Covering test: test/leave-rules-ui.test.ts.
import { useState, type ChangeEvent } from 'react';
import { Writable } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import { commonLine } from '../model/leaveRulesView';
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

/** The table, the common-limit row and the open window. */
export function LeaveRules() {
  const m = useLeaveRules();
  const row = m.open?.w === 'rule' ? m.rows.find((r) => r.key === (m.open as { key: string }).key) : undefined;
  return (
    <section className="lrules" id="st-leave-rules">
      <h3 className="lrules__h">Κανόνες αδειών στρατιωτών</h3>
      <table className="lrules__table">
        <thead>
          <tr>
            <th className="lrules__th">Είδος</th>
            <th className="lrules__th">Δικαιούται</th>
            <th className="lrules__th">Το πολύ</th>
            <th className="lrules__th">Κοινό όριο</th>
            <th className="lrules__th" />
          </tr>
        </thead>
        <tbody>
          {m.rows.map((r) => (
            <tr key={r.key}>
              <td className="lrules__td">{r.name}</td>
              <td className="lrules__td">{r.sentence}</td>
              <td className="lrules__td">{r.most}</td>
              <td className="lrules__td">{r.inLimit ? '✓' : '—'}</td>
              <td className="lrules__td">
                <Writable>
                  <Button size="sm" variant="outline" onClick={() => m.setOpen({ w: 'rule', key: r.key })}>
                    Άλλαξε
                  </Button>
                </Writable>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="lrules__common">
        <span>{commonLine(m.perMonth)}</span>
        <Writable>
          <Button size="sm" variant="outline" onClick={() => m.setOpen({ w: 'common' })}>
            Άλλαξε
          </Button>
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
      </div>
      {row && <LeaveRuleDialog key={row.key} row={row} onSave={m.saveRule} onClose={m.close} />}
      {m.open?.w === 'common' && <CommonDialog m={m} />}
      {m.open?.w === 'reset' && m.plan && <ResetDialog m={m} />}
    </section>
  );
}
