// Έντυπα › form page, step «Ποιοι μπαίνουν»: the choices that only one kind of form has. They are the first rows of
// the step for that kind: the groups and the kinds of «Καταστάσεις», the services and the empty seats of «Υπηρεσίες»,
// «μόνο όσα είναι ακόμα έξω» of «Κινήσεις όπλων», the weapon filter of «Οπλισμός».
// Purpose: `kindRows`.
// Does NOT: keep the choices (model/stepPick.ts) or decide who is in (core/reports).
// Owner layer: renderer/pages/reports. Why: cut from ui/steps/StepPick.tsx with the same markup, so that file holds
//   only the new rows of the step.
// Covering test: test/reports-pick-step.test.ts, test/rep-page.test.ts.
import { svcIds } from '../../../../../core/model/splitLy';
import { catShown, typeShown } from '../../model/repShown';
import { TYPES, type TypeKey } from '../../../../../shared/domain';
import { DEF_CATS, ST_CATS, type RepPick, type StCat } from '../../../../../shared/reports';
import { WEAPON_FILTERS } from '../../../../../shared/weapons';
import { Segmented, Select } from '../../../../shared/ui';
import { toggle, type StepPickModel } from '../../model/stepPick';

// «Καταστάσεις»: which groups, which kinds, which ones go in
function statusPart({ pk, set, state }: StepPickModel) {
  const st = state.settings;
  return (
    <>
      <div>
        <span className="field__label">Ποιες καταστάσεις</span>
        <div className="rep-chips">
          {ST_CATS.filter((c) => catShown(st, c.id) || pk.cats?.includes(c.id)).map((c) => (
            <button
              key={c.id}
              type="button"
              className="ui-chip ui-chip--sm"
              aria-pressed={(pk.cats || []).includes(c.id)}
              onClick={() => {
                const cats = toggle<StCat>(pk.cats, c.id);
                if (cats.length) set({ cats });
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="field__label">
          {'Μόνο αυτά τα είδη '}
          <small className="muted">(κανένα = όλα)</small>
        </span>
        <div className="rep-chips">
          {(Object.keys(TYPES) as TypeKey[])
            .filter((k) => (pk.cats?.length ? pk.cats : DEF_CATS).includes(TYPES[k].cat as StCat))
            .filter((k) => typeShown(st, k) || pk.types?.includes(k))
            .map((k) => (
              <button
                key={k}
                type="button"
                className="ui-chip ui-chip--sm"
                aria-pressed={!!pk.types?.includes(k)}
                onClick={() => {
                  const types = toggle<TypeKey>(pk.types, k);
                  set({ types: types.length ? types : undefined });
                }}
              >
                {TYPES[k].label}
              </button>
            ))}
        </div>
      </div>
      <div className="rep-opts">
        <span className="field__label">Ποιες μπαίνουν</span>
        <Segmented
          small={true}
          value={pk.when || 'on'}
          onChange={(when) => set({ when })}
          items={[
            { value: 'on', label: 'Όσες ισχύουν τη μέρα' },
            { value: 'from', label: 'Από τη μέρα και μετά' },
            { value: 'new', label: 'Μόνο όσες ξεκινούν τη μέρα' },
          ]}
        />
      </div>
    </>
  );
}

// «Υπηρεσίες»: which services, and the empty seats
function dutyPart({ pk, set, blockList }: StepPickModel) {
  return (
    <>
      <div>
        <span className="field__label">
          {'Ποιες υπηρεσίες '}
          <small className="muted">(καμία = όλες)</small>
        </span>
        <div className="rep-chips">
          {blockList.map((b) => (
            <button
              key={b.id}
              type="button"
              className="ui-chip ui-chip--sm"
              aria-pressed={!!pk.blocks?.flatMap(svcIds).includes(b.id)}
              onClick={() => set({ blocks: toggle(pk.blocks?.flatMap(svcIds), b.id) })}
            >
              {b.name}
            </button>
          ))}
        </div>
      </div>
      <label className="ui-checkrow">
        <input
          type="checkbox"
          className="ui-check"
          checked={!!pk.empty}
          onChange={(e) => set({ empty: e.target.checked })}
        />
        Και οι θέσεις που δεν έχουν κανέναν (όχι με όρο θαλάμου ή Σ.Ι.)
      </label>
    </>
  );
}

// «Κινήσεις οπλισμού»: only the weapons that are still out
function wmovePart({ pk, set }: StepPickModel) {
  return (
    <label className="ui-checkrow">
      <input
        type="checkbox"
        className="ui-check"
        checked={!!pk.open}
        onChange={(e) => set({ open: e.target.checked })}
      />
      Μόνο όσα όπλα είναι ακόμα έξω
    </label>
  );
}

// «Οπλισμός»: which weapons
function weaponPart({ pk, set }: StepPickModel) {
  return (
    <div className="field">
      <label className="field__label" htmlFor="p-wf">
        Ποια όπλα
      </label>
      <Select
        id="p-wf"
        className="ui-select"
        value={pk.wf || 'with'}
        onChange={(e) => set({ wf: e.target.value as RepPick['wf'] })}
      >
        {WEAPON_FILTERS.map(([k, l, , help]) => (
          <option key={k} value={k} title={help}>
            {l}
          </option>
        ))}
      </Select>
    </div>
  );
}

/** The rows of the kind of the table, or nothing for soldiers and cadres. */
export function kindRows(k: StepPickModel) {
  const { r, status, duty, wmove } = k;
  if (status) return statusPart(k);
  if (duty) return dutyPart(k);
  if (wmove) return wmovePart(k);
  return r.kind === 'weapon' ? weaponPart(k) : null;
}
