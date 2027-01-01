// Έντυπα › form page, step «Ποιοι μπαίνουν»: the conditions as rows. The step shows only the conditions in use, each
// with its two answers and «Βγάλε»; the others are in the add list «+ Πρόσθεσε όρο», which takes the place of the
// step until the user picks one. The conditions with many values (rooms, Σ.Ι., specialty, ΕΚΕ, religion) are rows too.
// Purpose: `condRows`, `extraRows`, `addRow`, `addView`.
// Does NOT: keep the choices (model/stepPick.ts) or say which conditions exist (model/pickRows.ts, core/reports).
// Owner layer: renderer/pages/reports. Why: Έντυπα redesign step D (plan `designs/entypa-ux-2026-12-05/sxedio.md`
//   section 4.3): from 59 controls on the step to the ones in use.
// Covering test: test/reports-pick-step.test.ts.
import { normGreek } from '../../../../../core/lib/text';
import { condSearchSay, condShown } from '../../model/repShown';
import { roomName } from '../../../../../shared/domain';
import { roomList, setGroupCond } from '../../../../../shared/reports';
import { siCombos } from '../../../../../shared/si';
import { Button, Segmented } from '../../../../shared/ui';
import {
  COND_LISTS,
  extraClear,
  findConds,
  freeConds,
  usedConds,
  type CondDef,
  type ExtraId,
} from '../../model/pickRows';
import { toggle, type StepPickModel } from '../../model/stepPick';
import { addOwnCond, freeOwnFields } from '../../model/ownPick';
import { EidChips, EkeChips } from '../EidChips';
import { ReligionChips } from '../ReligionChips';

type Answer = 'yes' | 'no';

/** The conditions the group `gi` uses: the name, the two answers, «Βγάλε». */
export function condRows({ gs, pk, upd }: StepPickModel, gi: number) {
  const g = gs[gi];
  if (!g) return null;
  return usedConds(g).map((c) => (
    <div key={c.id} className="repick__row">
      <span className="repick__name">{c.label}</span>
      <Segmented<Answer>
        small={true}
        value={g.need.includes(c.id) ? 'yes' : 'no'}
        onChange={(v) => upd({ pick: setGroupCond(pk, gi, c.id, v) })}
        items={[
          { value: 'yes', label: c.yes },
          { value: 'no', label: c.no },
        ]}
      />
      <button
        type="button"
        className="repick__out"
        aria-label={'Βγάλε τον όρο: ' + c.label}
        onClick={() => upd({ pick: setGroupCond(pk, gi, c.id, 'any') })}
      >
        Βγάλε
      </button>
    </div>
  ));
}

// «Θάλαμοι»
function roomChips({ state, pk, set }: StepPickModel) {
  return (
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
            {roomName(state.settings, n)}
          </button>
        ))}
      </div>
    </div>
  );
}

// «Σ.Ι.»
function siChips({ state, pk, set }: StepPickModel) {
  return (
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
  );
}

// the choices of a condition with many values
function extraBody(k: StepPickModel, id: ExtraId) {
  const { pk, set, soldiers } = k;
  if (id === 'rooms') return roomChips(k);
  if (id === 'si') return siChips(k);
  if (id === 'eids') return <EidChips pk={pk} set={set} cadre={!soldiers} />;
  if (id === 'eke') return <EkeChips pk={pk} set={set} on={soldiers} />;
  return <ReligionChips pk={pk} set={set} />;
}

// the conditions with many values on view: those with a value, and those the user opened from the add list
const shownExtras = ({ extras, openX }: StepPickModel) => extras.filter((x) => x.has || openX.includes(x.id));

/** The rows of the conditions with many values that are in use or open. They apply to every group. */
export function extraRows(k: StepPickModel) {
  return shownExtras(k).map((x) => (
    <div key={x.id} className="repick__row repick__row--wide">
      {extraBody(k, x.id)}
      <button
        type="button"
        className="repick__out"
        aria-label={'Βγάλε τον όρο: ' + x.label}
        onClick={() => {
          k.set(extraClear(x.id, k.pk));
          k.showX(x.id, false);
        }}
      >
        Βγάλε
      </button>
    </div>
  ));
}

// what the add list of the group `gi` can still give: its free conditions (soldiers) and the many-value ones not on view
function addChoices(k: StepPickModel, gi: number) {
  const shown = shownExtras(k);
  return {
    conds: k.people && k.gs[gi] ? freeConds(k.gs[gi]).filter((c) => condShown(k.state.settings, c.id)) : [],
    extras: k.extras.filter((x) => !shown.includes(x)),
    own: freeOwnFields(k.state, k.pk, k.soldiers),
  };
}

/** The row «+ Πρόσθεσε όρο» of the group `gi`; nothing when every condition is in use. */
export function addRow(k: StepPickModel, gi: number, empty: boolean) {
  const { conds, extras, own } = addChoices(k, gi);
  if (!conds.length && !extras.length && !own.length) return null;
  return (
    <div className="repick__row repick__row--add">
      <button type="button" className="repick__addbtn" onClick={() => k.openAdd(gi)}>
        + Πρόσθεσε όρο
      </button>
      <small className="muted">
        {empty
          ? 'Τώρα δεν υπάρχει όρος: μπαίνουν όλοι.'
          : 'π.χ. ' + (conds[0]?.yes || extras[0]?.label || own[0]?.name || '').toLowerCase()}
      </small>
    </div>
  );
}

// one part of the add list: its conditions, each with its two answers
function addList(k: StepPickModel, gi: number, title: string, list: CondDef[]) {
  const pick = (c: CondDef, v: Answer) => {
    k.upd({ pick: setGroupCond(k.pk, gi, c.id, v) });
    k.closeAdd();
  };
  return (
    <section key={title}>
      <h4 className="repick__gh">{title}</h4>
      <div className="repick__box">
        {list.map((c) => (
          <div key={c.id} className="repick__row">
            <span className="repick__name">{c.label}</span>
            <span className="repick__ans">
              <Button size="sm" variant="outline" onClick={() => pick(c, 'yes')}>
                {c.yes}
              </Button>
              <Button size="sm" variant="outline" onClick={() => pick(c, 'no')}>
                {c.no}
              </Button>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

// the group «Δικά μου πεδία» of the add list: one press puts the condition of the field in the step
function addOwnList(k: StepPickModel, list: ReturnType<typeof freeOwnFields>) {
  if (!list.length) return null;
  return (
    <section>
      <h4 className="repick__gh">
        {'Δικά μου πεδία'}
        {k.multi ? ' (ισχύουν για όλες τις ομάδες)' : ''}
      </h4>
      <div className="rep-chips">
        {list.map((f) => (
          <button
            key={f.id}
            type="button"
            className="ui-chip"
            onClick={() => {
              k.set(addOwnCond(k.pk, f));
              k.closeAdd();
            }}
          >
            {f.name}…
          </button>
        ))}
      </div>
    </section>
  );
}

/** The add list of the open group: one press on an answer puts the condition in the step. */
export function addView(k: StepPickModel, gi: number) {
  const { q, setQ, closeAdd, showX, multi } = k;
  const { conds, extras, own } = addChoices(k, gi);
  const lists = COND_LISTS.map((l) => ({
    title: l.title,
    list: findConds(
      conds.filter((c) => l.ids.includes(c.id)),
      q,
    ),
  })).filter((l) => l.list.length);
  const t = q.trim().toLowerCase();
  const more = extras.filter((x) => !t || x.label.toLowerCase().includes(t));
  const mine = own.filter((f) => normGreek(f.name).includes(normGreek(q.trim())));
  return (
    <div className="repick__add">
      <div className="repick__addhead">
        <Button variant="ghost" size="sm" onClick={closeAdd}>
          ‹ Πίσω στους όρους
        </Button>
        <input
          className="ui-input repick__find"
          aria-label="Ψάξε όρο"
          placeholder={condSearchSay(k.state.settings)}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <h3 className="repick__addtitle">
        Πρόσθεσε όρο
        {multi ? ' στην ομάδα ' + (gi + 1) : ''}
      </h3>
      <p className="note">Πάτα μια απάντηση. Ο όρος μπαίνει στη λίστα και το χαρτί αλλάζει αμέσως.</p>
      {lists.map((l) => addList(k, gi, l.title, l.list))}
      {more.length > 0 && (
        <section>
          <h4 className="repick__gh">
            {'Με επιλογή από λίστα'}
            {multi ? ' (ισχύουν για όλες τις ομάδες)' : ''}
          </h4>
          <div className="rep-chips">
            {more.map((x) => (
              <button
                key={x.id}
                type="button"
                className="ui-chip"
                onClick={() => {
                  showX(x.id, true);
                  closeAdd();
                }}
              >
                {x.label}…
              </button>
            ))}
          </div>
        </section>
      )}
      {addOwnList(k, mine)}
      {!lists.length && !more.length && !mine.length && <div className="empty">Δεν βρέθηκε όρος με αυτό το όνομα.</div>}
    </div>
  );
}
