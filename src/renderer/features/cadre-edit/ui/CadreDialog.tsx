// The «Στοιχεία στελέχους» / «Νέο στέλεχος» dialog.
// Purpose: `CadreDialog` edits or adds one cadre member (names, rank, origin, ΗΚΑΙ row, month limit, weapon, in strength).
// Does NOT: hold the state (model/useCadreForm.ts) or write the Excel (the `saveCadre` command does).
// Owner layer: renderer/features/cadre-edit. Why: moved verbatim from screens/cadre.ts (Phase 5.3c).
// Covering test: test/cadre.test.ts, test/dialog-cases.test.ts.
import type { ChangeEvent } from 'react';
import { cadreSiRows } from '../../../../core/cadre/cadreWhoRules';
import { withCurrent } from '../../../../core/people/fieldLists';
import { HK, hkRowLabel } from '../../../../shared/unit';
import { guessHk, hkCadreRows, itemKey } from '../../../../shared/ranks';
import type { Cadre, CadreSex } from '../../../../shared/domain';
import { tipProps, type TipId } from '../../../shared/lib/fieldTips';
import { fnShown } from '../../../shared/lib/functions';
import { useCapsInput, useShownUnit, useStore, type CapsInput } from '../../../shared/model';
import { Button, CapsBadge, ChoiceField, Dialog, GoLink, Select, Why, type ValueEvent } from '../../../shared/ui';
import { type CadreFormModel, useCadreForm } from '../model/useCadreForm';

/** Props of `CadreDialog`. */
export interface CadreDialogProps {
  c: Partial<Cadre>;
  onClose: () => void;
}

/** The text fields of the form (the keys of the draft whose value is a string). */
type TextKey = 'last' | 'first' | 'am' | 'phone' | 'role' | 'weapon' | 'rack' | 'wpos';

/** One text field of the form (`fld` in `CadreDialog`). */
function textField({ f, setF }: CadreFormModel, k: TextKey, label: string, ph = '', caps?: CapsInput, tip?: TipId) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={'cd-' + k} {...tipProps(tip)}>
        {label}
        <CapsBadge on={!!caps?.on} />
      </label>
      <input
        id={'cd-' + k}
        className="ui-input"
        placeholder={ph}
        value={f[k]}
        onChange={(e: ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: caps ? caps.text(e) : e.target.value })}
      />
    </div>
  );
}

/** The row with rank, origin and Ο/Σ; rank and origin guess the ΗΚΑΙ row until it is touched. */
function rankRow(m: CadreFormModel, caps: boolean) {
  const { f, setF, lists, ranks, groups, origins, specs, hkTouched } = m;
  return (
    <div className="field-row">
      <ChoiceField
        id="cd-rank"
        label="Βαθμός"
        tip="person.rank"
        value={f.rank}
        options={ranks}
        groups={groups}
        placeholder="π.χ. ΛΧΙΑΣ"
        caps={caps}
        autoFocus
        onChange={(v: string) => setF({ ...f, rank: v, ...(!hkTouched ? { hk: guessHk(v, lists, f.origin) } : {}) })}
      />
      <ChoiceField
        id="cd-origin"
        label="Προέλευση"
        tip="person.origin"
        value={f.origin}
        options={origins}
        placeholder="π.χ. ΣΜΥ"
        caps={caps}
        otherLabel="+ Νέα προέλευση…"
        otherHelp="Μένει στη λίστα των προελεύσεων για την επόμενη φορά (Ρυθμίσεις › Λίστες)."
        onChange={(v: string) => setF({ ...f, origin: v, ...(!hkTouched ? { hk: guessHk(f.rank, lists, v) } : {}) })}
      />
      <ChoiceField
        id="cd-spec"
        label="Ο/Σ"
        tip={fnShown(m.settings, 'people') ? 'person.spec' : 'cadre.spec'}
        value={f.spec}
        options={specs}
        placeholder="π.χ. ΤΘ"
        caps={caps}
        onChange={(v: string) => setF({ ...f, spec: v })}
      />
    </div>
  );
}

/** «Φύλο» (PR 2.35): Α or Θ; empty = not said, never guessed. */
function sexField({ f, setF }: CadreFormModel) {
  return (
    <div className="field" data-cadre-sex="">
      <label className="field__label" htmlFor="cd-sex" {...tipProps('cadre.sex')}>
        Φύλο
      </label>
      <Select
        id="cd-sex"
        className="ui-input"
        value={f.sex}
        onChange={(e: ValueEvent) => setF({ ...f, sex: e.target.value as CadreSex | '' })}
      >
        <option value="">— (δεν έχει δηλωθεί)</option>
        <option value="Α">Α (άνδρας)</option>
        <option value="Θ">Θ (γυναίκα)</option>
      </Select>
    </div>
  );
}

/** «Σ.Ι.» (PA.6a, optional): a row of the soldiers' Σ.Ι. table; empty = no limits. Never written in an Excel. */
function siField(m: CadreFormModel) {
  const { f, setF, lists } = m;
  // a stored value that is not in the table (a hidden or renamed Σ.Ι.) stays selectable
  const options = withCurrent(
    cadreSiRows(lists).map((r) => r.key),
    f.si,
  );
  return (
    <div className="field" data-cadre-si="">
      <label className="field__label" htmlFor="cd-si" {...tipProps('cadre.si', m.settings)}>
        Σ.Ι.
      </label>
      <Select
        id="cd-si"
        className="ui-input"
        value={f.si}
        onChange={(e: ValueEvent) => setF({ ...f, si: e.target.value })}
      >
        <option value="">— (προαιρετικό: κανένας περιορισμός)</option>
        {options.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </Select>
    </div>
  );
}

/** The row with the speciality (Ειδικότητα). */
function eidRow({ f, setF, eids }: CadreFormModel) {
  const listLink = (
    <GoLink view="templates" params={{ tab: 'lists', list: 'eids' }}>
      Ρυθμίσεις › Λίστες › Ειδικότητες
    </GoLink>
  );
  return (
    <div className="field-row">
      <div className="field">
        <label className="field__label" htmlFor="cd-eid" {...tipProps('cadre.eid')}>
          Ειδικότητα
        </label>
        <Select
          id="cd-eid"
          className="ui-input"
          value={f.eid}
          onChange={(e: ValueEvent) => setF({ ...f, eid: e.target.value })}
        >
          <option value="">— (δεν έχει δηλωθεί)</option>
          {eids.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
          {f.eid && !eids.some((g) => itemKey(g) === itemKey(f.eid)) ? <option value={f.eid}>{f.eid}</option> : null}
        </Select>
        <span className="field__help">Η λίστα συμπληρώνεται στις {listLink}.</span>
      </div>
    </div>
  );
}

/** The row with the role and the ΗΚΑΙ row. */
function roleRow(m: CadreFormModel, caps: boolean, hkai: boolean, unitGen: string) {
  const { f, setF } = m;
  return (
    <div className="field-row">
      <ChoiceField
        id="cd-role"
        label="Θέση"
        tip="cadre.role"
        value={f.role}
        options={withCurrent(m.roles, f.role)}
        placeholder={'π.χ. Διοικητής ' + unitGen}
        otherLabel="+ Νέα θέση…"
        caps={caps}
        otherHelp="Μένει στη λίστα για την επόμενη φορά."
        onChange={(v: string) => setF({ ...f, role: v })}
      />
      {hkai && hkRowField(m)}
    </div>
  );
}

/** «Γραμμή στην ΗΚΑΙ»; with «ΗΚΑΙ» closed it is not drawn and the guess (or the stored row) stays. */
function hkRowField({ f, setF, lists, setHkTouched }: CadreFormModel) {
  return (
    <div className="field">
      <label className="field__label" htmlFor="cd-hk" {...tipProps('cadre.hk')}>
        Γραμμή στην {HK()}
      </label>
      <Select
        id="cd-hk"
        className="ui-input"
        value={f.hk}
        onChange={(e: ValueEvent) => {
          setHkTouched(true);
          setF({ ...f, hk: e.target.value });
        }}
      >
        {hkCadreRows(lists).map((r) => (
          <option key={r} value={r}>
            {hkRowLabel(r)}
          </option>
        ))}
      </Select>
    </div>
  );
}

/** The month limit of a ΕΠΟΠ/ΟΒΑ cadre member. */
function monthMaxField({ f, setF }: CadreFormModel) {
  return (
    <div className="field">
      <label className="field__label" htmlFor="cd-mm" {...tipProps('cadre.monthMax')}>
        Υπηρεσίες τον μήνα (το πολύ)
      </label>
      <input
        id="cd-mm"
        className="ui-input"
        type="number"
        min="1"
        max="31"
        style={{ maxWidth: '120px' }}
        placeholder="π.χ. 4"
        value={f.monthMax ?? ''}
        onChange={(e: ValueEvent) => setF({ ...f, monthMax: Math.max(0, Math.floor(+e.target.value)) || undefined })}
      />
      <span className="field__help">
        Με αριθμό μπαίνει στις θέσεις των Υπηρεσιών, μόνο με το χέρι (ποτέ η αυτόματη συμπλήρωση). Πάνω από το όριο ζητά
        αιτία. Κενό = δεν κάνει υπηρεσίες.
      </span>
    </div>
  );
}

/** The optional weapon block. */
function weaponBlock(m: CadreFormModel) {
  const { f, setF, wtypes } = m;
  const fld = (k: TextKey, label: string, ph = '') => textField(m, k, label, ph);
  return (
    <div className="field">
      <span className="field__label" {...tipProps('cadre.weapon', m.settings)}>
        Όπλο (προαιρετικό)
      </span>
      <div className="field-row">
        <div className="field">
          <label className="field__label" htmlFor="cd-wtype">
            Τύπος
          </label>
          <Select
            id="cd-wtype"
            className="ui-input"
            value={f.wtype}
            onChange={(e: ValueEvent) => setF({ ...f, wtype: e.target.value })}
          >
            <option value="">—</option>
            {wtypes.map((w: string) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </Select>
        </div>
        {fld('weapon', 'Αριθμός όπλου')}
        {fld('rack', 'Οπλοβ.', 'π.χ. Ε')}
        {fld('wpos', 'Θέση', 'π.χ. 23')}
      </div>
      {fnShown(m.settings, 'guard') && (
        <span className="field__help">
          Αν μπει σε ένοπλη υπηρεσία, το όπλο του βγαίνει ΕΚΤΟΣ στις ώρες του νούμερου (Οπλισμός › Κινήσεις). Χωρίς
          αριθμό φαίνεται «Ένοπλη χωρίς όπλο».
        </span>
      )}
    </div>
  );
}

/** The «Σε δύναμη» switch, only for an existing member. */
function activeSwitch({ f, setF }: CadreFormModel, hkai: boolean) {
  return (
    <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: '8px' }}>
      <input
        type="checkbox"
        className="ui-check"
        checked={f.active}
        onChange={() => setF({ ...f, active: !f.active })}
      />
      <span>
        Σε δύναμη{' '}
        <span className="field__help">
          {hkai ? (
            <>(αν φύγει από τη μονάδα, βγάλ' το: μένει στη λίστα «Εκτός δύναμης» και δεν μετρά στην {HK()})</>
          ) : (
            "(αν φύγει από τη μονάδα, βγάλ' το: μένει στη λίστα «Εκτός δύναμης»)"
          )}
        </span>
      </span>
    </label>
  );
}

export function CadreDialog({ c, onClose }: CadreDialogProps) {
  const m = useCadreForm(c, onClose);
  const caps = useCapsInput();
  const { f, dirty, duty, save } = m;
  const { state } = useStore();
  const unitGen = useShownUnit().gen;
  const open = (fn: string) => fnShown(state.settings, fn);
  const hkai = open('hkai');
  const fld = (k: TextKey, label: string, ph = '') => textField(m, k, label, ph);
  const name = (k: TextKey, label: string) => textField(m, k, label, '', caps);
  return (
    <Dialog
      title={c.id ? 'Στοιχεία στελέχους' : 'Νέο στέλεχος'}
      onClose={onClose}
      dirty={dirty && 'Τα στοιχεία δεν αποθηκεύτηκαν. Αν κλείσεις, χάνονται.'}
      footer={
        <>
          <Why text={!f.last.trim() && 'Λείπει: Επώνυμο'} />
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!f.last.trim()} why="Λείπει: Επώνυμο" onClick={save}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      {rankRow(m, caps.on)}
      <div className="field-row">
        {name('last', 'Επώνυμο *')}
        {name('first', 'Όνομα')}
      </div>
      <div className="field-row">
        {textField(m, 'am', 'ΑΜ', 'αριθμός μητρώου', undefined, 'cadre.am')}
        {fld('phone', 'Τηλέφωνο')}
      </div>
      {eidRow(m)}
      {sexField(m)}
      {open('cadre.duty') && siField(m)}
      {roleRow(m, caps.on, hkai, unitGen)}
      {duty && open('guard') && monthMaxField(m)}
      {open('weapons') && weaponBlock(m)}
      {c.id && activeSwitch(m, hkai)}
      {m.ownNode}
    </Dialog>
  );
}
