// Step 1 of «Νέα ΕΣΣΟ…»: «ΕΣΣΟ» (PB.4a, mockup A22): the series is a CHOICE from a list, then the dates and the folded header.
// Purpose: `stepOne` draws the groups «ΤΩΡΙΝΗ» and «ΕΠΟΜΕΝΕΣ» (`core/esso/nextSeries.ts`), «Κατάταξη» (the first day = today,
//   as the start always did), the optional «Τέλος εκπαίδευσης» and the form header under «Άλλαξε ▾».
// Does NOT: hold state (model/useNewEsso.ts), save anything or change how the start works (`{ s, y }` goes to main as before).
// Owner layer: renderer/pages/settings. Why: the series used to be typed (`EssoFields`); the list is «Λίστες › ΕΣΣΟ».
// Covering test: test/pb4-esso-wizard-ui.test.ts, test/screens-dialogs-shell.test.ts.
import type { ChangeEvent } from 'react';
import { dmy, dow } from '../../../../../shared/dates';
import { essoName, sameEsso, type Esso } from '../../../../../shared/esso';
import { HK, UNIT_KINDS, reportOf, unitKindOf, unitSettingsFor, type UnitKind } from '../../../../../shared/unit';
import { UnitKindField } from '../../../../features/hk-rows';
import { fnShown } from '../../../../shared/lib/functions';
import { Alert, DateField, GoLink } from '../../../../shared/ui';
import type { WizardModel } from './NewEssoSteps';

const HEADER_HELP = 'Ισχύουν για όλα τα Excel της νέας ΕΣΣΟ· αλλάζουν και μετά από Ρυθμίσεις › Μονάδα και έντυπα.';

/** One radio row of the list. */
function Row({ v, m, note }: { v: Esso; m: WizardModel; note?: string }) {
  return (
    <label className="essowiz__row">
      <input type="radio" name="ne-esso" checked={sameEsso(v, m.e)} onChange={() => m.setE({ s: v.s, y: v.y })} />
      <span>{essoName(v)}</span>
      {note && <span className="essowiz__note">{note}</span>}
    </label>
  );
}

/** «Κεφαλίδα εντύπων και μονάδα»: the sentence of the values, and the fields under «Άλλαξε ▾». */
function HeaderFold({ m }: { m: WizardModel }) {
  const { u, setU, settings } = m;
  const same =
    u.unitKind === unitKindOf(settings) &&
    u.unitName === settings.unitName &&
    u.unit.join('|') === settings.unit.join('|');
  const kind = UNIT_KINDS.find((k) => k.id === u.unitKind)?.label ?? '';
  const hkai = fnShown(m.state.settings, 'hkai');
  return (
    <div className="field">
      <span className="field__label">Κεφαλίδα εντύπων και μονάδα στον τίτλο{hkai ? ' της ' + reportOf(u) : ''}</span>
      <details className="essowiz__fold">
        <summary>{same ? 'Ίδια με τώρα' : 'Αλλάζει'} · Άλλαξε ▾</summary>
        <UnitKindField
          report={hkai}
          value={u.unitKind}
          onChange={(k: UnitKind) => setU({ ...u, unitKind: k, ...unitSettingsFor(u, k, u.unitKind) })}
        />
        <div className="field-row">
          {[0, 1, 2].map((i) => (
            <input
              key={i}
              className="ui-input"
              aria-label={'Κεφαλίδα, γραμμή ' + (i + 1)}
              style={{ flex: 1, minWidth: '140px' }}
              value={u.unit[i]}
              onChange={(ev: ChangeEvent<HTMLInputElement>) => {
                const x = [...u.unit] as [string, string, string];
                x[i] = ev.target.value;
                setU({ ...u, unit: x });
              }}
            />
          ))}
          <input
            className="ui-input"
            aria-label="Μονάδα στον τίτλο"
            style={{ flex: 1, minWidth: '120px' }}
            value={u.unitName}
            onChange={(ev: ChangeEvent<HTMLInputElement>) => setU({ ...u, unitName: ev.target.value })}
          />
        </div>
      </details>
      <span className="field__help">
        {u.unit.filter(Boolean).join(' / ')} · {kind}
        {fnShown(m.state.settings, 'hkai') ? ' (' + HK() + ')' : ''}. {HEADER_HELP}
      </span>
    </div>
  );
}

/** Step 1 «ΕΣΣΟ»: which ΕΣΣΟ starts, its dates and the header of the forms. */
export function stepOne(m: WizardModel) {
  const { choices, cur, today, end, setEnd, same } = m;
  const hkai = fnShown(m.state.settings, 'hkai');
  return (
    <>
      <div className="field">
        <span className="field__label">Ποια ΕΣΣΟ έρχεται;</span>
        <div className="essowiz__list" role="radiogroup" aria-label="Ποια ΕΣΣΟ έρχεται;">
          {choices.now && (
            <>
              <div className="essowiz__group">ΤΩΡΙΝΗ</div>
              <Row v={choices.now} m={m} note={choices.now.from ? 'από ' + dmy(choices.now.from) : undefined} />
            </>
          )}
          <div className="essowiz__group">ΕΠΟΜΕΝΕΣ</div>
          {choices.next.map((v, i) => (
            <Row key={essoName(v)} v={v} m={m} note={i === 0 ? 'προτείνεται' : undefined} />
          ))}
        </div>
        <GoLink view="templates" params={{ tab: 'lists', list: 'essos' }}>
          Διαχείριση λίστας… (Λίστες › ΕΣΣΟ)
        </GoLink>
        <span className="field__help">Τωρινή: {cur ? essoName(cur) : 'δεν έχει οριστεί'}. Προτείνεται η επόμενη.</span>
      </div>
      <div className="field-row">
        <div className="field" style={{ flex: 'none' }}>
          <span className="field__label">Κατάταξη</span>
          <span>
            {dow(today)} {dmy(today)}
          </span>
        </div>
        <div className="field" style={{ flex: 'none' }}>
          <label className="field__label" htmlFor="ne-end">
            Τέλος εκπαίδευσης (προαιρετικό)
          </label>
          <DateField id="ne-end" value={end} min={today} clearable onChange={(ev) => setEnd(ev.target.value)} />
        </div>
      </div>
      <span className="field__help">
        Η Κατάταξη είναι η πρώτη μέρα της σειράς
        {hkai ? ': γράφεται στις ΕΓΓΡΑΦΕΣ της ' + HK() + ' εκείνης της μέρας' : ''}. Το τέλος βγαίνει στις «Λήξεις» 14
        μέρες πριν.
      </span>
      {same && (
        <Alert tone="warn">
          <span>Είναι η ίδια με την τωρινή. Αν θες μόνο να διορθώσεις το όνομα, κλείσε και πάτα «Διόρθωση».</span>
        </Alert>
      )}
      <HeaderFold m={m} />
    </>
  );
}
