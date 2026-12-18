// The window «Άλλαξε» of ONE leave kind (G1 part 2, mockup 2): how many days he earns, the most, the common limit.
// Purpose: `LeaveRuleDialog` edits a draft (`RuleDraft`) and gives the new `FullRule` to `onSave`; the live line says what it means.
// Does NOT: save (the caller sends ONE `setSettings`) or count days (model/leaveRulesView.ts holds the words and checks).
// Owner layer: renderer/features/list-edit.
// Covering test: test/leave-rules-ui.test.ts.
import { useState, type ChangeEvent } from 'react';
import { SICK_KEY } from '../../../../core/leaves/rules';
import { Button, Dialog, Select, Switch, type ValueEvent } from '../../../shared/ui';
import {
  draftOf,
  EARN_KINDS,
  EARN_LABEL,
  forMonthsLine,
  ruleOfDraft,
  type EarnKind,
  type RuleDraft,
} from '../model/leaveRulesView';
import type { RuleRow } from '../model/leaveRulesView';

/** Props of {@link LeaveRuleDialog}. */
export interface LeaveRuleDialogProps {
  row: RuleRow;
  onSave: (r: RuleRow['rule']) => void;
  onClose: () => void;
}

/** A number box with a label. */
function NumBox({
  id,
  label,
  value,
  set,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  set: (v: string) => void;
  hint?: string;
}) {
  return (
    <div className="field lrules__num">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="ui-input"
        type="number"
        min="0"
        placeholder={hint}
        value={value}
        onChange={(e: ChangeEvent<HTMLInputElement>) => set(e.target.value)}
      />
    </div>
  );
}

/** The window of one kind. */
export function LeaveRuleDialog({ row, onSave, onClose }: LeaveRuleDialogProps) {
  const [d, setD] = useState<RuleDraft>(() => draftOf(row.rule));
  const res = ruleOfDraft(d, row.rule);
  const set = (p: Partial<RuleDraft>) => setD({ ...d, ...p });
  return (
    <Dialog
      title={'Κανόνας άδειας: ' + row.name}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!res.ok} why={res.ok ? undefined : res.error} onClick={() => res.ok && onSave(res.rule)}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <div className="stack lrules__form">
        <div className="field">
          <label className="field__label" htmlFor="lr-earn">
            Πόσες μέρες δικαιούται
          </label>
          <Select
            id="lr-earn"
            className="ui-input"
            value={d.kind}
            onChange={(e: ValueEvent) => set({ kind: e.target.value as EarnKind })}
          >
            {EARN_KINDS.map((k) => (
              <option key={k} value={k}>
                {EARN_LABEL[k]}
              </option>
            ))}
          </Select>
        </div>
        {d.kind !== 'none' && (
          <div className="field-row">
            <NumBox id="lr-days" label="Μέρες" value={d.days} set={(v) => set({ days: v })} />
            {d.kind === 'per' && (
              <NumBox id="lr-months" label="Μήνες θητείας" value={d.months} set={(v) => set({ months: v })} />
            )}
          </div>
        )}
        <NumBox id="lr-max" label="Το πολύ (μέρες)" value={d.max} set={(v) => set({ max: v })} hint="κανένα" />
        <Switch checked={d.inLimit} onChange={(inLimit) => set({ inLimit })} label="Μετρά στο κοινό όριο">
          Μετρά στο κοινό όριο
        </Switch>
        {row.key === SICK_KEY && d.svc && (
          <div className="field-row">
            <NumBox
              id="lr-sd"
              label="Μέρες πάνω από"
              value={d.svc.days}
              set={(v) => set({ svc: { ...d.svc!, days: v } })}
            />
            <NumBox
              id="lr-sm"
              label="ανά … μήνες δεν μετρούν ως θητεία"
              value={d.svc.months}
              set={(v) => set({ svc: { ...d.svc!, months: v } })}
            />
          </div>
        )}
        <p className="note lrules__live">{res.ok ? forMonthsLine(res.rule) : res.error}</p>
      </div>
    </Dialog>
  );
}
