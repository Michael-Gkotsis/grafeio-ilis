// Έντυπα › form page (new form / change a form), the whole window: the title line, the line of steps, the question of
// the open step at the left with the paper at the right, and the bar at the bottom. «Αρχή» has one column.
// Purpose: `ReportPage`.
// Does NOT: hold the state or the actions (model/useReportPage.ts), make the words (model/flow.ts), draw the frame
//   (ui/FlowFrame.tsx) or the paper pane (ui/PagePreview.tsx).
// Owner layer: renderer/pages/reports. Why: Έντυπα redesign step C (plan section 4): the old five steps in the new
//   order and frame; the parts are plain functions called as `{part(m)}`.
// Covering test: test/rep-page.test.ts, test/reports-flow.test.ts.
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { pickForKind, subPick, type BuildOpts } from '../../../../shared/reports';
import { cx } from '../../../shared/lib/cx';
import { Alert } from '../../../shared/ui';
import type { PageProps } from '../model/pageState';
import { STEP, stepQuestion } from '../model/flow';
import { useReportPage, type ReportPageModel } from '../model/useReportPage';
import { Builder } from './build/Builder';
import { Mapping } from './map/Mapping';
import { flowFoot, flowHead, flowSteps } from './FlowFrame';
import { pageDialogs, previewPane } from './PagePreview';
import { StepBlank, SubPick } from './steps/StepBlank';
import { StepCheck } from './steps/StepCheck';
import { StepOut } from './steps/StepOut';
import { StepPick } from './steps/StepPick';
import { StepStart } from './steps/StepStart';
import { StepKind } from './steps/StepKind';
import { Fold, LayEditor, layText } from './TableParts';
import { PickTabs, TableTabs } from './TableTabs';
import { ValueTableEditor } from './values/ValueTableEditor';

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

// «Στήλες» and «Η σελίδα» of a form the app makes
function buildStep(m: ReportPageModel, build: BuildOpts, part: 'cols' | 'page') {
  const { fold, setBuild, r, signers, setSigners, upd, setR, setLay, ti, setTi, vals, vsel, setVi } = m;
  const { addVal, delVal, tinfo, goStep, openExcel } = m;
  const valEd = valEditor(m);
  return (
    <Builder
      part={part}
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
        goStep(STEP.pick);
      }}
      onExcel={openExcel}
    />
  );
}

// «Πού γράφει» and «Υπογραφές» of a form with a file of the user
function mapStep(m: ReportPageModel, part: 'cols' | 'page') {
  const { r, upd, setR, insp, tpl, picking, setPicking, setView, view, vals, vsel, setVi, addVal, delVal } = m;
  const { ti, setTi, subInsp, signers, setSigners, setLay, inspect, inspectSub } = m;
  const valEd = valEditor(m);
  return (
    <Mapping
      part={part}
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

// «Ποιοι μπαίνουν»: the notes and the tabs above the choices of the open table
function pickHead(m: ReportPageModel) {
  const { r, nop, multi, mode, build, cti, setTi, tinfo, tname } = m;
  return (
    <>
      {!nop && !multi && <TableTabs r={r} t1={mode === 'build' ? build?.t1 : undefined} ti={cti} setTi={setTi} />}
      {!nop && multi && (
        <PickTabs tabs={tinfo.map((x, i) => ({ name: tname(i), cnt: x.cnt }))} ti={cti} setTi={setTi} />
      )}
      {nop && (
        <Alert tone="info">
          Αυτό το έντυπο έχει μόνο πίνακες με αριθμούς: δεν διαλέγεις άτομα. Τους πίνακες και τη στιγμή μέτρησης τα
          αλλάζεις στο «Στήλες».
        </Alert>
      )}
    </>
  );
}

// «Ποιοι μπαίνουν»: the choices of the open table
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

// «Ποιοι μπαίνουν» with 2+ tables: «Όλοι οι πίνακες με μια ματιά»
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

// the body of the open step (1 to 6)
function stepBody(m: ReportPageModel) {
  const { step, mode, tpl, build, upd, r, setKind, nop, multi } = m;
  const part = step === STEP.cols ? 'cols' : 'page';
  const table = step === STEP.cols || step === STEP.page;
  return (
    <div className="rep-wiz__main">
      {step === STEP.kind && <StepKind r={r} setKind={setKind} mode={mode} tpl={tpl} build={build} />}
      {step === STEP.pick && pickHead(m)}
      {step === STEP.pick && !nop && pickBody(m)}
      {step === STEP.pick && !nop && multi && glance(m)}
      {table && mode === 'build' && build && buildStep(m, build, part)}
      {table && mode === 'upload' && mapStep(m, part)}
      {step === STEP.out && <StepOut r={r} upd={upd} mode={mode} insp={m.insp} rows={m.p.rows} d={m.d} />}
      {step === STEP.check && <StepCheck m={m} />}
    </div>
  );
}

// the question of the open step, above its body
function question(m: ReportPageModel) {
  const q = stepQuestion(m.step, m.facts);
  return (
    <>
      <h2 className="repflow__q">{q.title}</h2>
      {q.lead && <p className="repflow__lead">{q.lead}</p>}
    </>
  );
}

/** The page of a form: new, from an example, from a file of the user, or a saved form to change. */
export function ReportPage(props: PageProps) {
  const m = useReportPage(props);
  // «Αρχή», and any step before a start is chosen (a saved form whose template is gone)
  const start = m.step === STEP.start || !m.mode;
  return (
    <div className="rep-page" data-dirty={m.dirty ? 'true' : undefined}>
      {flowHead(m)}
      {!start && flowSteps(m)}
      {start ? (
        <div className="repflow__body repflow__body--one">
          {m.note && <Alert tone="warn">{m.note}</Alert>}
          {!m.ready ? (
            <div className="empty">Διαβάζεται το έντυπο…</div>
          ) : (
            <>
              {question({ ...m, step: STEP.start })}
              <StepStart m={m} />
            </>
          )}
        </div>
      ) : (
        <div className="repflow__body">
          <div className="rep-page__main">
            {m.note && <Alert tone="warn">{m.note}</Alert>}
            {question(m)}
            {stepBody(m)}
          </div>
          {previewPane(m)}
        </div>
      )}
      {flowFoot(m)}
      {pageDialogs(m)}
    </div>
  );
}
