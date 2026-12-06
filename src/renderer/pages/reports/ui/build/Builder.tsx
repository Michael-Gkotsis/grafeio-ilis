// Έντυπα › form page, step 3, «Φτιάξ' το εδώ»: the page the app makes. The general title, the list «Πίνακες της
// σελίδας» (one line per table; a click opens it below), the editor of the open table, and the folding cards
// «Υπογραφές» and «Χαρτί».
// Purpose: `Builder`.
// Does NOT: keep the options (model/builder.ts holds the actions; the page holds the state) or make the Excel (main).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/rep-page.test.ts, test/report-titles.test.ts, test/report-nohead.test.ts.
import type { BuildOpts } from '../../../../../shared/reports';
import { sigsCustom } from '../../../../../shared/sigs';
import { hasVals } from '../../../../../shared/values';
import { useStore } from '../../../../shared/model';
import { Button, Icon, Segmented, useToast } from '../../../../shared/ui';
import {
  addTable,
  builderCtx,
  setTta,
  tableLines,
  type BuildCtx,
  type BuilderProps,
  type TableLine,
} from '../../model/builder';
import { RepSigs, SignerFields } from '../RepSigs';
import { foldOpen } from '../TableParts';
import { alignSeg } from '../values/ValueTableEditor';
import { colsOf, tableEditor } from './BuilderTables';
import { ColAdd } from './ColsEditor';

const FILLS: Record<string, string> = { none: 'Λευκές', gray: 'Γκρι', olive: 'Λαδί' };

// the general title of the page, its alignment, «Κεφαλίδα» and «Τόπος, ημερομηνία»
function titleCard(c: BuildCtx, hdLeft: boolean) {
  const { o, set } = c;
  return (
    <section className="rep-card">
      <div className="rep-card__row">
        <label
          className="field__label"
          htmlFor="b-title"
          data-tip="Ένας για όλη τη σελίδα, στη μέση. Κάθε πίνακας έχει και δικό του τίτλο."
        >
          Γενικός τίτλος σελίδας
        </label>
        <input
          id="b-title"
          className="ui-input"
          placeholder="π.χ. ΚΑΤΑΣΤΑΣΗ ΔΥΝΑΜΗΣ"
          value={o.title}
          onChange={(e) => set({ title: e.target.value })}
        />
      </div>
      <div className="rep-card__row">
        <span className="field__label">Στοίχιση</span>
        {alignSeg(o.tta, 'center', (ta) => setTta(c, ta), 'Στοίχιση γενικού τίτλου')}
      </div>
      <div className="rep-card__row rep-card__checks">
        <label
          className="ui-checkrow"
          data-tip={(hdLeft ? 'Κεφαλίδα πάνω αριστερά' : 'Κεφαλίδα πάνω δεξιά') + ' (από τις Ρυθμίσεις)'}
        >
          <input
            type="checkbox"
            className="ui-check"
            checked={o.head}
            onChange={(e) => set({ head: e.target.checked })}
          />
          Κεφαλίδα
        </label>
        <label className="ui-checkrow" data-tip={'Τόπος και ημερομηνία πάνω ' + (hdLeft ? 'δεξιά' : 'αριστερά')}>
          <input
            type="checkbox"
            className="ui-check"
            checked={o.date}
            onChange={(e) => set({ date: e.target.checked })}
          />
          Τόπος, ημερομηνία
        </label>
        <span className="note rep-card__hint">Κενός τίτλος: χωρίς</span>
      </div>
    </section>
  );
}

// «Πίνακες της σελίδας» with «+ Πίνακας» and «+ Πίνακας με αριθμούς»
function tablesHead(c: BuildCtx) {
  const { more, vals, onAddVal } = c;
  return (
    <div className="rep-card__head">
      <b>Πίνακες της σελίδας</b>
      <Button
        size="sm"
        variant="outline"
        disabled={more.length >= 5}
        why="Ως 6 πίνακες"
        data-tip="Κι άλλος πίνακας κάτω από τον πρώτο, με δικές του στήλες (π.χ. ένας για τους παρόντες και ένας για τα ιατρικά)"
        onClick={() => addTable(c)}
      >
        + Πίνακας
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={(vals || []).length >= 4}
        why="Ως 4 πίνακες με αριθμούς"
        data-tip="Πίνακας με γραμμές όπως «Παρόντες» ή «Ενεργές άδειες = ΚΑ + Τιμητικές + ΔΝ», με αριθμούς από την εφαρμογή. Μπαίνει στο τέλος του εντύπου, πριν τις υπογραφές."
        onClick={onAddVal}
      >
        + Πίνακας με αριθμούς
      </Button>
    </div>
  );
}

// a line of the list: the table, «Όροι ›» and ×
function lineRow({ tinfo, filtersWhy, onFilters }: BuildCtx, x: TableLine) {
  return (
    <div key={x.key} className="rep-tl__row">
      <button type="button" className="rep-tl__r" aria-pressed={x.on} onClick={x.pick}>
        <b>{x.n}</b>
        <span className="rep-tl__n">{x.name}</span>
        <span className="rep-tl__s">{x.sub}</span>
        {x.fi != null && tinfo?.[x.fi] && (
          <span className="rep-tl__w">
            {'Ποιοι: '}
            {tinfo[x.fi].txt}
            {' · '}
            <span className="num">{tinfo[x.fi].cnt}</span>
          </span>
        )}
      </button>
      {x.fi != null && (
        <Button
          size="sm"
          variant="outline"
          className="rep-tl__f"
          aria-label={'Όροι του πίνακα ' + (x.fi + 1)}
          disabled={!!filtersWhy}
          why={filtersWhy}
          data-tip="Ποιοι μπαίνουν σε αυτόν τον πίνακα (πάει στο «Ποιοι μπαίνουν»)"
          onClick={() => onFilters(x.fi!)}
        >
          Όροι ›
        </Button>
      )}
      {x.del ? (
        <button type="button" className="rep-picks__x rep-tl__x" aria-label={x.dl} data-tip={x.dl} onClick={x.del}>
          {Icon.x}
        </button>
      ) : (
        <span className="rep-tl__x" aria-hidden="true"></span>
      )}
    </div>
  );
}

// «Χωρίς πίνακα ατόμων (μόνο πίνακες με αριθμούς)»
function noPeopleRow({ o, setO, setTi, upd }: BuildCtx) {
  return (
    <label className="ui-checkrow">
      <input
        type="checkbox"
        className="ui-check"
        checked={!!o.nopeople}
        onChange={(e) => {
          const { nopeople: _n, ...rest } = o;
          setO(e.target.checked ? { ...rest, nopeople: true } : rest);
          if (e.target.checked) {
            setTi(0);
            upd({ split: 'none' });
          }
        }}
      />
      Χωρίς πίνακα ατόμων (μόνο πίνακες με αριθμούς)
    </label>
  );
}

function tablesCard(c: BuildCtx) {
  const { more, r } = c;
  const tl = tableLines(c);
  return (
    <section className="rep-card" aria-label="Πίνακες της σελίδας">
      {tablesHead(c)}
      {/** biome-ignore lint/a11y/useSemanticElements: frozen DOM, the same markup and keys as before the move */}
      <div className="rep-tl" role="group" aria-label="Πίνακες του εντύπου">
        {tl.map((x) => lineRow(c, x))}
      </div>
      {tl.filter((x) => x.fi != null).length > 1 && (
        <p className="note rep-tl__hint">
          Κάθε πίνακας έχει δικούς του όρους. Το «Όροι ›» σε πάει στο «Ποιοι μπαίνουν», σε αυτόν τον πίνακα.
        </p>
      )}
      {hasVals(r) && !more.length && noPeopleRow(c)}
      <div className="rep-card__ed">{tableEditor(c)}</div>
    </section>
  );
}

// the two closed lines «Υπογραφές» and «Χαρτί» with what each one has now
function foldBar({ fold, o, r }: BuildCtx) {
  const sigMode = r.sigs ? (r.sigs.length ? 'Δικές του' : 'Καμία') : o.sig === 'none' ? 'Καμία' : 'Από τις Ρυθμίσεις';
  return (
    <div className="rep-fold2">
      <button type="button" aria-expanded={foldOpen(fold, 'sig')} onClick={() => fold.toggle('sig')}>
        <b>
          {'Υπογραφές '}
          {foldOpen(fold, 'sig') ? '⌄' : '›'}
        </b>
        <span>{sigMode}</span>
      </button>
      <button type="button" aria-expanded={foldOpen(fold, 'paper')} onClick={() => fold.toggle('paper')}>
        <b>
          {'Χαρτί '}
          {foldOpen(fold, 'paper') ? '⌄' : '›'}
        </b>
        <span>{(o.land ? 'Οριζόντια' : 'Όρθια') + ' · ' + o.sz + ' · ' + FILLS[o.fill]}</span>
      </button>
    </div>
  );
}

function sigCard({ r, upd, o, set, onLayout, signers, setSigners }: BuildCtx, custom: boolean) {
  return (
    <section className="rep-card" aria-label="Υπογραφές">
      <RepSigs
        r={r}
        upd={upd}
        none={o.sig === 'none'}
        setNone={(none: boolean) => set({ sig: none ? 'none' : 'list' })}
        onLayout={onLayout}
      />
      {o.sig !== 'none' && !r.sigs && !custom && <SignerFields signers={signers} setSigners={setSigners} both={true} />}
    </section>
  );
}

function paperCard({ o, set, onExcel }: BuildCtx) {
  return (
    <section className="rep-card" aria-label="Χαρτί">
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
      <p className="note">
        {'Θέλεις λογότυπο, άλλη γραμματοσειρά ή κάτι που δεν έχει εδώ; '}
        <Button variant="link" onClick={onExcel}>
          Άνοιξέ το στο Excel
        </Button>
        {' και άλλαξέ το εκεί. Ό,τι γράψεις σε {ΑΓΚΥΛΕΣ} (π.χ. {ΗΜΕΡΟΜΗΝΙΑ}, {ΣΥΝΟΛΟ}) γεμίζει μόνο του.'}
      </p>
    </section>
  );
}

/** A form the app makes: the tables and their columns («Στήλες»), or title, signatures and paper («Η σελίδα»). */
export function Builder(props: BuilderProps) {
  const { state } = useStore();
  const custom = sigsCustom(state.settings, 'reports');
  const toast = useToast();
  const c = builderCtx(props, toast);
  const page = props.part === 'page';
  // «+ Πρόσθεσε στήλη»: the list takes the place of the step
  const cols = !page && c.cv.add ? colsOf(c) : null;
  if (cols)
    return (
      <div className="rep-build">
        <ColAdd {...cols} />
      </div>
    );
  return (
    <div className="rep-build">
      {page && titleCard(c, !!state.settings.hdLeft)}
      {!page && tablesCard(c)}
      {page && foldBar(c)}
      {page && foldOpen(c.fold, 'sig') && sigCard(c, custom)}
      {page && foldOpen(c.fold, 'paper') && paperCard(c)}
    </div>
  );
}
