// The window «Άλλαξε» of ONE leave kind (G1 part 2, mockup 2): how many days he earns, the most, the common limit.
// Purpose: `LeaveRuleDialog` edits a draft (`RuleDraft`) and gives the new `FullRule` to `onSave`; the live line says what it means.
// Does NOT: save (the caller sends ONE `setSettings`) or count days (model/leaveRulesView.ts holds the words and checks).
// Owner layer: renderer/features/list-edit.
// Covering test: test/leave-rules-ui.test.ts.
import { useState, type ChangeEvent } from 'react';
import { SICK_KEY } from '../../../../core/leaves/rules';
import type { LeaveSet } from '../../../../core/leaves/sets';
import { Button, Dialog, Select, Switch, type ValueEvent } from '../../../shared/ui';
import {
  draftOf,
  EARN_LABEL,
  earnKindsOf,
  forMonthsLine,
  GROWS,
  ruleOfDraft,
  type EarnKind,
  type Grow,
  type RuleDraft,
} from '../model/leaveRulesView';
import type { RuleRow } from '../model/leaveRulesView';

/** Props of {@link LeaveRuleDialog}. */
export interface LeaveRuleDialogProps {
  row: RuleRow;
  /** Whose rule it is (missing = the conscripts); an ΕΠΟΠ or ΟΒΑ has no common limit and no days that do not count as θητεία. */
  set?: LeaveSet;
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

/** Αναρρωτική: the switch «δεν μετρούν ως θητεία» and its two numbers (the numbers show only while it is on). */
function SvcFields({ d, set }: { d: RuleDraft; set: (p: Partial<RuleDraft>) => void }) {
  const svc = d.svc!;
  return (
    <>
      <Switch
        checked={d.svcOn}
        onChange={(svcOn) => set({ svcOn })}
        label="Μέρες πάνω από το όριο δεν μετρούν ως θητεία"
      >
        Μέρες πάνω από το όριο δεν μετρούν ως θητεία
      </Switch>
      {d.svcOn && (
        <div className="field-row">
          <NumBox id="lr-sd" label="Μέρες πάνω από" value={svc.days} set={(v) => set({ svc: { ...svc, days: v } })} />
          <NumBox
            id="lr-sm"
            label="ανά … μήνες δεν μετρούν ως θητεία"
            value={svc.months}
            set={(v) => set({ svc: { ...svc, months: v } })}
          />
        </div>
      )}
    </>
  );
}

/** «Μέρες κάθε χρόνο»: when the days of the year count. */
function GrowField({ d, set }: { d: RuleDraft; set: (p: Partial<RuleDraft>) => void }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor="lr-grow">
        Πότε τις κερδίζει
      </label>
      <Select
        id="lr-grow"
        className="ui-input"
        value={d.grow}
        onChange={(e: ValueEvent) => set({ grow: e.target.value as Grow })}
      >
        {GROWS.map((g) => (
          <option key={g.value} value={g.value}>
            {g.label}
          </option>
        ))}
      </Select>
    </div>
  );
}

/** «Κάθε φορά ως», «Κάθε φορά τουλάχιστον», «Πόσες φορές»: empty = no limit; they only warn. */
function EachFields({ d, set }: { d: RuleDraft; set: (p: Partial<RuleDraft>) => void }) {
  return (
    <div className="field-row">
      <NumBox id="lr-each" label="Κάθε φορά ως" value={d.each} set={(each) => set({ each })} hint="κανένα" />
      <NumBox
        id="lr-least"
        label="Κάθε φορά τουλάχιστον"
        value={d.least}
        set={(least) => set({ least })}
        hint="κανένα"
      />
      <NumBox id="lr-times" label="Πόσες φορές" value={d.times} set={(times) => set({ times })} hint="κανένα" />
    </div>
  );
}

/** The most days, the limits of each time, the common limit and the days not charged: nothing for «δεν χρεώνεται». */
function ChargedFields({ d, set, who }: { d: RuleDraft; set: (p: Partial<RuleDraft>) => void; who: LeaveSet }) {
  return (
    <>
      <NumBox id="lr-max" label="Το πολύ (μέρες)" value={d.max} set={(v) => set({ max: v })} hint="κανένα" />
      <EachFields d={d} set={set} />
      {who === 'con' && (
        <Switch checked={d.inLimit} onChange={(inLimit) => set({ inLimit })} label="Μετρά στο κοινό όριο">
          Μετρά στο κοινό όριο
        </Switch>
      )}
      <Switch
        checked={d.offDays}
        onChange={(offDays) => set({ offDays })}
        label="Οι αργίες και τα ΣΚ στην αρχή και στο τέλος δεν χρεώνονται"
      >
        Οι αργίες και τα ΣΚ στην αρχή και στο τέλος δεν χρεώνονται
      </Switch>
    </>
  );
}

/** The window of one kind. */
export function LeaveRuleDialog({ row, set: who = 'con', onSave, onClose }: LeaveRuleDialogProps) {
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
            {earnKindsOf(who).map((k) => (
              <option key={k} value={k}>
                {EARN_LABEL[k]}
              </option>
            ))}
          </Select>
        </div>
        {d.kind !== 'none' && d.kind !== 'free' && (
          <div className="field-row">
            <NumBox id="lr-days" label="Μέρες" value={d.days} set={(v) => set({ days: v })} />
            {d.kind === 'per' && (
              <NumBox id="lr-months" label="Μήνες θητείας" value={d.months} set={(v) => set({ months: v })} />
            )}
          </div>
        )}
        {d.kind === 'year' && <GrowField d={d} set={set} />}
        {who === 'con' && d.kind === 'per' && Number(d.months) > 1 && (
          <Switch
            checked={d.rest}
            onChange={(rest) => set({ rest })}
            label="Ο μήνας που απομένει στο τέλος της θητείας δίνει κι αυτός τις μέρες"
          >
            Ο μήνας που απομένει στο τέλος της θητείας δίνει κι αυτός τις μέρες
          </Switch>
        )}
        {d.kind !== 'free' && <ChargedFields d={d} set={set} who={who} />}
        {who === 'con' && row.key === SICK_KEY && d.svc && d.kind !== 'free' && <SvcFields d={d} set={set} />}
        <p className="note lrules__live">{res.ok ? forMonthsLine(res.rule) : res.error}</p>
      </div>
    </Dialog>
  );
}
