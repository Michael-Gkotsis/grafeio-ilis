// The window of one member's measure (B13): «Βάλε στέλεχος» and «Άλλαξε…» (this is also where «Παράταση…» of «Λήξεις» lands).
// Purpose: `MemberMeasureDialog` asks the member, the first and the last day, the reason, and for the two built-in measures
//   that need it the services or the weekdays; it saves with `setMemberMeasure` (through `onSave`).
// Does NOT: write anything itself or hold a rule (model/memberDraft.ts).
// Owner layer: renderer/pages/cadre. Why: PA.4 (Michael 15/12). A built-in measure writes the fields of «Στοιχεία υπηρεσιών».
// Covering test: test/pa4-measures-screen.test.ts.
import { useState } from 'react';
import { DOW_FULL, dmy, type ISODate } from '../../../../core/lib/dates';
import { DOW_INI, DOW_ORDER } from '../../../../core/cadre/dutyEligible';
import type { MeasureItem, MeasureMember } from '../../../../core/cadre/measureList';
import { okDay } from '../../../../core/cadre/measureRead';
import { monthsEnd } from '../../../../core/cadre/measures';
import type { SetMemberMeasureCmd } from '../../../../core/commands/measureCmds';
import type { Cadre, CadreService } from '../../../../core/model/cadreRecord';
import { rankTxt } from '../../../../core/people/ranks';
import { Button, DateField, Dialog, Select, useDirty, Why, type ValueEvent } from '../../../shared/ui';
import { memberCmd, memberDraftOf, memberFields, memberProblem, type MemberDraft } from '../model/memberDraft';

/** Props of `MemberMeasureDialog`. `member` = the row to change; none = a new member for the measure. */
export interface MemberMeasureDialogProps {
  item: MeasureItem;
  member?: MeasureMember;
  today: ISODate;
  choices: Cadre[];
  svcs: CadreService[];
  onSave: (c: Omit<SetMemberMeasureCmd, 't' | 'mid'>) => Promise<boolean>;
  onClose: () => void;
}

const toggle = <T,>(a: T[], v: T): T[] => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v]);

/** The window. */
export function MemberMeasureDialog({ item, member, today, choices, svcs, onSave, onClose }: MemberMeasureDialogProps) {
  const [d, setD] = useState<MemberDraft>(() => memberDraftOf(member, today));
  const dirty = useDirty(d);
  const set = <K extends keyof MemberDraft>(k: K, v: MemberDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const f = memberFields(item);
  const problem = memberProblem(item, d);
  const len = item.measure?.length;
  const auto = len?.t === 'months' && okDay(d.from) ? monthsEnd(d.from, len.n) : '';
  const save = async () => {
    if (await onSave(memberCmd(item, d))) onClose();
  };
  return (
    <Dialog
      title={item.name + (member ? ' · αλλαγή' : ' · νέο στέλεχος')}
      onClose={onClose}
      dirty={dirty && 'Δεν αποθηκεύτηκαν οι αλλαγές. Αν κλείσεις, χάνονται.'}
      footer={
        <>
          <Why text={problem} />
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!!problem} why={problem} onClick={save}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="mm-cid">
          Στέλεχος
        </label>
        <Select
          id="mm-cid"
          className="ui-input"
          disabled={!!member}
          value={d.cid}
          onChange={(e: ValueEvent) => set('cid', e.target.value)}
        >
          <option value="">Διάλεξε…</option>
          {choices.map((c) => (
            <option key={c.id} value={c.id}>
              {rankTxt(c) + ' ' + c.last + ' ' + c.first}
            </option>
          ))}
        </Select>
      </div>
      {f.from && <DateRow id="mm-from" label="Από" value={d.from} on={(v) => set('from', v)} />}
      {f.to && (
        <DateRow
          id="mm-to"
          label="Έως"
          value={d.to}
          on={(v) => set('to', v)}
          help={
            auto
              ? 'Κενό: λήγει ' + dmy(auto) + ' (' + (len?.t === 'months' ? len.n : 0) + ' μήνες).'
              : 'Κενό: χωρίς λήξη.'
          }
        />
      )}
      {f.services && (
        <div className="field">
          <span className="field__label">Μόνο στις υπηρεσίες</span>
          <div className="duty__chips">
            {svcs.map((v) => (
              <button
                key={v.id}
                type="button"
                className="ui-chip"
                aria-pressed={d.services.includes(v.id)}
                onClick={() => set('services', toggle(d.services, v.id))}
              >
                {v.short} · {v.name}
              </button>
            ))}
          </div>
        </div>
      )}
      {f.days && (
        <div className="field">
          <span className="field__label">Μέρες που δεν θέλει</span>
          <div className="duty__chips">
            {DOW_ORDER.map((w) => (
              <button
                key={w}
                type="button"
                className="ui-chip duty__dow"
                aria-label={DOW_FULL[w]}
                aria-pressed={d.days.includes(w)}
                onClick={() => set('days', toggle(d.days, w))}
              >
                {DOW_INI[w]}
              </button>
            ))}
          </div>
        </div>
      )}
      {f.why && (
        <div className="field">
          <label className="field__label" htmlFor="mm-why">
            Αιτία{item.measure?.ask ? '' : ' (προαιρετικά)'}
          </label>
          <input id="mm-why" className="ui-input" value={d.why} onChange={(e) => set('why', e.target.value)} />
        </div>
      )}
    </Dialog>
  );
}

/** A day with its label. */
function DateRow({
  id,
  label,
  value,
  on,
  help,
}: {
  id: string;
  label: string;
  value: string;
  on: (v: ISODate | '') => void;
  help?: string;
}) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <DateField
        id={id}
        className="ui-input"
        clearable={true}
        value={value}
        onChange={(e: ValueEvent) => on((e.target.value || '') as ISODate | '')}
      />
      {help && <span className="field__help">{help}</span>}
    </div>
  );
}
