// The fields of one soldier, the same in the edit dialog and in the new-soldier one.
// Purpose: `PersonFields` draws rank, origin, Ο/Σ, names, ΑΣΜ, phone, room, Σ.Ι., post, role, ΕΣΣΟ, weapon, flags and notes.
// Does NOT: save anything; the dialog that holds it does.
// Owner layer: renderer/features/person-edit. Why: moved verbatim from screens/people.ts (Phase 5.3c).
// Covering test: test/ux-names.test.ts (texts), test/status-fix.test.ts.
import { useMemo, type ChangeEvent } from 'react';
import { fieldOptions, withCurrent } from '../../../../core/people/fieldLists';
import { HK } from '../../../../shared/unit';
import { listOf, optionsOf } from '../../../../shared/ranks';
import { isEpop } from '../../../../shared/rules';
import { isUnit } from '../../../../shared/mode';
import type { Cadre, Person } from '../../../../shared/domain';
import { tipProps, type TipId } from '../../../shared/lib/fieldTips';
import { fnShown } from '../../../shared/lib/functions';
import { useCapsInput, useStore, type CapsInput } from '../../../shared/model';
import { CapsBadge, ChoiceField } from '../../../shared/ui';
import { RoomField } from './RoomField';
import { SiField } from './SiField';
import { UnitFields } from './UnitFields';

// Τα πεδία ενός στρατιώτη: ίδια στη διόρθωση και στον νέο
/** Props of `PersonFields`. */
export interface PersonFieldsProps {
  x: Person;
  setX: (x: Person) => void;
  id: string;
  isNew?: boolean;
}

/** Options of one text field (`F` below). */
interface FieldOpts {
  type?: string;
  placeholder?: string;
  focus?: boolean;
  num?: boolean;
  nullable?: boolean;
  /** A name-like field: capitals when «Γράφε μόνο κεφαλαία» is on (PE.4). */
  caps?: CapsInput;
  /** PE.5: the tip of the label. */
  tip?: TipId;
  /** Given when the tip text depends on the open functions. */
  st?: Parameters<typeof tipProps>[1];
}

/** One text field of the form (`F` in `PersonFields`). */
function textField(
  { x, setX, id }: Pick<PersonFieldsProps, 'x' | 'setX' | 'id'>,
  k: keyof Person,
  label: string,
  opts: FieldOpts,
) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id + '-' + k} {...tipProps(opts.tip, opts.st)}>
        {label}
        <CapsBadge on={!!opts.caps?.on} />
      </label>
      <input
        id={id + '-' + k}
        className="ui-input"
        type={opts.type || 'text'}
        value={(x as unknown as Record<string, string | number | null | undefined>)[k] ?? ''}
        placeholder={opts.placeholder || ''}
        data-autofocus={opts.focus ? '' : undefined}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          const typed = opts.caps ? opts.caps.text(e) : e.target.value;
          setX({ ...x, [k]: opts.num ? (typed ? Number(typed) : null) : opts.nullable ? typed || null : typed });
        }}
      />
    </div>
  );
}

/** One text field of a soldier that is chosen from a list (PF.2: ΕΣΣΟ, post, role); a new value can be typed. */
function listField(
  { x, setX, id }: Pick<PersonFieldsProps, 'x' | 'setX' | 'id'>,
  k: 'post' | 'role' | 'essos',
  { label, other, ph, options, tip }: { label: string; other: string; ph: string; options: string[]; tip?: TipId },
  caps = false,
) {
  const value = x[k] || '';
  return (
    <ChoiceField
      id={id + '-' + k}
      label={label}
      tip={tip}
      value={value}
      options={withCurrent(options, value)}
      placeholder={ph}
      otherLabel={other}
      otherHelp="Μένει στη λίστα για την επόμενη φορά."
      caps={caps}
      onChange={(v: string) => setX({ ...x, [k]: k === 'essos' ? v : v || null })}
    />
  );
}

/** The lists a soldier's rank, origin and Ο/Σ are chosen from. */
interface RankLists {
  ranks: string[];
  origins: string[];
  specs: string[];
}

/** The row with rank, origin and Ο/Σ. */
function rankRow({ x, setX, id }: Pick<PersonFieldsProps, 'x' | 'setX' | 'id'>, { ranks, origins, specs }: RankLists, caps: boolean) {
  return (
    <div className="field-row">
      <ChoiceField
        id={id + '-rank'}
        label="Βαθμός"
        tip="person.rank"
        value={x.rank}
        options={ranks}
        placeholder="π.χ. ΥΔΝΕΑΣ"
        otherLabel="+ Νέος βαθμός…"
        otherHelp="Μένει στη λίστα των βαθμών για την επόμενη φορά (Ρυθμίσεις › Λίστες)."
        caps={caps}
        onChange={(v: string) => setX({ ...x, rank: v })}
      />
      <ChoiceField
        id={id + '-origin'}
        label="Προέλευση"
        tip="person.origin"
        value={x.origin || ''}
        options={origins}
        placeholder="π.χ. ΕΠΟΠ"
        otherLabel="+ Νέα προέλευση…"
        otherHelp="Μένει στη λίστα των προελεύσεων για την επόμενη φορά (Ρυθμίσεις › Λίστες)."
        caps={caps}
        onChange={(v: string) => setX({ ...x, origin: v || undefined })}
      />
      <ChoiceField
        id={id + '-spec'}
        label="Ο/Σ (όπλο/σώμα)"
        tip="person.spec"
        value={x.spec}
        options={specs}
        placeholder="π.χ. ΠΖ"
        otherLabel="+ Νέο Ο/Σ…"
        otherHelp="Μένει στη λίστα για την επόμενη φορά."
        caps={caps}
        onChange={(v: string) => setX({ ...x, spec: v })}
      />
    </div>
  );
}

/** The own limit of duties of a soldier (Michael 24/11); the rules' limit shows as the placeholder. */
function dutyMaxField({ x, setX, id }: Pick<PersonFieldsProps, 'x' | 'setX' | 'id'>, rulesMax?: number) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id + '-dm'} {...tipProps('person.dutyMax')}>
        Όριο υπηρεσιών (δικό του)
      </label>
      <input
        id={id + '-dm'}
        className="ui-input"
        type="number"
        min="0"
        max="999"
        style={{ maxWidth: '120px' }}
        placeholder={rulesMax ? 'όπως οι κανόνες: ' + rulesMax : 'χωρίς όριο'}
        value={x.dutyMax ?? ''}
        onChange={(e: ChangeEvent<HTMLInputElement>) =>
          setX({ ...x, dutyMax: e.target.value ? Math.max(0, Math.floor(+e.target.value) || 0) : undefined })
        }
      />
      <span className="field__help">
        Προαιρετικό: υπερισχύει του ορίου των κανόνων υπηρεσιών (Υπηρεσίες › Κανόνες). Όποιος το φτάσει δεν μπαίνει από
        την αυτόματη συμπλήρωση όσο υπάρχουν άλλοι· με το χέρι ζητά επιβεβαίωση. Κενό = ισχύουν οι κανόνες. 0 = «Καμία υπηρεσία».
      </span>
    </div>
  );
}

/** The «Υπηρεσίες τον μήνα» limit of a ΕΠΟΠ/ΟΒΑ soldier. */
function monthMaxField({ x, setX, id }: Pick<PersonFieldsProps, 'x' | 'setX' | 'id'>) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id + '-mm'} {...tipProps('person.monthMax')}>
        Υπηρεσίες τον μήνα (το πολύ)
      </label>
      <input
        id={id + '-mm'}
        className="ui-input"
        type="number"
        min="1"
        max="31"
        style={{ maxWidth: '120px' }}
        placeholder="π.χ. 4"
        value={x.monthMax ?? ''}
        onChange={(e: ChangeEvent<HTMLInputElement>) =>
          setX({
            ...x,
            monthMax: e.target.value ? Math.max(0, Math.floor(+e.target.value)) || undefined : undefined,
          })
        }
      />
      <span className="field__help">
        ΕΠΟΠ/ΟΒΑ: δεν μπαίνει στην αυτόματη συμπλήρωση, μόνο με το χέρι. Πάνω από το όριο ζητά επιβεβαίωση. Κενό = χωρίς
        όριο.
      </span>
    </div>
  );
}

/** What «Εκτός δύναμης» does, for the open functions; '' when there is nothing to say. */
function outHelp(hkai: boolean, guard: boolean) {
  if (hkai && guard)
    return (
      <>
        Περνά στους «Εκτός δύναμης» του Δυναμολογίου και στις ΔΙΑΓΡΑΦΕΣ της {HK()}. Βγαίνει από τις υπηρεσίες που
        έχει από σήμερα και μετά.
      </>
    );
  return (
    'Περνά στους «Εκτός δύναμης» του Δυναμολογίου' +
    (hkai ? ' και στις ΔΙΑΓΡΑΦΕΣ της ' + HK() : '') +
    '.' +
    (guard ? ' Βγαίνει από τις υπηρεσίες που έχει από σήμερα και μετά.' : '')
  );
}

/** The «Προσκολλημένος» and «Εκτός δύναμης» switches. */
function flagRules(
  { x, setX }: Pick<PersonFieldsProps, 'x' | 'setX' | 'id'>,
  isNew: boolean | undefined,
  { hkai, guard }: { hkai: boolean; guard: boolean },
) {
  return (
    <>
      <label className="rule">
        <input
          type="checkbox"
          className="ui-check"
          checked={x.attached}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setX({ ...x, attached: e.target.checked })}
        />
        <span>
          <b>Προσκολλημένος</b>
          {hkai && <small>Μετράει στη στήλη «Προσκολλημένοι» της {HK()}.</small>}
        </span>
      </label>
      {!isNew && (
        <label className="rule">
          <input
            type="checkbox"
            className="ui-check"
            checked={!x.active}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setX({ ...x, active: !e.target.checked })}
          />
          <span>
            <b>Εκτός δύναμης</b>
            <small>{outHelp(hkai, guard)}</small>
          </span>
        </label>
      )}
    </>
  );
}

export function PersonFields({ x, setX, id, isNew }: PersonFieldsProps) {
  const { state } = useStore();
  const caps = useCapsInput();
  const unit = isUnit(state.settings);
  const ranks = useMemo(
    () =>
      optionsOf(
        listOf(state.settings.lists, 'soldierRanks'),
        state.people.map((y: Person) => y.rank),
      ),
    [state.people, state.settings.lists],
  );
  const specs = useMemo(
    () =>
      optionsOf(
        listOf(state.settings.lists, 'specs'),
        state.people.map((y: Person) => y.spec),
      ),
    [state.people, state.settings.lists],
  );
  const origins = useMemo(
    () =>
      optionsOf(listOf(state.settings.lists, 'origins'), [
        ...state.people.map((y: Person) => y.origin),
        ...state.cadreList.map((c: Cadre) => c.origin),
      ]),
    [state.people, state.cadreList, state.settings.lists],
  );
  const opts = useMemo(
    () => ({
      posts: fieldOptions(state, 'posts', state.settings.lists),
      roles: fieldOptions(state, 'roles', state.settings.lists),
      essos: fieldOptions(state, 'essos', state.settings.lists),
    }),
    [state.people, state.cadreList, state.settings.lists],
  );
  const F = (k: keyof Person, label: string, opts: FieldOpts = {}) => textField({ x, setX, id }, k, label, opts);
  const guard = fnShown(state.settings, 'guard');
  const hkai = fnShown(state.settings, 'hkai');
  return (
    <>
      {rankRow({ x, setX, id }, { ranks, origins, specs }, caps.on)}
      <div className="field-row">
        {F('last', isNew ? 'Επώνυμο *' : 'Επώνυμο', { focus: isNew, caps })}
        {F('first', isNew ? 'Όνομα *' : 'Όνομα', { caps })}
        {F('father', 'Πατρώνυμο', { caps })}
      </div>
      <div className="field-row">
        {F('asm', 'ΑΣΜ', { tip: 'person.asm' })}
        {F('phone', 'Τηλέφωνο')}
        <RoomField id={id + '-room'} pid={isNew ? undefined : x.id} value={x.room} onChange={(v: number | null) => setX({ ...x, room: v })} />
      </div>
      {unit && <UnitFields x={x} setX={setX} id={id} isNew={isNew} />}
      <div className="field-row">
        <SiField
          id={id + '-si'}
          value={x.si}
          cat={x.siCat || ''}
          onChange={(v: string, c: string) => setX({ ...x, si: v, siCat: c || undefined })}
        />
        {listField({ x, setX, id }, 'post', { label: 'Πόστο', other: '+ Νέο πόστο…', ph: 'π.χ. ΚΨΜ', options: opts.posts, tip: guard ? 'person.post' : undefined }, caps.on)}
      </div>
      <div className="field-row">
        {listField({ x, setX, id }, 'role', { label: 'Ρόλος', other: '+ Νέος ρόλος…', ph: 'π.χ. ΓΡΑΦΕΑΣ', options: opts.roles, tip: 'person.role' }, caps.on)}
        {isNew && !unit && listField({ x, setX, id }, 'essos', { label: 'ΕΣΣΟ', other: '+ Άλλη ΕΣΣΟ…', ph: 'π.χ. 2026 Γ΄', options: opts.essos, tip: 'person.essos' })}
        {fnShown(state.settings, 'weapons') && F('weapon', 'Αριθμός όπλου', { tip: 'person.weapon', st: state.settings })}
      </div>
      {guard &&
        (isEpop(x, state.settings.lists) ? monthMaxField({ x, setX, id }) : dutyMaxField({ x, setX, id }, state.rules.dutyMax))}
      {flagRules({ x, setX, id }, isNew, { hkai, guard })}
      {F('notes', 'Σημειώσεις')}
    </>
  );
}
