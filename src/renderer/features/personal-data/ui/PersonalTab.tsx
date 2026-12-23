// The «Προσωπικά» tab of a soldier's or cadre member's card (Michael, 3/11).
// Purpose: `PersonalTab` draws IBAN, ΑΜΚΑ, ΑΦΜ (+ for soldiers: e-mail, relative's e-mail, blood group). They show only here (not in
//   forms, not on other screens); soldiers' are also written to the Δυναμολόγιο Excel, the cadre's to their own Excel.
// Does NOT: hold state or save (model/usePersonal.ts). The checks only warn.
// Owner layer: renderer/features/personal-data. Why: moved verbatim from screens/personal.ts (Phase 5.3c); both sheets use it.
// Covering test: test/personal.test.ts, test/levels-17-readonly.test.ts.
import type { ChangeEvent, KeyboardEvent, ReactNode } from 'react';
import { tipProps, type TipId } from '../../../shared/lib/fieldTips';
import { fnShown } from '../../../shared/lib/functions';
import { joinWords } from '../../../shared/lib/joinWords';
import { useCapsInput, type CapsInput } from '../../../shared/model';
import { Button, CapsBadge, DateField, GoLink, Select, type ValueEvent } from '../../../shared/ui';
import {
  BLOOD_GROUPS,
  FFIELDS,
  PFIELDS,
  showPersonal,
  warnPersonal,
  XFIELDS,
  type Extras,
  type Family,
  type Personal,
} from '../../../../shared/personal';
import { usePersonal, type Personal_, type PersonalWho } from '../model/usePersonal';

/** Props of `PersonalTab`. */
export interface PersonalTabProps {
  who: PersonalWho;
  /** The person or the cadre member (mount with a key per person, so it starts again for each). */
  rec: Personal & Extras & Family & { religion?: string; eid?: string; eke?: { from?: string; to?: string } };
  /**
   * Which fields show (PR 2.31): `admin` = IBAN, ΑΜΚΑ, ΑΦΜ, specialty and ΕΚΕ (the soldier's tab «Διοικητικά»), `personal` = the rest
   * (tab «Προσωπικά»), `all` = both (the cadre card; the default).
   */
  part?: 'all' | 'admin' | 'personal';
}

/** The link «Ρυθμίσεις › Λίστες › <name>» under a list field (one place for the text, before any hint that uses it). */
const settingsListLink = (list: string, name: string) => (
  <GoLink view="templates" params={{ tab: 'lists', list }}>
    Ρυθμίσεις › Λίστες › {name}
  </GoLink>
);

/** «… υπηρεσίες ή ΗΚΑΙ» with the open functions only; '' when all of `words` are closed. */
function changesText(d: Personal_, lead: string, outs: boolean) {
  const shown = (fn: string) => fnShown(d.settings, fn);
  const words = joinWords(
    [shown('guard') && 'υπηρεσίες', outs && shown('outs') && 'έξοδο', shown('hkai') && 'ΗΚΑΙ'],
    'ή',
  );
  return words ? ' ' + lead + ' ' + words + '.' : '';
}

/** The help under a list field: where the list is filled and, for open functions, what it does not change. */
function listHelp(d: Personal_, link: ReactNode) {
  if (fnShown(d.settings, 'guard') && fnShown(d.settings, 'hkai'))
    return <>Η λίστα συμπληρώνεται στις {link}. Δεν επηρεάζει υπηρεσίες ή ΗΚΑΙ.</>;
  return (
    <>
      Η λίστα συμπληρώνεται στις {link}.{changesText(d, 'Δεν επηρεάζει', false)}
    </>
  );
}

/** The religion, chosen from the list; saved at once. */
function personalReligion(d: Personal_, who: PersonalWho) {
  const { run, saved, setSaved, rel, setRel, religions, relOutside } = d;
  const listLink = settingsListLink('religions', 'Θρησκεύματα');
  return (
    <div className="field" data-religion="">
      <label className="field__label" htmlFor="pr-religion">
        Θρήσκευμα
      </label>
      <Select
        id="pr-religion"
        disabled={d.ro}
        className="ui-input"
        value={rel}
        onChange={async (e: ValueEvent) => {
          const v = e.target.value;
          setSaved(null);
          setRel(v);
          if (await run({ t: 'setPersonal', ...who, religion: v }, false)) setSaved('religion');
        }}
      >
        <option value="">— (δεν έχει δηλωθεί)</option>
        {religions.map((g) => (
          <option key={g} value={g}>
            {g}
          </option>
        ))}
        {relOutside ? <option value={rel}>{rel}</option> : null}
      </Select>
      {saved === 'religion' ? (
        <span className="field__help">Αποθηκεύτηκε</span>
      ) : (
        <span className="field__help">{listHelp(d, listLink)}</span>
      )}
    </div>
  );
}

/** The specialty, chosen from the list; saved at once (Michael 24/11). */
function personalEid(d: Personal_, who: PersonalWho) {
  const { run, saved, setSaved, eid, setEid, eids, eidOutside } = d;
  const listLink = settingsListLink('eids', 'Ειδικότητες');
  return (
    <div className="field" data-eid="">
      <label className="field__label" htmlFor="pr-eid">
        Ειδικότητα
      </label>
      <Select
        id="pr-eid"
        disabled={d.ro}
        className="ui-input"
        value={eid}
        onChange={async (e: ValueEvent) => {
          const v = e.target.value;
          setSaved(null);
          setEid(v);
          if (await run({ t: 'setPersonal', ...who, eid: v }, false)) setSaved('eid');
        }}
      >
        <option value="">— (δεν έχει δηλωθεί)</option>
        {eids.map((g) => (
          <option key={g} value={g}>
            {g}
          </option>
        ))}
        {eidOutside ? <option value={eid}>{eid}</option> : null}
      </Select>
      {saved === 'eid' ? (
        <span className="field__help">Αποθηκεύτηκε</span>
      ) : (
        <span className="field__help">{listHelp(d, listLink)}</span>
      )}
    </div>
  );
}

/** «Σε ΕΚΕ» of a soldier in unit mode; saved at once (Michael 24/11). Only a mark for the Έντυπα. */
function personalEke(d: Personal_, rec: PersonalTabProps['rec']) {
  const { saved, setEke } = d;
  const eke = rec.eke;
  return (
    <div className="field" data-eke="">
      <label className="ui-checkrow">
        <input
          type="checkbox"
          className="ui-check"
          checked={!!eke}
          disabled={d.ro}
          onChange={(e: ChangeEvent<HTMLInputElement>) => (e.target.checked ? setEke(d.today) : setEke())}
        />
        Σε ΕΚΕ (εκπαίδευση ειδικότητας)
      </label>
      {eke && (
        <div className="field-row">
          <div className="field">
            <label className="field__label" htmlFor="pr-eke-from">
              Από
            </label>
            <DateField
              id="pr-eke-from"
              className="ui-input"
              max={eke.to}
              disabled={d.ro}
              value={eke.from || ''}
              onChange={(e: ValueEvent) => e.target.value && setEke(e.target.value, eke.to)}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="pr-eke-to">
              Έως <small className="muted">(προαιρετικό)</small>
            </label>
            <DateField
              id="pr-eke-to"
              className="ui-input"
              min={eke.from}
              disabled={d.ro}
              value={eke.to || ''}
              onChange={(e: ValueEvent) => e.target.value && setEke(eke.from, e.target.value)}
            />
            {eke.to && eke.from && !d.ro && (
              <Button variant="link" onClick={() => setEke(eke.from)}>
                Χωρίς «Έως»
              </Button>
            )}
          </div>
        </div>
      )}
      {saved === 'eke' ? (
        <span className="field__help">Αποθηκεύτηκε</span>
      ) : (
        <span className="field__help">
          {'Μόνο για να ξέρουμε και να το βγάζεις στα Έντυπα.' +
            changesText(d, 'Δεν αλλάζει', true) +
            ' Το «Έως» είναι προαιρετικό (αν δεν το ξέρεις ακόμα).'}
        </span>
      )}
    </div>
  );
}

/** The IBAN, ΑΜΚΑ and ΑΦΜ fields, each with its warning or «Αποθηκεύτηκε». */
function personalBasic(d: Personal_) {
  const { f, setF, saved, setSaved, save } = d;
  return (
    <>
      {PFIELDS.map((x) => {
        const w = warnPersonal(x.k, f[x.k]);
        return (
          <div className="field" key={x.k}>
            <label className="field__label" htmlFor={'pr-' + x.k}>
              {x.label}
            </label>
            <input
              id={'pr-' + x.k}
              className="ui-input num"
              autoComplete="off"
              spellCheck={false}
              placeholder={x.ph}
              value={f[x.k]}
              readOnly={d.ro}
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                setSaved(null);
                setF({ ...f, [x.k]: e.target.value });
              }}
              onBlur={() => {
                setF((c) => ({ ...c, [x.k]: showPersonal(x.k, c[x.k]) }));
                void save(x.k);
              }}
              onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
            />
            {w ? (
              <span className="field__help" data-warn="" style={{ color: 'var(--warn, #b45309)' }}>
                {w} (αποθηκεύεται κι έτσι)
              </span>
            ) : saved === x.k ? (
              <span className="field__help">Αποθηκεύτηκε</span>
            ) : null}
          </div>
        );
      })}
    </>
  );
}

/** The soldiers-only fields (e-mail, relative's e-mail, blood group) after a rule. */
function personalExtra(d: Personal_, who: PersonalWho) {
  const { run, f, setF, saved, setSaved, save } = d;
  return (
    <>
      <hr data-extra-sep="" style={{ border: 0, borderTop: '1px solid var(--line, #d4d4d8)', margin: '2px 0' }} />
      <div data-extra="" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
        {XFIELDS.map((x) => (
          <div className="field" key={x.k}>
            <label className="field__label" htmlFor={'pr-' + x.k}>
              {x.label}
            </label>
            {x.k === 'blood' ? (
              <Select
                id="pr-blood"
                disabled={d.ro}
                className="ui-input"
                value={f.blood}
                onChange={async (e: ValueEvent) => {
                  const v = e.target.value;
                  setSaved(null);
                  setF((c) => ({ ...c, blood: v }));
                  if (await run({ t: 'setPersonal', ...who, blood: v }, false)) setSaved('blood');
                }}
              >
                <option value="">—</option>
                {BLOOD_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
                {f.blood && !BLOOD_GROUPS.includes(f.blood) ? <option value={f.blood}>{f.blood}</option> : null}
              </Select>
            ) : (
              <input
                id={'pr-' + x.k}
                className="ui-input"
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder={x.ph}
                value={f[x.k]}
                readOnly={d.ro}
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  setSaved(null);
                  setF({ ...f, [x.k]: e.target.value });
                }}
                onBlur={() => {
                  setF((c) => ({ ...c, [x.k]: c[x.k].trim() }));
                  void save(x.k);
                }}
                onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                }}
              />
            )}
            {saved === x.k ? <span className="field__help">Αποθηκεύτηκε</span> : null}
          </div>
        ))}
      </div>
    </>
  );
}

/** The tip of each family field (PR 2.31). */
const FAMILY_TIP: Record<(typeof FFIELDS)[number]['k'], TipId> = {
  matro: 'person.matro',
  resid: 'person.resid',
  momPhone: 'person.momPhone',
  dadPhone: 'person.dadPhone',
};

/** The family fields of a soldier (PR 2.31): mother's name, where he lives now, the phones of his mother and father. Saved when the field loses the focus. */
function personalFamily(d: Personal_, caps: CapsInput) {
  const { f, setF, saved, setSaved, save } = d;
  return (
    <div data-family="" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
      {FFIELDS.map((x) => (
        <div className="field" key={x.k}>
          <label className="field__label" htmlFor={'pr-' + x.k} {...tipProps(FAMILY_TIP[x.k])}>
            {x.label}
            {!x.phone && <CapsBadge on={caps.on} />}
          </label>
          <input
            id={'pr-' + x.k}
            className={x.phone ? 'ui-input num' : 'ui-input'}
            type="text"
            inputMode={x.phone ? 'tel' : undefined}
            autoComplete="off"
            spellCheck={false}
            placeholder={x.ph}
            value={f[x.k]}
            readOnly={d.ro}
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              setSaved(null);
              setF({ ...f, [x.k]: x.phone ? e.target.value : caps.text(e) });
            }}
            onBlur={() => {
              setF((c) => ({ ...c, [x.k]: c[x.k].trim() }));
              void save(x.k);
            }}
            onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            }}
          />
          {saved === x.k ? <span className="field__help">Αποθηκεύτηκε</span> : null}
        </div>
      ))}
    </div>
  );
}

/** Tab «Προσωπικά» στην καρτέλα οπλίτη και στελέχους. who: { pid } ή { cid }, rec: το άτομο ή το στέλεχος. */
export function PersonalTab({ who, rec, part = 'all' }: PersonalTabProps) {
  const d = usePersonal(who, rec);
  const caps = useCapsInput();
  const { soldier } = d;
  const admin = part !== 'personal';
  const pers = part !== 'admin';
  return (
    <div
      data-personal=""
      style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: soldier ? '560px' : '440px' }}
    >
      {admin && personalBasic(d)}
      {pers && soldier && personalExtra(d, who)}
      {pers && soldier && personalFamily(d, caps)}
      {admin && personalEid(d, who)}
      {admin && d.eke && personalEke(d, rec)}
      {pers && personalReligion(d, who)}
      <p className="note" style={{ margin: 0 }}>
        {who.cid != null
          ? 'Γράφονται στο δικό τους Excel των στελεχών (Ρυθμίσεις › Αρχεία Excel › Στελέχη), στις στήλες IBAN, ΑΜΚΑ, ΑΦΜ που μπαίνουν μόνες τους στο τέλος του πίνακα. Δεν μπαίνουν σε εκτυπώσεις και δεν εμφανίζονται σε άλλη οθόνη.'
          : part === 'admin'
            ? 'IBAN, ΑΜΚΑ, ΑΦΜ: μόνο στο Excel του Δυναμολογίου (στήλες που μπαίνουν μόνες τους στο τέλος του πίνακα), όχι σε εκτυπώσεις.'
            : 'E-mail, e-mail συγγενή και ομάδα αίματος: και στο φύλλο ΘΑΛΑΜΟΙ, και στα Έντυπα ως στήλες. Μητρώνυμο, κατοικία διαμονής και τηλέφωνα γονιών: μόνο στην εφαρμογή και ως στήλες στα Έντυπα· δεν γράφονται σε κανένα χαρτί από μόνα τους.'}
      </p>
    </div>
  );
}
