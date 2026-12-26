// The «Στοιχεία υπηρεσιών» dialog of a cadre member (Michael, 17/11, a sergeant's proposal).
// Purpose: `DutyPersonDialog` sets the group of the duties of the cadre, the own monthly limit and the restrictions of one
//   member (light duties «none» or «only», no 24-hour duties, weekdays he does not want).
// Does NOT: keep the draft (model/useDutyPersonForm.ts) or decide who may do a duty (core/cadre/dutyEligible.ts).
// Owner layer: renderer/features/cadre-edit. Why: ported from main (screens/cadreDuty.ts); the cadre card and the duty
//   view both open it, so it sits in a feature.
// Covering test: test/cadre-duty-screens.test.ts.
import { DOW_INI, DOW_ORDER } from '../../../../shared/cadreDuty';
import { rankTxt } from '../../../../shared/ranks';
import type { Cadre } from '../../../../shared/domain';
import { useReadOnly, useStore, Writable } from '../../../shared/model';
import { fnShown } from '../../../shared/lib/functions';
import { Alert, Button, DateField, Dialog, Select, Why, type ValueEvent } from '../../../shared/ui';
import { useDutyPersonForm, type DutyPersonDraft } from '../model/useDutyPersonForm';

/** The weekday names, Sunday first (the same order as `weekday()`). */
export const DOW_FULL = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];

type Draft = ReturnType<typeof useDutyPersonForm> & { ro: boolean; seats: boolean };

/** A date box that is grey until its check box is on. */
function UntilDate({
  id,
  value,
  on,
  disabled,
}: {
  id: string;
  value: string;
  on: (v: string) => void;
  disabled: boolean;
}) {
  return (
    <DateField
      id={id}
      className="ui-input"
      disabled={disabled}
      style={{ maxWidth: '150px' }}
      value={value}
      onChange={(e: ValueEvent) => on(e.target.value || '')}
    />
  );
}

/** The three restrictions with their dates. */
function Restrictions({ d }: { d: Draft }) {
  const { f, set, cfg, ro } = d;
  const all = cfg.groups.flatMap((g) => g.services);
  const toggle = (id: string) =>
    set('onlySvc', f.onlySvc.includes(id) ? f.onlySvc.filter((x) => x !== id) : [...f.onlySvc, id]);
  return (
    <div className="field">
      <span className="field__label">Περιορισμοί</span>
      <label className="check duty__row">
        <input type="checkbox" disabled={ro} checked={f.none} onChange={(e) => set('none', e.target.checked)} />
        <span>
          Ελαφράς υπηρεσίας: <b>καμία υπηρεσία</b>
        </span>{' '}
        ως <UntilDate id="dp-n" value={f.noneUntil} on={(v) => set('noneUntil', v)} disabled={ro || !f.none} />
      </label>
      <label className="check duty__row">
        <input type="checkbox" disabled={ro} checked={f.only} onChange={(e) => set('only', e.target.checked)} />
        <span>
          Ελαφράς υπηρεσίας: <b>μόνο</b>
        </span>{' '}
        ως <UntilDate id="dp-o" value={f.onlyUntil} on={(v) => set('onlyUntil', v)} disabled={ro || !f.only} />
      </label>
      {f.only && (
        <div className="duty__chips">
          {all.length ? (
            all.map((v) => (
              <button
                key={v.id}
                type="button"
                className="ui-chip"
                disabled={ro}
                aria-pressed={f.onlySvc.includes(v.id)}
                onClick={() => toggle(v.id)}
              >
                {v.short} · {v.name}
              </button>
            ))
          ) : (
            <span className="muted">Δεν υπάρχουν υπηρεσίες.</span>
          )}
        </div>
      )}
      <label className="check duty__row">
        <input type="checkbox" disabled={ro} checked={f.no24} onChange={(e) => set('no24', e.target.checked)} />
        <span>
          <b>Όχι 24ωρες</b> (π.χ. μητέρα) ως
        </span>{' '}
        <UntilDate id="dp-24" value={f.no24Until} on={(v) => set('no24Until', v)} disabled={ro || !f.no24} />
      </label>
      {f.no24 && (
        <input
          className="ui-input"
          aria-label="Αιτία"
          disabled={ro}
          placeholder="π.χ. μητέρα: η μέρα που το παιδί κλείνει την ηλικία του κανόνα"
          value={f.no24Why}
          onChange={(e) => set('no24Why', e.target.value)}
        />
      )}
      <span className="field__help">Χωρίς ημερομηνία: ισχύει μέχρι να το αλλάξεις.</span>
    </div>
  );
}

/** The group and the own limit. */
function GroupLimit({ c, d }: { c: Cadre; d: Draft }) {
  const { f, set, cfg, lim, ro } = d;
  return (
    <>
      <div className="field">
        <label className="field__label" htmlFor="dp-g">
          Ομάδα
        </label>
        <Select
          id="dp-g"
          className="ui-input"
          disabled={ro}
          value={f.group}
          onChange={(e: ValueEvent) => set('group', e.target.value)}
        >
          <option value="">{d.seats ? 'Καμία (μόνο με το χέρι στις θέσεις των στρατιωτών)' : 'Καμία'}</option>
          {cfg.groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </Select>
      </div>
      {f.group && f.more.length > 0 && (
        <p className="note" data-more-groups="">
          Είναι και στις ομάδες: {f.more.map((id) => cfg.groups.find((g) => g.id === id)?.name || id).join(', ')}.
          Αλλάζουν στη σελίδα Στελέχη › Υπηρεσίες › Ομάδες.
        </p>
      )}
      <div className="field">
        <span className="field__label">Όριο τον μήνα</span>
        <div className="duty__row">
          <Select
            className="ui-input"
            aria-label="Όριο τον μήνα"
            disabled={ro}
            style={{ maxWidth: '280px' }}
            value={f.own ? 'own' : 'all'}
            onChange={(e: ValueEvent) => set('own', e.target.value === 'own')}
          >
            <option value="all">
              Όπως όλοι ({lim ? lim.base + '+' + lim.extra : ''}
              {c.monthMax ? ', ΕΠΟΠ/ΟΒΑ: ' + c.monthMax : ''})
            </option>
            <option value="own">Δικός του αριθμός…</option>
          </Select>
          {f.own && (
            <input
              className="ui-input"
              aria-label="Δικός του αριθμός"
              disabled={ro}
              type="number"
              min="0"
              max="31"
              style={{ maxWidth: '90px' }}
              value={f.limit}
              onChange={(e) => set('limit', e.target.value)}
            />
          )}
        </div>
      </div>
    </>
  );
}

/** The weekday buttons. */
function Weekdays({ f, set, ro }: { f: DutyPersonDraft; set: Draft['set']; ro: boolean }) {
  return (
    <div className="field">
      <span className="field__label">Μέρες της εβδομάδας που δεν θέλει</span>
      <div className="duty__chips">
        {DOW_ORDER.map((d) => (
          <button
            key={d}
            type="button"
            className="ui-chip duty__dow"
            disabled={ro}
            aria-pressed={f.noDow.includes(d)}
            aria-label={DOW_FULL[d]}
            onClick={() => set('noDow', f.noDow.includes(d) ? f.noDow.filter((x) => x !== d) : [...f.noDow, d])}
          >
            {DOW_INI[d]}
          </button>
        ))}
      </div>
      <span className="field__help">Και συγκεκριμένες μέρες, στο Πρόγραμμα αδειών με ✕.</span>
    </div>
  );
}

/** Props of `DutyPersonDialog`. */
export interface DutyPersonDialogProps {
  c: Cadre;
  onClose: () => void;
}

/** The dialog. */
export function DutyPersonDialog({ c, onClose }: DutyPersonDialogProps) {
  // opened from a read-only office it only shows (Office levels 1.7): every field is disabled, nothing to lose on close
  const { state } = useStore();
  // «θέσεις των στρατιωτών» are the «Υπηρεσίες» of the soldiers
  const seats = fnShown(state.settings, 'guard');
  const d = { ...useDutyPersonForm(c, onClose), ro: useReadOnly(), seats };
  const { f, set, dirty, bad, save, ro } = d;
  return (
    <Dialog
      title={'Στοιχεία υπηρεσιών · ' + rankTxt(c) + ' ' + c.last + ' ' + c.first}
      onClose={onClose}
      dirty={!ro && dirty && 'Δεν αποθηκεύτηκαν οι αλλαγές. Αν κλείσεις, χάνονται.'}
      footer={
        <>
          <Why text={bad && 'Έλεγξε το όριο και τις υπηρεσίες'} />
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Writable>
            <Button disabled={bad} why="Έλεγξε το όριο και τις υπηρεσίες" onClick={save}>
              Αποθήκευση
            </Button>
          </Writable>
        </>
      }
    >
      <GroupLimit c={c} d={d} />
      <Restrictions d={d} />
      <Weekdays f={f} set={set} ro={ro} />
      <Alert tone="info">
        <span>
          Ο ακριβής κανόνας της Ταξιαρχίας για ελαφράς υπηρεσίας και μητέρες (ηλικία παιδιού, ποιες υπηρεσίες) είναι
          ρύθμιση, όχι κώδικας: το γράφεις εδώ ανά άτομο, και οι ομάδες, τα όρια και η ανάπαυση αλλάζουν στα Στελέχη
          › Υπηρεσίες στελεχών › «Ομάδες» και «Όρια».
        </span>
      </Alert>
    </Dialog>
  );
}
