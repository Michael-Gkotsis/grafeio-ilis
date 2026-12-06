// The body of the mapping screen «Πρότυπο μονάδας»: the summary, the steps and what each step shows.
//
// Purpose: `TplMapBody` draws the model and the choices (display only): the counts, the tabs, and the table with the panel
//   for columns and rows, the words, the back side or the trial.
// Does NOT: load, try or save (the dialog does, through window.api) or hold a choice.
// Owner layer: renderer/features/tpl-map. Imports shared/ui and core only.
// Why: ported from main (#349–#351, src/renderer/screens/tplMap.ts), where it was one file; the test renders it from a real model.
// Covering test: test/tpl-map-screen.test.ts.
import { useMemo, type ReactNode } from 'react';
import type { BackFormat } from '../../../../core/excel-in/backForm';
import {
  duplicates,
  type Choices,
  type ColChoice,
  type ModelRes,
  type TplCreate,
  type TryRes,
} from '../../../../core/excel-in/tplMap';
import { HK } from '../../../../core/model/unit';
import { Alert, Badge, Tabs, type TabItem } from '../../../shared/ui';
import { colNow, rowNow, type Step } from '../model/tplNow';
import { BackStep } from './BackStep';
import { ColPanel } from './ColPanel';
import { AllList, FileTable, type ListItem } from './FileTable';
import type { RowPick } from './panelProps';
import { RowPanel } from './RowPanel';
import { TrialStep } from './TrialStep';
import { WordsStep } from './WordsStep';

/** Props of `TplMapBody`: the model, the choices, and the setters of the dialog. */
export interface BodyProps {
  model: ModelRes;
  ch: Choices;
  creates: Record<string, TplCreate>;
  step: Step;
  sel: number | null;
  trial: TryRes | null;
  busy: boolean;
  onStep(s: Step): void;
  onSel(n: number): void;
  setCol(c: number, x: ColChoice | null): void;
  setRow(r: number, x: RowPick | null): void;
  setWord(w: string, id: string): void;
  setSkip(w: string, on: boolean): void;
  setBack(patch: Partial<BackFormat>): void;
  accept(key: string): void;
  setCreate(k: string, x: TplCreate | null): void;
  onTry(): void;
  onRestore(): void;
}

type Listed = ListItem;
const needsLook = (state: string) => state === 'suggest' || state === 'unknown';

/** The counts of the summary: how many columns and rows are in each state. */
function Summary({ states }: { states: string[] }) {
  const n = (s: string) => states.filter((x) => x === s).length;
  return (
    <div className="tm__sum">
      <Badge tone="ok">{n('sure')} σίγουρες</Badge>
      <Badge tone="warn">{n('suggest')} προτάσεις</Badge>
      <Badge tone="bad">{n('unknown')} δεν τις ξέρω</Badge>
      {n('mine') > 0 && <Badge tone="info">{n('mine')} τις όρισες εσύ</Badge>}
      {n('ignored') > 0 && <Badge tone="outline">{n('ignored')} τις αγνοείς</Badge>}
    </div>
  );
}

/** The tabs of the steps, with how many columns and rows still need a look. */
function stepItems(model: ModelRes, ch: Choices, cols: Listed[], rows: Listed[]): TabItem<Step>[] {
  const needCols = cols.filter((x) => needsLook(x.now.state)).length;
  const needRows = rows.filter((x) => needsLook(x.now.state)).length;
  const backNeeds = model.back?.sections.some((x) => x.state === 'suggest' && !ch.back?.accepted?.includes(x.key));
  return [
    { value: 'cols', label: '1. Στήλες (' + model.cols.length + ')' + (needCols ? ' · ' + needCols + ' να δεις' : '') },
    { value: 'rows', label: '2. Γραμμές (' + rows.length + ')' + (needRows ? ' · ' + needRows + ' να δεις' : '') },
    ...(model.driven ? [{ value: 'words' as Step, label: '3. Λέξεις' }] : []),
    { value: 'back', label: (model.driven ? '4' : '3') + '. Πίσω όψη' + (backNeeds ? ' · να δεις' : '') },
    { value: 'try', label: (model.driven ? '5' : '4') + '. Δοκιμή' },
  ];
}

/** The two steps that show the file next to a panel: the file with its help line, and the panel with the list of all. */
function FileStep(p: { help: ReactNode; table: ReactNode; side: ReactNode }) {
  return (
    <div className="tm__cols">
      <section className="ui-card tm__file">
        <div className="ui-card__head">
          <h2>Το αρχείο όπως είναι</h2>
        </div>
        <div className="ui-card__body">
          <p className="tm__help">{p.help}</p>
          {p.table}
        </div>
      </section>
      <div className="tm__side">{p.side}</div>
    </div>
  );
}

/** The «Στήλες» step. */
function ColsStep({ p, cols, dups }: { p: BodyProps; cols: Listed[]; dups: { what: string; cols: number[] }[] }) {
  const { model, ch, step } = p;
  // the selected column; without a choice, the first one that needs a look
  const selCol =
    model.cols.find((c) => c.c === p.sel) || model.cols.find((c) => needsLook(colNow(c, ch).state)) || model.cols[0];
  const lostNote =
    model.lost > 0
      ? 'Σε ' + model.lost + ' κελιά συνόλων υπάρχουν αριθμοί αντί για τύπους· τα σύνολα τα γράφει η εφαρμογή.'
      : '';
  return (
    <FileStep
      help={
        'Κάθε στήλη χρωματίζεται ανάλογα με το αν η εφαρμογή ξέρει τι μετράει. Πάτα μια στήλη για να τη δεις δεξιά. ' +
        lostNote
      }
      table={<FileTable model={model} ch={ch} step={step} sel={selCol?.c} onSel={p.onSel} />}
      side={
        <>
          {selCol && (
            <ColPanel
              model={model}
              v={selCol}
              ch={ch}
              setCol={p.setCol}
              setCreate={p.setCreate}
              dups={dups}
              creates={p.creates}
            />
          )}
          <AllList title="Όλες οι στήλες" items={cols} sel={selCol?.c} onSel={p.onSel} />
        </>
      }
    />
  );
}

/** The «Γραμμές» step. */
function RowsStep({ p, rows, rowLabel }: { p: BodyProps; rows: Listed[]; rowLabel: (k: string) => string }) {
  const { model, ch, step } = p;
  const selRow =
    model.rows.find((r) => r.r === p.sel && !r.total) ||
    model.rows.find((r) => !r.total && needsLook(rowNow(r, ch, rowLabel).state)) ||
    model.rows.find((r) => !r.total);
  return (
    <FileStep
      help="Κάθε γραμμή χρωματίζεται ανάλογα με το αν η εφαρμογή ξέρει ποιους βαθμούς μετράει. Πάτα μια γραμμή για να τη δεις δεξιά."
      table={<FileTable model={model} ch={ch} step={step} sel={selRow?.r} onSel={p.onSel} />}
      side={
        <>
          {selRow && (
            <RowPanel
              model={model}
              v={selRow}
              ch={ch}
              setRow={p.setRow}
              setCreate={p.setCreate}
              creates={p.creates}
              rowLabel={rowLabel}
            />
          )}
          <AllList title="Όλες οι γραμμές" items={rows} sel={selRow?.r} onSel={p.onSel} />
        </>
      }
    />
  );
}

/** The screen. */
export function TplMapBody(p: BodyProps) {
  const { model, ch, step } = p;
  const rowLabel = (k: string) => model.rowOptions.find((o) => o.value === k)?.label || k;
  const dups = useMemo(() => duplicates(model, ch), [model, ch]);
  const cols = model.cols.map((c) => ({ id: c.c, name: c.ref + ' · ' + c.text, now: colNow(c, ch) }));
  const rows = model.rows
    .filter((r) => !r.total)
    .map((r) => ({ id: r.r, name: r.ref + ' · ' + r.text, now: rowNow(r, ch, rowLabel) }));
  if (model.noFront)
    return (
      <Alert tone="bad">
        <span>
          Στο αρχείο δεν βρέθηκε πίνακας {HK()} (γραμμές βαθμών και στήλες με αριθμούς). Διάλεξε άλλο φύλλο ως μπροστινή
          σελίδα στο παράθυρο «Κελιά…» του εντύπου.
        </span>
      </Alert>
    );
  return (
    <div className="tm">
      <Summary states={[...cols.map((x) => x.now.state), ...rows.map((x) => x.now.state)]} />
      <Tabs value={step} onChange={p.onStep} items={stepItems(model, ch, cols, rows)} />
      {dups.length > 0 && (
        <Alert tone="bad">
          <span>Δύο στήλες μετρούν το ίδιο («{dups[0].what}»). Άλλαξε μία από τις δύο για να αποθηκευτεί.</span>
        </Alert>
      )}
      {step === 'cols' && <ColsStep p={p} cols={cols} dups={dups} />}
      {step === 'rows' && <RowsStep p={p} rows={rows} rowLabel={rowLabel} />}
      {step === 'words' && (
        <WordsStep model={model} ch={ch} setWord={p.setWord} setSkip={p.setSkip} setCreate={p.setCreate} />
      )}
      {step === 'back' && <BackStep model={model} ch={ch} setBack={p.setBack} accept={p.accept} />}
      {step === 'try' && <TrialStep trial={p.trial} busy={p.busy} onTry={p.onTry} onRestore={p.onRestore} />}
    </div>
  );
}
