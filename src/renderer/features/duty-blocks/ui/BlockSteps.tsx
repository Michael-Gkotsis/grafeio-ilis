// «Νέα υπηρεσία» in 4 steps with a review (UX v2 step 4, plan mockups 37–39, rule R13): the same fields as `BlockForm`,
//   one step at a time, and a last step that reads the result back in a sentence.
// Purpose: `BlockSteps` draws the row of steps and the open step; `useBlockForm` keeps the state, `AddBlockDialog` the
//   open step and the buttons.
// Does NOT: save (the dialog does), decide a field (model/steps.ts has the rules) or edit a service (`BlockForm` does).
// Owner layer: renderer/features/duty-blocks. Why: the five sections of `BlockForm` stay for editing; a new service
//   has few things to decide, so it goes in 4 steps, in view, with a start from a service that exists.
// Covering test: test/ux-new-service-steps.test.ts, test/screens-dialogs-forms.test.ts.
import { HoursField, type HoursMode, type ShiftForm } from '../../../common';
import { cx } from '../../../shared/lib/cx';
import { Select, Switch, type ValueEvent } from '../../../shared/ui';
import type { BlockDef } from '../../../../shared/domain';
import { glanceOf } from '../model/glance';
import { dutyShows } from '../../../shared/lib/dutyShows';
import {
  copyFrom,
  h24Help,
  h24Label,
  h24Range,
  isH24,
  reviewText,
  stepsOf,
  armsTitle,
  type StepKey,
  type WhenPick,
} from '../model/steps';
import { isFullDay } from '../model/view';
import type { ISODate } from '../../../../shared/dates';
import type { BlockFormState } from '../model/useBlockForm';
import type { PlaceState } from '../model/usePlace';
import { BlockGlance } from './BlockGlance';
import { CodeRow } from './CodeRow';
import { FromField } from './FromField';
import { PlaceStep } from './PlaceStep';
import { boxHints, fixedHours, hkColRow, nameRow, shapePreview } from './BlockForm';
import { MixField } from './MixField';
import { NeedField } from './NeedField';
import { WhoField } from './WhoField';
import { shapeInfo } from '../model/view';
import { useStore } from '../../../shared/model';
import { tipProps } from '../../../shared/lib/fieldTips';

/** Props of `BlockSteps`. */
export interface BlockStepsProps {
  form: BlockFormState;
  /** Prefix of the field ids (`nb`). */
  id: string;
  step: StepKey;
  onStep: (s: StepKey) => void;
  /** The services of this form that can be the start («Όπως μια υπηρεσία που έχω ήδη»). */
  others: BlockDef[];
  phaseLabel: string;
  /** «Από πότε;» of the last step: the answer, its change, the day it means and tomorrow (for its words). */
  when: WhenPick;
  onWhen: (w: WhenPick) => void;
  from: ISODate | '';
  tomorrow: ISODate;
  /** The step «Στο χαρτί» (PC.4a); without it the dialog has 4 steps, as the wizard «Οδηγός υπηρεσιών» does. */
  place?: PlaceState;
}

/** The row of the 4 (or 5) steps: the open one is marked; a step can be opened at any time (the fields keep their values). */
function stepRow(step: StepKey, onStep: (s: StepKey) => void, placed: boolean, weapons: boolean) {
  return (
    <ol className="new-steps" aria-label="Βήματα">
      {stepsOf(placed).map(([k, title], i) => (
        <li key={k} className={cx('new-steps__li', k === step && 'is-on')}>
          <button
            type="button"
            className="new-steps__btn"
            aria-current={k === step ? 'step' : undefined}
            onClick={() => onStep(k)}
          >
            <span className="new-steps__n">{i + 1}</span>
            {k === 'arms' ? armsTitle(weapons) : title}
          </button>
        </li>
      ))}
    </ol>
  );
}

/** «Όπως μια υπηρεσία που έχω ήδη»: copies the hours and the weapon of the one picked. */
function copyRow(form: BlockFormState, others: BlockDef[], lists: Parameters<typeof copyFrom>[2], weapons: boolean) {
  if (!others.length) return null;
  return (
    <div className="field" style={{ maxWidth: '360px' }}>
      <label className="field__label" htmlFor="nb-copy" {...tipProps(weapons ? 'block.copy' : 'block.copyHours')}>
        Όπως μια υπηρεσία που έχω ήδη
      </label>
      <Select
        id="nb-copy"
        className="ui-input"
        value=""
        onChange={(e: ValueEvent) => {
          const from = others.find((x) => x.id === e.target.value);
          if (from) form.set(copyFrom(form.f, from, lists));
        }}
      >
        <option value="">Ξεκίνα από την αρχή</option>
        {others.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name}
          </option>
        ))}
      </Select>
      <span className="field__help">
        {weapons
          ? 'Παίρνει τις ώρες και το όπλο της. Όνομα, θέσεις και ποιοι την κάνουν τα γράφεις εσύ.'
          : 'Παίρνει τις ώρες της και αν είναι ένοπλη. Όνομα και θέσεις τα γράφεις εσύ.'}
      </span>
    </div>
  );
}

/** The 4 steps; the steps that are not open stay in the page, hidden, so nothing typed is lost. */
export function BlockSteps({
  form,
  id,
  step,
  onStep,
  others,
  phaseLabel,
  when,
  onWhen,
  from,
  tomorrow,
  place,
}: BlockStepsProps) {
  const { state } = useStore();
  const { f, set, labels, rotB, start, shown, own } = form;
  const info = shapeInfo(undefined, f);
  const shows = dutyShows(state.settings);
  const g = glanceOf(f, undefined, shown, own, shows, state.ownFields);
  return (
    <div className="block-steps">
      {stepRow(step, onStep, !!place, shows.weapons)}
      <section hidden={step !== 'name'} className="block-steps__step">
        {copyRow(form, others, state.settings.lists, shows.weapons)}
        {nameRow(form, id)}
        <CodeRow form={form} id={id} />
        {shapePreview(form, info)}
        {boxHints(form, info)}
        {shows.cadre && <WhoField form={form} id={id} />}
      </section>
      <section hidden={step !== 'hours'} className="block-steps__step">
        <HoursField
          id={id}
          mode={f.mode}
          setMode={(mode: HoursMode) =>
            set(mode === 'fixed' && (isH24(f, start) || isFullDay(f)) ? { mode, hrs: [''] } : { mode })
          }
          h24={{
            on: isH24(f, start) || isFullDay(f), // a copy of Λ/Υ brings the stored whole day
            label: h24Label(start),
            help: h24Help(start),
            pick: () => set({ mode: 'fixed', hrs: [h24Range(start)] }),
          }}
          sh={f.sh}
          setSh={(sh: ShiftForm) => set({ sh })}
          labels={labels}
          rot={rotB}
          start={start}
          fixed={fixedHours(form, id)}
        />
      </section>
      <section hidden={step !== 'arms'} className="block-steps__step">
        <MixField form={form} id={id} open={step === 'arms'} weapons={shows.weapons} />
        <NeedField form={form} id={id} />
      </section>
      {place && (
        <section hidden={step !== 'place'} className="block-steps__step">
          <PlaceStep place={place} name={f.name} seats={shown.length} id={id} />
        </section>
      )}
      <section hidden={step !== 'review'} className="block-steps__step">
        <p className="block-steps__review">{reviewText(f, g, phaseLabel, from)}</p>
        <FromField value={when} onChange={onWhen} tomorrow={tomorrow} id={id} />
        <BlockGlance g={g} f={f} edit={false} />
        <p className="field__help">
          Η νέα υπηρεσία μετρά ως δική της: δική της στήλη στον Έλεγχο υπηρεσιών, στη σειρά δικαιοσύνης, στο «Ποιος
          κάνει τι» και στο Excel δυνατοτήτων, όπου την ενεργοποιείς ή απενεργοποιείς για τον καθένα χωριστά.
        </p>
        {shows.hkai && hkColRow(form, id, shows.weapons)}
        <Switch label="Ενεργή" checked={f.active} onChange={(active) => set({ active })}>
          {f.active
            ? 'Ενεργή: μπαίνει στις θέσεις και στην αυτόματη συμπλήρωση'
            : 'Κλειστή: δεν μπαίνει πουθενά ώσπου να την ανοίξεις'}
        </Switch>
      </section>
    </div>
  );
}
