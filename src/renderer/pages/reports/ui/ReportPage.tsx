// Έντυπα › form page (new form / change a form): the bar with the name and the save buttons, the five steps, the
// body of the open step and, at the right, the picture of the form.
// Purpose: `ReportPage`.
// Does NOT: hold the state or the actions (model/useReportPage.ts) or draw the picture pane (ui/PagePreview.tsx).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup (the
//   parts are plain functions called as `{part(m)}`, so the element tree is the one the page always had).
// Covering test: test/rep-page.test.ts, test/reports-flow.test.ts.
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { autoName } from '../../../../shared/repPage';
import { pickForKind, subPick, type BuildOpts } from '../../../../shared/reports';
import { HeadPick } from '../../../entities/doc-head';
import { cx } from '../../../shared/lib/cx';
import { Alert, Button } from '../../../shared/ui';
import type { PageProps } from '../model/pageState';
import { STEPS, outText } from '../model/text';
import { useReportPage, type ReportPageModel } from '../model/useReportPage';
import { Builder } from './build/Builder';
import { Mapping } from './map/Mapping';
import { pageDialogs, previewPane } from './PagePreview';
import { StepBlank, SubPick } from './steps/StepBlank';
import { StepOut } from './steps/StepOut';
import { StepPick } from './steps/StepPick';
import { StepKind, StepTpl } from './steps/StepTpl';
import { Fold, LayEditor, layText } from './TableParts';
import { PickTabs, TableTabs } from './TableTabs';
import { ValueTableEditor } from './values/ValueTableEditor';

// «← Έντυπα», the name, why the form cannot be saved yet, and the save buttons
function topBar(m: ReportPageModel) {
  const { back, mode, build, tpl, r, upd, why6, busy, save, runHead, setRunHead } = m;
  return (
    <div className="rep-page__bar">
      <Button variant="ghost" onClick={back} data-tip="Πίσω στη λίστα των εντύπων (Esc)">
        ← Έντυπα
      </Button>
      <label className="rep-page__nm">
        <span className="field__label">Όνομα</span>
        <input
          className="ui-input"
          aria-label="Όνομα εντύπου"
          placeholder={autoName(mode === 'build' ? build?.title : tpl?.name)}
          value={r.name}
          onChange={(e) => upd({ name: e.target.value })}
        />
      </label>
      <span className="rep-wiz__why rep-page__why" data-tip={why6 || undefined}>
        {why6}
      </span>
      <Button variant="ghost" onClick={back} data-tip="Κλείνει χωρίς αποθήκευση (ρωτά αν άλλαξες κάτι)">
        Άκυρο
      </Button>
      <Button
        variant="outline"
        disabled={busy || !!why6}
        why={why6}
        data-tip={'Αποθήκευση χωρίς να βγει. Πού βγαίνει: ' + outText(r)}
        onClick={() => save(false)}
      >
        Αποθήκευση
      </Button>
      <HeadPick form="reports" own={r.hdId} value={runHead} onChange={setRunHead} id="wiz-run-head" />
      <Button disabled={busy || !!why6} why={why6} onClick={() => save(true)}>
        {busy ? 'Γίνεται…' : 'Αποθήκευση και Βγάλε'}
      </Button>
    </div>
  );
}

function stepList({ step, canGo, missing, goStep }: ReportPageModel) {
  return (
    <ol className="rep-steps">
      {STEPS.map((s, i) => (
        <li key={s}>
          <button
            type="button"
            aria-current={step === i + 1 ? 'step' : undefined}
            className={cx(step > i + 1 && 'is-done')}
            disabled={!canGo(i + 1) && step < i + 1}
            data-tip={!canGo(i + 1) && step < i + 1 ? missing(i + 1) : undefined}
            onClick={() => goStep(i + 1)}
          >
            <span>{i + 1}</span>
            {s}
          </button>
        </li>
      ))}
    </ol>
  );
}

// the editor of the open value table (step 3): it takes the place of the table editor
function valEditor({ vals, vsel, setVals, delVal, r, upd, mode, fold }: ReportPageModel): ReactNode {
  if (!(vsel >= 0 && vals[vsel])) return null;
  return (
    <ValueTableEditor
      key={vals[vsel].id}
      t={vals[vsel]}
      n={vsel + 1}
      set={(x) => setVals(vals.map((y, j) => (j === vsel ? x : y)))}
      del={() => delVal(vsel)}
      at={r.at}
      setAt={(at) => upd({ at })}
      all={vals}
      upload={mode === 'upload'}
      lay={
        mode === 'build' ? (
          <Fold id="lay" fold={fold} title="Μέγεθος και θέση στο χαρτί" sum={layText(vals[vsel].lay)}>
            <LayEditor
              n={'v' + (vsel + 1)}
              noEven
              lay={vals[vsel].lay}
              set={(lay) => setVals(vals.map((y, j) => (j === vsel ? { ...y, lay } : y)))}
            />
          </Fold>
        ) : null
      }
    />
  );
}

// step 3 of a form the app makes
function buildStep(m: ReportPageModel, build: BuildOpts) {
  const { fold, setBuild, r, signers, setSigners, upd, setR, setLay, ti, setTi, vals, vsel, setVi } = m;
  const { addVal, delVal, tinfo, goStep, missing, openExcel } = m;
  const valEd = valEditor(m);
  return (
    <Builder
      fold={fold}
      o={build}
      setO={setBuild as Dispatch<SetStateAction<BuildOpts>>}
      kind={r.kind}
      signers={signers}
      setSigners={setSigners}
      r={r}
      upd={upd}
      setR={setR}
      onLayout={() => setLay(true)}
      ti={Math.min(ti, (build.more || []).length)}
      setTi={setTi}
      vals={vals}
      vi={vsel}
      setVi={setVi}
      onAddVal={addVal}
      onDelVal={delVal}
      valEd={valEd}
      tinfo={tinfo}
      onFilters={(i) => {
        setTi(i);
        setVi(-1);
        goStep(4);
      }}
      filtersWhy={missing(4)}
      onExcel={openExcel}
    />
  );
}

// step 3 of a form with a file of the user
function mapStep(m: ReportPageModel) {
  const { r, upd, setR, insp, tpl, picking, setPicking, setView, view, vals, vsel, setVi, addVal, delVal } = m;
  const { ti, setTi, subInsp, signers, setSigners, setLay, inspect, inspectSub } = m;
  const valEd = valEditor(m);
  return (
    <Mapping
      r={r}
      upd={upd}
      setR={setR}
      insp={insp}
      tpl={tpl}
      picking={picking}
      setPicking={(k) => {
        setPicking(k);
        if (k) setView('tpl');
      }}
      view={view}
      setView={setView}
      vals={vals}
      vi={vsel}
      setVi={setVi}
      onAddVal={addVal}
      onDelVal={delVal}
      valEd={valEd}
      ti={Math.min(ti, (r.more || []).length)}
      setTi={setTi}
      subInsp={subInsp}
      subKind={(id, k) => {
        const t = (r.more || []).find((x) => x.id === id);
        if (!t || !tpl) return;
        const p = pickForKind(t.kind, t.pick, t.sort, k);
        upd({
          more: (r.more || []).map((x) => (x.id === id ? { ...x, sort: p.sort, pick: subPick(p.pick) } : x)),
        });
        inspectSub(tpl, id, k, t.head, false);
      }}
      signers={signers}
      setSigners={setSigners}
      onLayout={() => setLay(true)}
      reread={() => tpl && inspect(tpl, r.kind, r.sheet, r.head, true)}
      sheetTo={(sh) => tpl && inspect(tpl, r.kind, sh)}
    />
  );
}

// step 4: the notes and the tabs above the choices of the open table
function pickHead(m: ReportPageModel) {
  const { quick, r, nop, multi, mode, build, cti, setTi, tinfo, tname } = m;
  return (
    <>
      {quick && (
        <Alert tone="info">
          Ξεκίνησες από το έτοιμο «{r.name}»: οι στήλες είναι έτοιμες. Διάλεξε ποιοι μπαίνουν και πάτα «Αποθήκευση και
          Βγάλε», ή «Επόμενο» για το πού βγαίνει. Τις στήλες τις αλλάζεις από το βήμα 3.
        </Alert>
      )}
      {!nop && !multi && <TableTabs r={r} t1={mode === 'build' ? build?.t1 : undefined} ti={cti} setTi={setTi} />}
      {!nop && multi && (
        <PickTabs tabs={tinfo.map((x, i) => ({ name: tname(i), cnt: x.cnt }))} ti={cti} setTi={setTi} />
      )}
      {nop && (
        <Alert tone="info">
          Αυτό το έντυπο έχει μόνο πίνακες τιμών: δεν διαλέγεις άτομα. Τους πίνακες και τη στιγμή μέτρησης τα αλλάζεις
          από το βήμα 3.
        </Alert>
      )}
    </>
  );
}

// step 4: the choices of the open table
function pickBody(m: ReportPageModel) {
  const { multi, cti, curTitle, r, d, upd, p } = m;
  return (
    <div className={multi ? 'rep-ppanel' : undefined} role={multi ? 'tabpanel' : undefined}>
      {multi && (
        <Alert tone="info">
          {'Τα φίλτρα εδώ αλλάζουν μόνο τον πίνακα '}
          {cti + 1}
          {curTitle ? ' «' + curTitle + '»' : ''}. Οι άλλοι πίνακες κρατούν τα δικά τους.
        </Alert>
      )}
      {cti > 0 && r.more?.[cti - 1] ? (
        <SubPick
          key={r.more[cti - 1].id}
          r={r}
          t={r.more[cti - 1]}
          n={cti + 1}
          d={d}
          set={(t) => upd({ more: (r.more || []).map((x) => (x.id === t.id ? t : x)) })}
        />
      ) : r.kind === 'blank' ? (
        <StepBlank r={r} upd={upd} d={d} />
      ) : (
        <StepPick r={r} upd={upd} p={p} />
      )}
    </div>
  );
}

// step 4 with 2+ tables: «Όλοι οι πίνακες με μια ματιά»
function glance({ tinfo, cti, tname }: ReportPageModel) {
  return (
    <section className="rep-glance" aria-label="Όλοι οι πίνακες με μια ματιά">
      <h3 className="rep-h">Όλοι οι πίνακες με μια ματιά</h3>
      <ul>
        {tinfo.map((x, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: frozen DOM, the same markup and keys as before the move
          <li key={i} className={cx(i === cti && 'is-cur')}>
            {i + 1}
            {' · '}
            {tname(i)}
            {': '}
            {x.txt}
            {' · '}
            <span className="num">{x.cnt}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function navRow({ step, goStep, canGo, missing }: ReportPageModel) {
  return (
    <div className="rep-page__nav">
      <Button variant="outline" disabled={step < 2} why="Είσαι στο πρώτο βήμα" onClick={() => goStep(step - 1)}>
        ‹ Πίσω
      </Button>
      <Button
        variant="outline"
        disabled={step > 4 || !canGo(step + 1)}
        why={missing(step + 1)}
        onClick={() => goStep(step + 1)}
      >
        Επόμενο ›
      </Button>
    </div>
  );
}

// the body of the open step
function stepBody(m: ReportPageModel) {
  const { step, mode, tpl, build, tpls, upload, startBuild, upd, r, takeTpl, setStep, setKind, nop, multi } = m;
  return (
    <div className="rep-wiz__main">
      {step === 1 && (
        <StepTpl
          mode={mode}
          tpl={tpl}
          build={build}
          tpls={tpls}
          upload={upload}
          onBuild={startBuild}
          onTpl={async (t) => {
            upd({ name: r.name || t.name });
            await takeTpl(t, r.kind, false);
            setStep(2);
          }}
        />
      )}
      {step === 2 && <StepKind r={r} setKind={setKind} mode={mode} tpl={tpl} build={build} />}
      {step === 3 && mode === 'build' && build && buildStep(m, build)}
      {step === 3 && mode === 'upload' && mapStep(m)}
      {step === 4 && pickHead(m)}
      {step === 4 && !nop && pickBody(m)}
      {step === 4 && !nop && multi && glance(m)}
      {step === 5 && <StepOut r={r} upd={upd} mode={mode} insp={m.insp} rows={m.p.rows} d={m.d} />}
    </div>
  );
}

/** The page of a form: new, from an example, from a file of the user, or a saved form to change. */
export function ReportPage(props: PageProps) {
  const m = useReportPage(props);
  return (
    <div className="rep-page" data-dirty={m.dirty ? 'true' : undefined}>
      {topBar(m)}
      {stepList(m)}
      {m.note && <Alert tone="warn">{m.note}</Alert>}
      <div className="rep-page__cols">
        <div className="rep-page__main">
          {stepBody(m)}
          {navRow(m)}
        </div>
        {previewPane(m)}
      </div>
      {pageDialogs(m)}
    </div>
  );
}
