// Έντυπα › form page, step 4 «Ποιοι μπαίνουν» of one table: from where, the filters, how many (all, the first,
// random), the order, the day; at the right the list «Μπαίνουν». `sub` = a table 2, 3… (no day, no random people).
// Purpose: `StepPick`.
// Does NOT: decide who is in (model/usePick.ts, core/reports) or keep the choices (model/stepPick.ts).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/rep-page.test.ts, test/reports-conds.test.ts, test/eke.test.ts.
import { TYPES, type TypeKey } from '../../../../../shared/domain';
import { DEF_CATS, ST_CATS, roomList, sortsOf, type RepPick, type StCat } from '../../../../../shared/reports';
import { siCombos } from '../../../../../shared/si';
import { WEAPON_FILTERS } from '../../../../../shared/weapons';
import { PersonPicker } from '../../../../entities/person';
import { Segmented, Select } from '../../../../shared/ui';
import { setFrom, toggle, useStepPick, type StepPickModel, type StepPickProps } from '../../model/stepPick';
import { EidChips, EkeChips } from '../EidChips';
import { PickList } from '../PickList';
import { ReligionChips } from '../ReligionChips';
import { filtMulti, filtOne, howMany, randomOpts } from './PickParts';

// «Καταστάσεις»: which groups, which kinds, which ones go in
function statusPart({ pk, set }: StepPickModel) {
  return (
    <>
      <div>
        <span className="field__label">Ποιες καταστάσεις</span>
        <div className="rep-chips">
          {ST_CATS.map((c) => (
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
              aria-pressed={!!pk.blocks?.includes(b.id)}
              onClick={() => set({ blocks: toggle(pk.blocks, b.id) })}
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
        Και οι θέσεις που δεν έχουν κανέναν (όχι με φίλτρο θαλάμου ή Σ.Ι.)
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

// «Από» / «Στρατιώτες» and «Για ποια μέρα»
function fromRow(k: StepPickModel) {
  const { r, upd, pk, linked, people, views, fromVal, sub } = k;
  return (
    <div className="field-row">
      {linked ? (
        <div className="field">
          <label className="field__label" htmlFor="p-from">
            Στρατιώτες
          </label>
          <Select
            id="p-from"
            className="ui-select"
            value={pk.view ? 'v:' + pk.view : 'all'}
            onChange={(e) => setFrom(k, e.target.value)}
          >
            <option value="all">Όλοι σε δύναμη</option>
            {views.map((v) => (
              <option key={v.id} value={'v:' + v.id}>
                {'Λίστα: '}
                {v.name}
              </option>
            ))}
          </Select>
        </div>
      ) : people ? (
        <div className="field">
          <label className="field__label" htmlFor="p-from">
            Από
          </label>
          <Select id="p-from" className="ui-select" value={fromVal} onChange={(e) => setFrom(k, e.target.value)}>
            <option value="all">Όλοι σε δύναμη</option>
            <option value="inactive">Εκτός δύναμης</option>
            {views.map((v) => (
              <option key={v.id} value={'v:' + v.id}>
                {'Λίστα: '}
                {v.name}
              </option>
            ))}
          </Select>
        </div>
      ) : (
        <div className="field">
          <label className="field__label" htmlFor="p-from">
            Από
          </label>
          <Select id="p-from" className="ui-select" value={fromVal} onChange={(e) => setFrom(k, e.target.value)}>
            <option value="all">Όλα τα στελέχη</option>
            <option value="present">Παρόντα τη μέρα (χωρίς κατάσταση)</option>
          </Select>
        </div>
      )}
      {!sub && (
        <div className="field">
          <span className="field__label">Για ποια μέρα</span>
          <Segmented
            small={true}
            value={r.day}
            onChange={(day) => upd({ day })}
            items={[
              { value: 'today', label: 'Σήμερα' },
              { value: 'tomorrow', label: 'Αύριο' },
              { value: 'ask', label: 'Ρώτα κάθε φορά' },
            ]}
          />
        </div>
      )}
    </div>
  );
}

// «Θάλαμοι» and «Σ.Ι.» of soldiers
function roomsPart({ state, pk, set }: StepPickModel) {
  return (
    <>
      <div>
        <span className="field__label">
          {'Θάλαμοι '}
          <small className="muted">(κανένας = όλοι)</small>
        </span>
        <div className="rep-chips">
          {roomList(state).map((n) => (
            <button
              key={n}
              type="button"
              className="ui-chip ui-chip--sm"
              aria-pressed={!!pk.rooms?.includes(n)}
              onClick={() => set({ rooms: toggle(pk.rooms, n) })}
            >
              Θ{n}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="field__label">
          {'Σ.Ι. '}
          <small className="muted">(κανένα = όλα)</small>
        </span>
        <div className="rep-chips">
          {siCombos(state.settings.lists?.si).map((s) => (
            <button
              key={s}
              type="button"
              className="ui-chip ui-chip--sm"
              aria-pressed={!!pk.si?.includes(s)}
              onClick={() => set({ si: toggle(pk.si, s) })}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

// «Πάντα μέσα» and «Ποτέ σε αυτό το έντυπο»
function alwaysPart({ pk, set }: StepPickModel) {
  return (
    <div className="field-row">
      <div className="field">
        <label className="field__label" htmlFor="p-always">
          {'Πάντα μέσα '}
          <small className="muted">(ό,τι κι αν λένε τα φίλτρα)</small>
        </label>
        <PersonPicker
          id="p-always"
          multiple={true}
          value={pk.always || []}
          onChange={(always: number[]) => set({ always, never: (pk.never || []).filter((x) => !always.includes(x)) })}
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="p-never">
          Ποτέ σε αυτό το έντυπο
        </label>
        <PersonPicker
          id="p-never"
          multiple={true}
          value={pk.never || []}
          onChange={(never: number[]) => set({ never, always: (pk.always || []).filter((x) => !never.includes(x)) })}
        />
      </div>
    </div>
  );
}

/** Step 4 for one table: the choices at the left, the list «Μπαίνουν» at the right. */
export function StepPick(props: StepPickProps) {
  const k = useStepPick(props);
  const { r, upd, p, bsrc, pk, set, people, status, soldiers, duty, wmove, counted, multi } = k;
  return (
    <div className="rep-pick">
      <div className="stack">
        {status && statusPart(k)}
        {duty && dutyPart(k)}
        {wmove && wmovePart(k)}
        {r.kind === 'weapon' && weaponPart(k)}
        {fromRow(k)}
        {people && !multi && filtOne(k)}
        {people && multi && filtMulti(k)}
        {soldiers && roomsPart(k)}
        <EidChips pk={pk} set={set} cadre={!soldiers} />
        <EkeChips pk={pk} set={set} on={soldiers} />
        {soldiers && <ReligionChips pk={pk} set={set} />}
        {people && alwaysPart(k)}
        {counted && howMany(k)}
        {pk.mode === 'random' && randomOpts(k)}
        <div className="rep-opts">
          <span className="field__label">Σειρά στο έντυπο</span>
          <Segmented
            small={true}
            value={r.sort}
            onChange={(sort) => upd({ sort })}
            items={bsrc ? sortsOf(r.kind).filter((x) => x.value !== 'pick') : sortsOf(r.kind)}
          />
        </div>
      </div>
      <PickList
        p={p}
        kind={r.kind}
        onNever={(id: number) =>
          set({ never: [...(pk.never || []), id], always: (pk.always || []).filter((x) => x !== id) })
        }
      />
    </div>
  );
}
