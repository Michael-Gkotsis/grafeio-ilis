// The form fields of one service in five sections (main #531): name, numbers, people per number, who, active; hours;
// weapon; «Πότε ισχύει»; ΗΚΑΙ column and codes.
// Purpose: `BlockForm` draws the fields of `useBlockForm`; the same markup serves «Νέα υπηρεσία» and «Επεξεργασία».
// Does NOT: hold the state (`useBlockForm` does) or save (the dialogs do).
// Owner layer: renderer/features/duty-blocks. Why: moved verbatim from renderer/blockForm.ts (Phase 6, Ρυθμίσεις S3).
// Covering test: test/screens-dialogs-forms.test.ts, test/ux-names.test.ts.
import { useState, type ChangeEvent } from 'react';
import { MAX_NUMS, MAX_PER } from '../../../../shared/domain';
import { HoursField, type HoursMode, type ShiftForm } from '../../../common';
import { WhenField } from './WhenField';
import { StayField } from './StayField';
import { Alert, GoLink, RangeField, Select, type ValueEvent } from '../../../shared/ui';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { tipProps } from '../../../shared/lib/fieldTips';
import { useStore } from '../../../shared/model';
import { armsTitle, h24Label } from '../model/steps';
import { isFullDay } from '../model/view';
import { FULL_DAY } from '../../../../core/model/shifts';
import type { BlockFormState } from '../model/useBlockForm';
import { WhoField } from './WhoField';
import { EssoShareField } from './EssoShareField';
import { WithPostField } from './WithPostField';
import { MixField } from './MixField';
import { NeedField } from './NeedField';
import { FormSec } from './FormSec';
import { BlockGlance } from './BlockGlance';
import { badSections, glanceOf, type SecId } from '../model/glance';
import { HK_A, OWN_COL_TAG, SVC_KOL_COLS, svcDefault, type HkColDef } from '../../../../shared/ranks';
import { GR, clampCount, shapeInfo } from '../model/view';

type Input = ChangeEvent<HTMLInputElement>;

const HK_TIP =
  'Με στήλη απόντων η υπηρεσία είναι εκτός στρατοπέδου: όσοι είναι σε αυτήν μετρούν απόντες στην ΗΚΑΙ (στη στήλη ' +
  'που διάλεξες), στη Δύναμη και στο Σήμερα';
const HK_TIP_ARMS = ', και το όπλο που παίρνουν μαζί τους γράφεται ΑΠΩΝ στην Κατάσταση οπλισμού.';
/** What the `RangeField` combo hands to `onChange`: a text input event or a picked option. */
type Typed = { target: { value: string } };

// The link is a function (a fresh element per render, like the markup before) and comes before the first help
// text on purpose: test/ux-names.test.ts reads the source text and wants a GoLink, never plain «Ρυθμίσεις › …».
const blocksLink = () => (
  <GoLink view="guard" params={{ gopen: 'blocks' }}>
    Υπηρεσίες › Ρύθμιση
  </GoLink>
);

/** The code of each post, with the code errors of this service and the warnings about other ones. */
function codesField({ shown, f, set, errs, others }: BlockFormState) {
  return (
    <div className="field">
      <span className="field__label" {...tipProps('block.codes')}>
        Κωδικός στον έλεγχο υπηρεσιών
      </span>
      <div className="settings-grid">
        {shown.map((x) => (
          <label key={x.k} className="field">
            <span className="field__help">{x.label}</span>
            <input
              className="ui-input"
              maxLength={8}
              value={f.codes[x.k] ?? ''}
              placeholder="αυτόματα"
              onChange={(e: Input) => set({ codes: { ...f.codes, [x.k]: e.target.value } })}
            />
          </label>
        ))}
      </div>
      <span className="field__help">
        Αυτό γράφεται στο κελί της μέρας (π.χ. Θ1α) και έτσι διαβάζεται πίσω. Το σκέτο γράμμα (Θ, Μ, Σ) σημαίνει
        υπηρεσία χωρίς θέση. Νέες θέσεις παίρνουν μόνες τους κωδικό.
      </span>
      {errs.map((t) => (
        <Alert key={t} tone="bad">
          <span>{t}</span>
        </Alert>
      ))}
      {others.length > 0 && (
        <Alert tone="warn">
          <span>Σε άλλες υπηρεσίες (δεν εμποδίζει την αποθήκευση): {others.join(' · ')}</span>
        </Alert>
      )}
    </div>
  );
}

/** Name, «Νούμερα» and «Άτομα σε κάθε νούμερο». */
export function nameRow({ f, set }: BlockFormState, id: string) {
  return (
    <div className="field-row" style={{ alignItems: 'flex-end' }}>
      <div className="field" style={{ flex: '2 1 180px', minWidth: 0 }}>
        <label className="field__label" htmlFor={id + '-n'}>
          Όνομα *
        </label>
        <input
          id={id + '-n'}
          className="ui-input"
          data-autofocus=""
          placeholder="π.χ. Πύλη, Σκοπιά ΤΑΕ"
          value={f.name}
          onChange={(e: Input) => set({ name: e.target.value })}
        />
      </div>
      <div className="field" style={{ flex: '1 1 100px', minWidth: 0 }}>
        <label className="field__label nw" htmlFor={id + '-c'} data-tip={'Από 1 ως ' + MAX_NUMS}>
          Νούμερα
        </label>
        <input
          id={id + '-c'}
          type="number"
          min="1"
          max={MAX_NUMS}
          className="ui-input"
          value={f.nums}
          onChange={(e: Input) => set({ nums: clampCount(+e.target.value, MAX_NUMS) })}
        />
      </div>
      <div className="field" style={{ flex: '1 1 190px', minWidth: 0 }}>
        <label className="field__label nw" htmlFor={id + '-p'} data-tip={'1 = ένας, 2 = ζεύγος… ως ' + MAX_PER}>
          Άτομα σε κάθε νούμερο
        </label>
        <input
          id={id + '-p'}
          type="number"
          min="1"
          max={MAX_PER}
          className="ui-input"
          value={f.per}
          onChange={(e: Input) => set({ per: clampCount(+e.target.value, MAX_PER) })}
        />
      </div>
    </div>
  );
}

/** «Θέσεις: 3 νούμερα × 2 άτομα = 6» with one chip per number. */
export function shapePreview({ f, nums }: BlockFormState, info: ReturnType<typeof shapeInfo>) {
  return (
    <div className="bfshape" aria-live="polite">
      <b>
        Θέσεις: {f.nums} {f.nums === 1 ? 'νούμερο' : 'νούμερα'} × {f.per} {f.per === 1 ? 'άτομο' : 'άτομα'}
        {' = '}
        {info.total}
      </b>
      <div className="bfchips">
        {nums.map((x) => (
          <span key={x} className="bfchip">
            <b>{x}</b>
            {f.per > 1 ? ' ' + GR.slice(0, f.per).join(' · ') : ''}
          </span>
        ))}
      </div>
      {f.per > 1 && (
        <small>
          Τα άτομα του ίδιου νούμερου φυλάνε μαζί τις ίδιες ώρες (όπως οι σκοποί της ίδιας σκοπιάς). Ο καθένας μετρά μία
          υπηρεσία.
        </small>
      )}
      {info.dropsPosts ? (
        <small>Όσες θέσεις φύγουν κρατούν το ιστορικό τους και δεν μπαίνουν πια στις Θέσεις.</small>
      ) : null}
    </div>
  );
}

/** The hint about the template boxes of the ΦΡΟΥΡΑ (more numbers than boxes, or fewer). */
export function boxHints({ f }: BlockFormState, info: ReturnType<typeof shapeInfo>) {
  const { boxes } = info;
  return (
    <>
      {boxes != null && f.nums > boxes && (
        <Alert tone="info">
          <span>
            Το έντυπο έχει κουτιά για <b>{boxes}</b> {boxes === 1 ? 'νούμερο' : 'νούμερα'}. Ο πίνακας «{info.tableName}»
            στο Excel μεγαλώνει προς τα κάτω: το <b>{boxes + 1}ο</b>
            {f.nums > boxes + 1 ? ' και τα επόμενα μπαίνουν' : ' μπαίνει'} στον ίδιο πίνακα, με την ίδια διάταξη και
            αρίθμηση.
          </span>
        </Alert>
      )}
      {info.underBoxes && (
        <Alert tone="info">
          <span>Με λιγότερα νούμερα τα τελευταία κουτιά του εντύπου μένουν κενά.</span>
        </Alert>
      )}
    </>
  );
}

/** The hours of an existing block, one range per number (a new block has one range for all). */
export function fixedHours({ b, f, set, nums, labels }: BlockFormState, id: string) {
  if (!b) {
    return (
      <RangeField
        id={id + '-h'}
        aria-label="Ώρες"
        placeholder="π.χ. 08:00-20:00"
        value={f.hrs[0] || ''}
        onChange={(e: Typed) => set({ hrs: [e.target.value] })}
      />
    );
  }
  return (
    <div className="settings-grid">
      {nums.map((_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: key kept as it was; the number is its position
        <div key={i} className="field">
          <label className="field__help" htmlFor={id + '-h' + i}>
            {labels[i]}
          </label>
          <RangeField
            id={id + '-h' + i}
            placeholder="π.χ. 07:30-08:00"
            value={f.hrs[i] ?? f.hrs[0] ?? ''}
            onChange={(e: Typed) =>
              set({
                hrs: Array.from({ length: Math.max(f.hrs.length, i + 1) }, (_, j) =>
                  j === i ? e.target.value : (f.hrs[j] ?? f.hrs[0] ?? ''),
                ),
              })
            }
          />
        </div>
      ))}
    </div>
  );
}

/**
 * «24ωρη από την ώρα αλλαγής (13:00–13:00)»: the hours Λ/Υ and Δ/Υ are stored with (`FULL_DAY`, and so their copies). Only a
 * service that has them gets the choice, so the other forms stay as they are; picking it writes the same stored text.
 */
function fullDayChoice({ b, f, set, start }: BlockFormState) {
  if (!b || (b.kind !== 'ly' && !b.posts.some((p) => p.hrs === FULL_DAY))) return undefined;
  return {
    on: isFullDay(f),
    label: h24Label(start),
    help: 'Ακολουθεί την ώρα αλλαγής. Την αλλάζεις στους Κανόνες › Ώρες.',
    pick: () => set({ mode: 'fixed', hrs: Array.from({ length: f.nums }, () => FULL_DAY) }),
  };
}

/** The user's own ΗΚΑΙ columns of one group as options (Michael 17/11), tagged so they are not mistaken for the base ones. */
const ownOptions = (own: HkColDef[], grp: 'kol' | 'abs') =>
  own
    .filter((x) => x.grp === grp)
    .map((x) => (
      <option key={x.key} value={x.key}>
        {x.name + OWN_COL_TAG}
      </option>
    ));

/** «Στήλη ΗΚΑΙ»: where the people of this duty count; an absent column makes the duty outside the camp. */
export function hkColRow({ b, f, set, own }: BlockFormState, id: string, weapons = true) {
  return (
    <div className="field" style={{ maxWidth: '360px' }}>
      <label className="field__label" htmlFor={id + '-k'} {...tipProps('block.hkCol')}>
        Στήλη ΗΚΑΙ
      </label>
      <Select
        id={id + '-k'}
        className="ui-input"
        value={f.hkCol}
        onChange={(e: ValueEvent) => set({ hkCol: e.target.value })}
      >
        <option value="">Υπηρεσία εντός στρατοπέδου (όπως σήμερα)</option>
        <optgroup label="Κωλυόμενοι · εντός στρατοπέδου">
          {SVC_KOL_COLS.filter(([k]) => k !== svcDefault(b?.kind || 'other')).map(([k, , full]) => (
            <option key={k} value={k}>
              {full}
            </option>
          ))}
          {ownOptions(own, 'kol')}
        </optgroup>
        <optgroup label="Απόντες · εκτός στρατοπέδου">
          {HK_A.map(([k, , full]) => (
            <option key={k} value={k}>
              {full}
            </option>
          ))}
          {ownOptions(own, 'abs')}
        </optgroup>
      </Select>
      <span className="field__help" data-tip={HK_TIP + (weapons ? HK_TIP_ARMS : '.')}>
        {'Με στήλη απόντων η υπηρεσία είναι εκτός στρατοπέδου: μετρούν απόντες στην ΗΚΑΙ, στη Δύναμη και στο Σήμερα' +
          (weapons ? ', και το όπλο γράφεται ΑΠΩΝ.' : '.')}
      </span>
    </div>
  );
}

/** «Ενεργή» (in «Βασικά»). */
function activeRow({ f, set }: BlockFormState) {
  return (
    <label className="rule">
      <input
        type="checkbox"
        className="ui-check"
        checked={f.active}
        onChange={(e: Input) => set({ active: e.target.checked })}
      />
      <span>
        <b>Ενεργή</b>
        <small>
          {
            'Ανενεργή δεν μπαίνει στις θέσεις, στην αυτόματη συμπλήρωση και στο έντυπο, ώσπου να την ενεργοποιήσεις στις '
          }
          {blocksLink()}.
        </small>
      </span>
    </label>
  );
}

/** Props of `BlockForm`. */
export interface BlockFormProps {
  form: BlockFormState;
  /** Prefix of the field ids (`nb` for a new service, `eb` for an edit). */
  id: string;
}

/**
 * The fields of one service in five sections (main #531, Michael 3/12), one open at a time, under «Με μια ματιά»:
 * Βασικά · Ώρες · Όπλο · Πότε ισχύει (edit only) · ΗΚΑΙ και κωδικοί. Both dialogs open on «Βασικά».
 */
export function BlockForm({ form, id }: BlockFormProps) {
  const { b, f, set, labels, rotB, start, shown, own, errs } = form;
  const [sec, setSec] = useState<SecId>('basic');
  const { state } = useStore();
  const shows = dutyShows(state.settings);
  const codes = codesField(form);
  const info = shapeInfo(b, f);
  const g = glanceOf(f, b, shown, own, shows, state.ownFields);
  const bad = badSections(f, errs);
  const part = (s: SecId, n: number, title: string, sum: string) => ({
    id: id + '-s' + n,
    title,
    sum,
    open: sec === s,
    onOpen: () => setSec(s),
    bad: bad[s],
  });
  return (
    <div className="block-form">
      <BlockGlance g={g} f={f} edit={!!b} />
      <FormSec {...part('basic', 1, 'Βασικά', g.basic)}>
        {nameRow(form, id)}
        {shapePreview(form, info)}
        {boxHints(form, info)}
        {(shows.cadre || b?.who === 'cadre') && <WhoField form={form} id={id} />}
        <WithPostField form={form} />
        <EssoShareField form={form} />
        {activeRow(form)}
      </FormSec>
      <FormSec {...part('hours', 2, 'Ώρες', g.hours)}>
        <HoursField
          id={id}
          mode={f.mode}
          setMode={(mode: HoursMode) => set(mode === 'fixed' && isFullDay(f) ? { mode, hrs: [''] } : { mode })}
          sh={f.sh}
          setSh={(sh: ShiftForm) => set({ sh })}
          labels={labels}
          rot={rotB}
          start={start}
          fixed={fixedHours(form, id)}
          h24={fullDayChoice(form)}
        />
      </FormSec>
      <FormSec {...part('arms', 3, armsTitle(shows.weapons), g.need ? g.arms + ' · ' + g.need : g.arms)}>
        <MixField form={form} id={id} open={sec === 'arms'} weapons={shows.weapons} />
        <NeedField form={form} id={id} />
      </FormSec>
      {b && (
        <FormSec {...part('when', 4, 'Πότε ισχύει', g.when)}>
          <WhenField form={form} id={id} />
          <StayField form={form} id={id} />
        </FormSec>
      )}
      {(shows.hkai || b) && (
        <FormSec {...part('codes', 5, shows.hkai ? 'ΗΚΑΙ και κωδικοί' : 'Κωδικοί', g.codes)}>
          {shows.hkai && hkColRow(form, id, shows.weapons)}
          {b && codes}
        </FormSec>
      )}
    </div>
  );
}
