// The unit mode fields at the top of the quick add: ΕΣΣΟ, date in, «Ήρθε από» and «Λόχος / Ίλη», for all rows.
// Purpose: `quickAddUnitFields`, drawn by `QuickAddDialog` instead of the plain ΕΣΣΟ box in unit mode.
// Does NOT: check the required fields (`useQuickAdd` does) or save anything.
// Owner layer: renderer/features/quick-add. Why: in a unit, the soldiers who come together share these values.
// Covering test: test/unit-mode.test.ts.
import type { ChangeEvent } from 'react';
import { withCurrent } from '../../../../core/people/fieldLists';
import { addDays } from '../../../../shared/dates';
import { SubField } from '../../../entities/person';
import { ChoiceField, DateField, type ValueEvent } from '../../../shared/ui';
import type { QuickAdd } from '../model/useQuickAdd';

/** The four «για όλους» fields of the unit mode. */
export function quickAddUnitFields(d: QuickAdd) {
  const { essos, setEssos, uni, store } = d;
  return (
    <div className="field-row" style={{ flex: 'none', alignItems: 'flex-start' }}>
      <div style={{ width: '170px' }}>
        <ChoiceField
          id="qa-essos"
          label="ΕΣΣΟ για όλους *"
          value={essos}
          options={withCurrent(uni.choices, essos)}
          placeholder="π.χ. 2026 Γ΄"
          otherLabel="+ Άλλη ΕΣΣΟ…"
          onChange={setEssos}
        />
      </div>
      <div className="field" style={{ width: '170px' }}>
        <label className="field__label" htmlFor="qa-inon">
          Ημερομηνία εισαγωγής για όλους *
        </label>
        <DateField
          id="qa-inon"
          className="ui-input"
          max={addDays(store.today, 366)}
          value={uni.inOn}
          onChange={(e: ValueEvent) => e.target.value && uni.setInOn(e.target.value)}
        />
      </div>
      <div className="field" style={{ width: '170px' }}>
        <label className="field__label" htmlFor="qa-came">
          Ήρθε από (για όλους)
        </label>
        <input
          id="qa-came"
          className="ui-input"
          placeholder="π.χ. ΚΕΝ ΑΥΛΩΝΑ"
          value={uni.came}
          onChange={(e: ChangeEvent<HTMLInputElement>) => uni.setCame(e.target.value)}
        />
      </div>
      <div style={{ width: '170px' }}>
        <SubField id="qa-sub" label="Λόχος / Ίλη (για όλους)" value={uni.sub} onChange={uni.setSub} />
      </div>
    </div>
  );
}
