// The penalty fields of the «Κατάσταση» dialog of a στέλεχος (only for a status that counts in the column «ΤΙΜ»).
// Purpose: `RecordDay` (the day of an «Επίπληξη») and `CadrePunFields`: «Είδος ποινής», «Από ποιον», «Διοικητής» with its warning and «Λόγος».
// Does NOT: hold the draft (ui/StatusDialog.tsx) or save.
// Owner layer: renderer/features/cadre-edit. Why: ΠΔ 48/2022 (ΦΕΚ proposals 6 and 11).
// @decision Michael 23/12
// Covering test: test/cadre-pun.test.ts.
import type { ChangeEvent } from 'react';
import { cadreGroup, punWarnings } from '../../../../core/statuses/punLevels';
import type { Cadre } from '../../../../shared/domain';
import { daysBetween } from '../../../../shared/dates';
import { punBySuggestions } from '../../../../shared/punish';
import { LevelField, PunWarnings } from '../../../entities/pun';
import { useStore } from '../../../shared/model';
import { Combo, DateField, Select, type ValueEvent } from '../../../shared/ui';
import { cadrePunKinds, type PunDraft } from '../model/punDraft';

export interface CadrePunFieldsProps {
  c: Cadre;
  from: string;
  to: string;
  value: PunDraft;
  onChange: (patch: Partial<PunDraft>) => void;
}

/** «Ημέρα» of an «Επίπληξη»: a record of one day. */
export function RecordDay({ value, onChange }: { value: string; onChange: (day: string) => void }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor="ca-day">
        Ημέρα
      </label>
      <DateField
        id="ca-day"
        className="ui-input"
        value={value}
        onChange={(e: ValueEvent) => e.target.value && onChange(String(e.target.value))}
      />
    </div>
  );
}

/** The four fields, the warnings under «Διοικητής». */
export function CadrePunFields({ c, from, to, value, onChange }: CadrePunFieldsProps) {
  const { state } = useStore();
  const lists = state.settings.lists;
  const lines =
    to < from
      ? []
      : punWarnings(state.settings.punLevels, { kind: value.kind, days: daysBetween(from, to), level: value.lvl }, [
          cadreGroup(c, lists),
        ]);
  return (
    <>
      <div className="field-row">
        <div className="field">
          <label className="field__label" htmlFor="ca-pk">
            Είδος ποινής
          </label>
          <Select
            id="ca-pk"
            className="ui-input"
            value={value.kind}
            onChange={(e: ValueEvent) => onChange({ kind: String(e.target.value) })}
          >
            <option value="">—</option>
            {cadrePunKinds(lists, value.kind).map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </Select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="ca-pb">
            Από ποιον
          </label>
          <Combo
            id="ca-pb"
            className="ui-input"
            options={punBySuggestions(state)}
            value={value.by}
            onChange={(e: { target: { value: string } }) => onChange({ by: e.target.value })}
          />
        </div>
      </div>
      <LevelField id="ca-pl" value={value.lvl} onChange={(lvl) => onChange({ lvl })} />
      <PunWarnings lines={lines} />
      <div className="field">
        <label className="field__label" htmlFor="ca-pr">
          Λόγος (διότι…)
        </label>
        <textarea
          id="ca-pr"
          className="ui-input"
          rows={2}
          value={value.reason}
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => onChange({ reason: e.target.value })}
        />
      </div>
    </>
  );
}
