// Έντυπα › form page (new form / change a form), the whole window: the title line, the line of steps, the question of
// the open step at the left with the paper at the right, and the bar at the bottom. «Αρχή» has one column.
// Purpose: `ReportPage`.
// Does NOT: hold the state or the actions (model/useReportPage.ts), make the words (model/flow.ts), draw the frame
//   (ui/FlowFrame.tsx) or the paper pane (ui/PagePreview.tsx).
// Owner layer: renderer/pages/reports. Why: Έντυπα redesign step C (plan section 4): the old five steps in the new
//   order and frame; the parts are plain functions called as `{part(m)}`.
// Covering test: test/rep-page.test.ts, test/reports-flow.test.ts.
import { useEffect, useRef, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { keepBands } from '../../../../shared/repBands';
import type { BuildOpts } from '../../../../shared/reports';
import { Alert } from '../../../shared/ui';
import type { PageProps } from '../model/pageState';
import { STEP, stepQuestion } from '../model/flow';
import { whereSay } from '../model/pageRows';
import { tablesNow } from '../model/pageTables';
import { useReportPage, type ReportPageModel } from '../model/useReportPage';
import { BandsPanel } from './BandsPanel';
import { Builder } from './build/Builder';
import { Mapping } from './map/Mapping';
import { flowFoot, flowHead, flowSteps } from './FlowFrame';
import { pageDialogs, previewPane } from './PagePreview';
import { recOf } from '../model/recPage';
import { PickTable } from './steps/StepBlank';
import { StepCheck } from './steps/StepCheck';
import { StepOut } from './steps/StepOut';
import { StepStart } from './steps/StepStart';
import { StepKind } from './steps/StepKind';
import { Fold, LayEditor, layText } from './TableParts';
import { TablesLine } from './TablesLine';
import { ValueTableEditor } from './values/ValueTableEditor';

// the editor of the open value table (step 3): it takes the place of the table editor
function valEditor({ vals, vsel, setVals, delVal, r, upd, mode, fold, d, cv }: ReportPageModel): ReactNode {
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
      d={d}
      cv={cv}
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
  const { setBuild, r, signers, setSigners, upd, setR, setLay, ti, setTi, vals, vsel, setVi } = m;
  const { addVal, delVal, goStep, openExcel, bandItems, bands, bandIds, nop } = m;
  const valEd = valEditor(m);
  // «Πού κάθεται κάθε πίνακας»: only with two or more tables on the paper
  const where =
    part === 'page' && !nop && bandItems.length > 1
      ? {
          say: whereSay(bands),
          ed: <BandsPanel items={bandItems} bands={bands} set={(b) => upd({ bands: keepBands(bandIds, b) })} />,
        }
      : undefined;
  return (
    <Builder
      part={part}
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
      onAddVal={() => {
        addVal();
        goStep(STEP.cols);
      }}
      onDelVal={delVal}
      valEd={valEd}
      onAdd={m.addTable}
      now={tablesNow(m)}
      where={where}
      onExcel={openExcel}
      cv={m.cv}
    />
  );
}

// «Πού γράφει» and «Υπογραφές» of a form with a file of the user
function mapStep(m: ReportPageModel, part: 'cols' | 'page') {
  const { r, upd, setR, insp, tpl, picking, setPicking, setView, vals, addVal, state } = m;
  const { ti, setTi, subInsp, signers, setSigners, setLay, inspect } = m;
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
      vals={vals}
      onAddVal={addVal}
      valEd={valEditor(m)}
      ti={Math.min(ti, (r.more || []).length)}
      setTi={setTi}
      subInsp={subInsp}
      lined={m.line}
      cv={m.cv}
      asks={m.asks}
      st={state.settings}
      signers={signers}
      setSigners={setSigners}
      onLayout={() => setLay(true)}
      reread={() => tpl && inspect(tpl, r.kind, r.sheet, r.head, true)}
      sheetTo={(sh) => tpl && inspect(tpl, r.kind, sh)}
    />
  );
}

// «Ποιοι μπαίνουν» of a form with numbers only: nobody is picked
const noPick = () => (
  <Alert tone="info">
    Αυτό το έντυπο έχει μόνο πίνακες με αριθμούς: δεν διαλέγεις άτομα. Τους πίνακες και τη στιγμή μέτρησης τα αλλάζεις
    στο «Στήλες».
  </Alert>
);

// the body of the open step (1 to 6)
function stepBody(m: ReportPageModel) {
  const { step, mode, tpl, build, upd, r, nop } = m;
  const part = step === STEP.cols ? 'cols' : 'page';
  const table = step === STEP.cols || step === STEP.page;
  return (
    <div className="rep-wiz__main">
      {step === STEP.kind && (
        <StepKind
          kind={m.okind}
          setKind={(k) => m.setTableKind(m.cti, k)}
          ana={!!(m.cti ? r.more?.[m.cti - 1]?.ana : r.ana)}
          mode={mode}
          tpl={tpl}
          build={build}
          counts={m.kindCount}
          of={recOf(r, m.cti)}
          many={m.many}
          offices={!!(m.cti ? r.more?.[m.cti - 1] : r)?.rec?.offices}
          setThing={(of, many) => m.setTableThing(m.cti, of, many)}
          thingCounts={m.thingCount}
        />
      )}
      {step === STEP.pick && nop && noPick()}
      {step === STEP.pick && !nop && <PickTable
          r={r}
          upd={upd}
          open={m.open}
          onDraw={() => m.setPvTab('who')}
          d={m.d}
          recCount={m.recNames?.length}
          officeAnswer={m.officeAnswer}
          setOffices={(x) => m.setRecOffices(m.cti, x)}
        />}
      {table && mode === 'build' && build && buildStep(m, build, part)}
      {table && mode === 'upload' && mapStep(m, part)}
      {step === STEP.out && (
        <StepOut
          r={r}
          upd={upd}
          mode={mode}
          insp={m.insp}
          rows={m.p.rows}
          d={m.d}
          auto={m.facts.name}
          tinfo={m.facts.tinfo}
        />
      )}
      {step === STEP.check && <StepCheck m={m} />}
    </div>
  );
}

// the question of the open step, above its body
function question(m: ReportPageModel) {
  const q = stepQuestion(m.step, m.facts, m.vals[m.vsel]?.rows.length);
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
  // a new step (or another table from the line) shows from its top, not where the last one was left
  const main = useRef<HTMLDivElement>(null);
  // why braces: a newer browser (the bench walk) returns a promise from `scrollTo`, which React would call as a cleanup
  useEffect(() => {
    main.current?.scrollTo?.(0, 0);
  }, [m.step, m.cti, m.vsel]);
  // «Αρχή», and any step before a start is chosen (a saved form whose template is gone)
  const start = m.step === STEP.start || !m.mode;
  return (
    <div className="rep-page" data-dirty={m.dirty ? 'true' : undefined}>
      {flowHead(m)}
      {!start && flowSteps(m)}
      {!start && m.line && <TablesLine m={m} />}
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
          <div className="rep-page__main" ref={main}>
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
