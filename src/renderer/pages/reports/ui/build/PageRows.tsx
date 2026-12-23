// Έντυπα › form page, «Η σελίδα» of a form the app makes: rows, each with its value now. «Τίτλος της σελίδας»,
// «Υπογραφές», «Χαρτί» and «Πού κάθεται κάθε πίνακας» open in their place with «Άλλαξε» (one at a time); «Πάνω στη
// σελίδα» has two switches; «Κι άλλος πίνακας στην ίδια σελίδα» has the two «+» buttons; «Περισσότερες επιλογές»
// holds the header of the form, «Θέσεις στο χαρτί…» and the way to the Excel.
// Purpose: `pageRows`.
// Does NOT: keep the options (model/builder.ts), make the words of a closed row (model/pageRows.ts) or draw the
//   tables (ui/build/BuilderTables.tsx).
// Owner layer: renderer/pages/reports. Why: Έντυπα redesign step F (plan section 4.5, picture 08): every answer of
//   the step shows with no press; the user changes only what is not right.
// Covering test: test/reports-page-step.test.ts, test/report-titles.test.ts.
import type { ReactNode } from 'react';
import type { Settings } from '../../../../../shared/domain';
import { splitOk, type BuildOpts } from '../../../../../shared/reports';
import type { Sig } from '../../../../../shared/sigs';
import { sidesOf } from '../../../../shared/lib/functions';
import { cx } from '../../../../shared/lib/cx';
import { Button, Segmented, Switch } from '../../../../shared/ui';
import { setTta, type BuildCtx } from '../../model/builder';
import { PAGE_ROW, paperSay, sigsSay, titleSay } from '../../model/pageRows';
import { MAX_TABLES, MAX_VALS } from '../../model/pageTables';
import { RepHeadRow } from '../RepHeadRow';
import { RepSigs, SignerFields } from '../RepSigs';
import { TitleField } from '../TitleField';
import { alignSeg } from '../values/ValueTableEditor';
import { valsTip } from '../../model/repShown';

/** What the rows read besides the builder: the settings (the common signatures and the headers). */
export interface PageRowsIn {
  st: Settings;
  /** The common signatures of the forms. */
  base: Sig[];
  /** The user saved an own list of common signatures (then the two name fields do not show). */
  custom: boolean;
}

// a row that opens in its place: the name, the value now, «Άλλαξε» / «Κλείσε», and the fields while it is open
function openRow({ cv }: BuildCtx, i: number, title: string, say: string, body: () => ReactNode) {
  const open = cv.open === i;
  return (
    <li key={title} className={cx('reprows__row', open && 'is-open')}>
      <div className="reprows__head">
        <div className="reprows__txt">
          <b>{title}</b>
          <span>{say}</span>
        </div>
        <Button
          size="sm"
          variant="outline"
          aria-expanded={open}
          aria-label={(open ? 'Κλείσε: ' : 'Άλλαξε: ') + title}
          onClick={() => cv.openCol(open ? -1 : i)}
        >
          {open ? 'Κλείσε' : 'Άλλαξε'}
        </Button>
      </div>
      {open && <div className="reprows__body">{body()}</div>}
    </li>
  );
}

// the title of the page and where it stands
function titleBody(c: BuildCtx) {
  const { o, set } = c;
  return (
    <>
      <TitleField
        id="b-title"
        label="Τίτλος της σελίδας"
        placeholder="π.χ. ΚΑΤΑΣΤΑΣΗ ΔΥΝΑΜΗΣ"
        value={o.title}
        onChange={(title) => set({ title })}
      />
      {alignSeg(o.tta, 'center', (ta) => setTta(c, ta), 'Στοίχιση του τίτλου της σελίδας')}
      <p className="note">
        Ένας για όλη τη σελίδα. Κενό: χωρίς τίτλο. Κάθε πίνακας έχει και δικό του τίτλο, στο «Στήλες».
      </p>
    </>
  );
}

// «Πάνω στη σελίδα»: the header of the unit and the place with the date
function topRow({ o, set }: BuildCtx, hdLeft: boolean) {
  return (
    <li key="top" className="reprows__row">
      <div className="reprows__txt">
        <b>Πάνω στη σελίδα</b>
      </div>
      <div className="reprows__switches">
        <Switch
          checked={o.head}
          onChange={(head) => set({ head })}
          label="Κεφαλίδα μονάδας"
          tip={'Η κεφαλίδα της μονάδας πάνω ' + (hdLeft ? 'αριστερά' : 'δεξιά')}
        >
          Κεφαλίδα μονάδας
        </Switch>
        <Switch
          checked={o.date}
          onChange={(date) => set({ date })}
          label="Τόπος και ημερομηνία"
          tip={'Τόπος και ημερομηνία πάνω ' + (hdLeft ? 'δεξιά' : 'αριστερά')}
        >
          Τόπος και ημερομηνία
        </Switch>
      </div>
    </li>
  );
}

function sigsBody({ r, upd, o, set, signers, setSigners }: BuildCtx, custom: boolean) {
  return (
    <>
      <RepSigs r={r} upd={upd} none={o.sig === 'none'} setNone={(none) => set({ sig: none ? 'none' : 'list' })} bare />
      {o.sig !== 'none' && !r.sigs && !custom && <SignerFields signers={signers} setSigners={setSigners} both={true} />}
    </>
  );
}

function paperBody({ o, set }: BuildCtx) {
  return (
    <div className="rep-opts">
      <span className="field__label">Σελίδα</span>
      <Segmented
        small={true}
        value={o.land ? 'l' : 'p'}
        onChange={(v) => set({ land: v === 'l' })}
        items={[
          { value: 'p', label: 'Όρθια' },
          { value: 'l', label: 'Οριζόντια' },
        ]}
      />
      <span className="field__label">Γράμματα</span>
      <Segmented
        small={true}
        value={String(o.sz)}
        onChange={(v) => set({ sz: +v as BuildOpts['sz'] })}
        items={[
          { value: '10', label: '10' },
          { value: '11', label: '11' },
          { value: '12', label: '12' },
        ]}
      />
      <span className="field__label">Επικεφαλίδες</span>
      <Segmented
        small={true}
        value={o.fill}
        onChange={(fill) => set({ fill: fill as BuildOpts['fill'] })}
        items={[
          { value: 'none', label: 'Λευκές' },
          { value: 'gray', label: 'Γκρι' },
          { value: 'olive', label: 'Λαδί' },
        ]}
      />
    </div>
  );
}

// «Κι άλλος πίνακας στην ίδια σελίδα»: the two «+» buttons and how many tables the page has now
function moreRow({ more, vals, onAdd, onAddVal, now }: BuildCtx, st: Settings) {
  return (
    <li key="more" className="reprows__row">
      <div className="reprows__head">
        <div className="reprows__txt">
          <b>Κι άλλος πίνακας στην ίδια σελίδα</b>
          <span className="muted">
            {sidesOf(st) === 'all'
              ? 'Π.χ. τα στελέχη κάτω από τους στρατιώτες, ή ένας πίνακας με αριθμούς.'
              : 'Π.χ. ένας πίνακας με αριθμούς.'}
          </span>
          <span>{now}</span>
        </div>
        <div className="reprows__adds">
          <Button
            size="sm"
            variant="outline"
            disabled={more.length >= MAX_TABLES - 1}
            why={'Ως ' + MAX_TABLES + ' πίνακες'}
            data-tip="Κι άλλος πίνακας κάτω από τους άλλους, με δικές του στήλες και δικούς του όρους"
            onClick={onAdd}
          >
            + Πίνακας
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={(vals || []).length >= MAX_VALS}
            why={'Ως ' + MAX_VALS + ' πίνακες με αριθμούς'}
            data-tip={valsTip(st) + ' Μπαίνει στο τέλος του εντύπου, πριν τις υπογραφές.'}
            onClick={onAddVal}
          >
            + Πίνακας με αριθμούς
          </Button>
        </div>
      </div>
    </li>
  );
}

// «Περισσότερες επιλογές»: the header of the form, the places on the paper, the Excel
function moreBox({ r, upd, onLayout, onExcel }: BuildCtx, st: Settings) {
  const moved = (r.layout && Object.keys(r.layout).length) || r.images?.length;
  return (
    <details className="repick__more">
      <summary>
        <b>Περισσότερες επιλογές</b>
        <span className="muted">άλλη επικεφαλίδα, θέσεις στο χαρτί, Excel</span>
      </summary>
      <div className="stack">
        <RepHeadRow r={r} upd={upd} st={st} />
        <div className="rep-opts">
          <Button
            size="sm"
            variant="outline"
            onClick={onLayout}
            data-tip="Σύρε κεφαλίδα, ημερομηνία, τίτλο και υπογραφές όπου θέλεις πάνω στο χαρτί. Ισχύει και στο Excel και στην εκτύπωση."
          >
            Θέσεις στο χαρτί…{moved ? ' •' : ''}
          </Button>
          <span className="note">Σύρεις κεφαλίδα, ημερομηνία, τίτλο και υπογραφές όπου θέλεις.</span>
        </div>
        <p className="note">
          {'Θέλεις λογότυπο, άλλη γραμματοσειρά ή κάτι που δεν έχει εδώ; '}
          <Button variant="link" onClick={onExcel}>
            Άνοιξέ το στο Excel
          </Button>
          {' και άλλαξέ το εκεί. Ό,τι γράψεις σε {ΑΓΚΥΛΕΣ} (π.χ. {ΗΜΕΡΟΜΗΝΙΑ}, {ΣΥΝΟΛΟ}) γεμίζει μόνο του.'}
        </p>
      </div>
    </details>
  );
}

/** «Η σελίδα»: the rows with their values, then «Περισσότερες επιλογές». */
export function pageRows(c: BuildCtx, { st, base, custom }: PageRowsIn) {
  const { o, r, where } = c;
  return (
    <>
      <ul className="reprows" aria-label="Η σελίδα">
        {openRow(c, PAGE_ROW.title, 'Τίτλος της σελίδας', titleSay(o), () => titleBody(c))}
        {topRow(c, !!st.hdLeft)}
        {openRow(c, PAGE_ROW.sigs, 'Υπογραφές', sigsSay(r, o, base), () => sigsBody(c, custom))}
        {openRow(c, PAGE_ROW.paper, 'Χαρτί', paperSay(o), () => paperBody(c))}
        {moreRow(c, st)}
        {where && openRow(c, PAGE_ROW.where, 'Πού κάθεται κάθε πίνακας', where.say, () => where.ed)}
      </ul>
      {splitOk(r.kind) && (
        <p className="note">
          Θέλεις ένα φύλλο για κάθε θάλαμο; Διάλεξε «Ανά θάλαμο» στο βήμα «Πού βγαίνει», στο «Ένα χαρτί ή πολλά».
        </p>
      )}
      {moreBox(c, st)}
    </>
  );
}
