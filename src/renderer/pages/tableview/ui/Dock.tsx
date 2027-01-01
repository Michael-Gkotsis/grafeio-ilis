// The bottom line: how many rows (or the ticked ones), «Βάλ' το σε έντυπο…», «Εκτύπωση» and «Αποθήκευση σε Excel».
//
// Purpose: `Dock`.
// Does NOT: make the file (model/useExcel.ts) or the form (features/ana-to-form, loaded only when asked).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-screen.test.ts.
import { lazy, Suspense, useState } from 'react';
import { tierRow } from '../../../../core/org/tiers';
import { anaOfTable } from '../../../../core/analytics/anaTable';
import { useManyOffices, useNav, useOrg, useStore, Writable } from '../../../shared/model';
import { Button, useEscape, useToast } from '../../../shared/ui';
import { hideOff, hideRows, showAll } from '../model/edit';
import { chartOf } from '../model/chart';
import { countWords, gridOf } from '../model/grid';
import { firstLevel, openLines } from '../model/officeTree';
import { focusSoon } from '../model/tableFocus';
import type { RowPick } from '../model/useRowPick';
import { formClosed, formScope } from '../model/toForm';
import { outSheet } from '../model/out';
import { formGrid, sheetOf } from '../model/sheet';
import { useExcel } from '../model/useExcel';
import { useOfficeWords, wordsFor } from '../model/officeWords';
import { titleOf } from '../model/views';
import type { Shown } from '../model/useTable';
import type { TableviewModel } from '../model/useTableview';
import { useColumns } from './Summary';

const AnaToFormDialog = lazy(() =>
  import('../../../features/ana-to-form').then((x) => ({ default: x.AnaToFormDialog })),
);

/** The most columns of an Excel sheet (a turned table of thousands of rows passes it). */
const XL_COLS = 16384;
const WIDE_TEXT = 'Το Excel χωρά ως 16.384 στήλες. Πάτα «Γραμμές ⇄ Στήλες» ή διάλεξε μικρότερη περίοδο.';

/** After the screen changes, the focus goes to the first row name. */
const toRows = () => focusSoon(() => document.querySelector<HTMLElement>('.tv__t [data-rowhead]'));

/** «3 διαλεγμένες» with «Κρύψε», «Μόνο αυτές», «Άκυρο», in place of the count. */
function Picking({ m, shown, pick }: { m: TableviewModel; shown: Shown; pick: RowPick }) {
  // the lines of the answer, without the group lines over soldiers
  const all = shown.answer.rows.filter((r) => r.kind === 'row' && !r.depth).map((r) => r.key);
  const on = all.filter((k) => pick.ticked?.has(k));
  const rest = all.filter((k) => !pick.ticked?.has(k));
  const end = () => {
    pick.stop();
    toRows();
  };
  useEscape(end);
  const hide = (keys: string[]) => {
    m.setup.change((d) => hideRows(d, keys));
    end();
  };
  const offer = (label: string, keys: string[]) => {
    const off = on.length ? hideOff(m.def, keys.length) : 'Διάλεξε πρώτα γραμμές';
    return (
      <Button variant="outline" aria-disabled={off ? true : undefined} data-tip={off} onClick={() => off || hide(keys)}>
        {label}
      </Button>
    );
  };
  return (
    <span className="tv__picking">
      <span className="tv__dock-n" role="status">
        {on.length === 1 ? '1 διαλεγμένη' : on.length + ' διαλεγμένες'}
      </span>
      {offer('Κρύψε', on)}
      {offer('Μόνο αυτές', rest)}
      <Button variant="outline" onClick={end}>
        Άκυρο
      </Button>
    </span>
  );
}

/** The count of the rows, with the way back for the ones hidden by hand. */
function Count({ m, shown }: { m: TableviewModel; shown: Shown }) {
  const hidden = shown.answer.shown?.hidden;
  return (
    <span className="tv__dock-n">
      {countWords(shown.def, shown.answer)}
      {!!hidden && (
        <button
          type="button"
          className="tv__link tv__unhide"
          onClick={() => {
            m.setup.change(showAll);
            toRows();
          }}
        >
          {shown.def.row.by === 'person' ? 'Δείξε τους' : 'Δείξε τες'}
        </button>
      )}
    </span>
  );
}

// an office that may take its offices below onto paper sees the button (and why it is closed) also while it shows them
function FormButton({ many, why, open }: { many: boolean; why: string; open: () => void }) {
  const button = (
    <Button
      variant="outline"
      aria-disabled={why ? true : undefined}
      data-tip={why || undefined}
      onClick={() => why || open()}
    >
      Βάλ' το σε έντυπο…
    </Button>
  );
  return many ? button : <Writable>{button}</Writable>;
}

/** Props of `Dock`. */
export interface DockProps {
  m: TableviewModel;
  shown: Shown | null;
  empty: boolean;
  pick: RowPick;
}

/** The dock. */
export function Dock({ m, shown, empty, pick }: DockProps) {
  const cols = useColumns(shown?.def);
  const ready = shown && !empty ? shown : null;
  // why from the answer: while a new view is asked, the old table is still on the screen
  const { state, today } = useStore();
  const words = useOfficeWords();
  const { org } = useOrg();
  const asked = m.views.list.find((v) => ready?.key.startsWith(v.id + '|')) ?? m.view;
  const shownDef = ready?.def ?? m.def;
  const name = titleOf(asked, shownDef, m.allOffices, today, wordsFor(shownDef, words, org?.self.id), state);
  const out = useExcel(name);
  const toast = useToast();
  const [toForm, setToForm] = useState(false);
  // the lines on the screen: what «▸» keeps closed stays out of the file
  const onScreen = () => {
    const r = ready!;
    return openLines(gridOf(r.def, r.answer, cols, today), m.lines.open, !!r.def.turned);
  };
  const sheet = (meanings: boolean) => {
    const r = ready!;
    const grid = onScreen();
    return outSheet({ title: name, state, def: r.def, answer: r.answer, moment: r.moment, grid, cols }, meanings);
  };
  const many = useManyOffices();
  const why = formClosed(m, ready, many && org ? tierRow(org.self).all : undefined);
  const nav = useNav();
  // the heads as the form takes them: a turned table of the form has only the «Σύνολο» closing column
  const forForm = () => {
    const turned = !!ready!.def.turned;
    const grid = formGrid(firstLevel(gridOf(ready!.def, ready!.answer, cols, today)), turned);
    const left = turned && ready!.answer.ends.some((e) => e.key !== 'total');
    const notes = [
      ...(m.chart.on ? ['Στο έντυπο μπαίνει ο πίνακας, όχι το γράφημα.'] : []),
      ...(left ? ['Γυρισμένος, ο πίνακας μπαίνει στο έντυπο χωρίς μέσο όρο, μικρότερο και μεγαλύτερο.'] : []),
    ];
    return { heads: sheetOf('', grid, turned, '').heads, note: notes.join(' ') || undefined };
  };
  const send = async (print: boolean) => {
    const table = sheet(!print);
    if (table.heads.length > XL_COLS)
      return toast({ tone: 'bad', title: 'Ο πίνακας έχει πάρα πολλές στήλες.', text: WIDE_TEXT });
    if (!m.chart.on) return out(table, print);
    const r = ready!;
    const chartGrid = firstLevel(gridOf(r.def, r.answer, cols, today));
    const chart = chartOf(r.def, r.answer, chartGrid, cols, m.chart.look);
    const { withPicture } = await import('./chart/withPicture');
    const made = await withPicture(table, chart);
    return out(made.sheet, print, made.warnings);
  };
  const ana = () => anaOfTable(ready!.def, name, state, today, formScope(m));
  // why: while another office is shown the form can be saved only by the own store, so the question opens on «Έντυπα»
  const open = () =>
    m.scope === 'own' ? setToForm(true) : nav.go('reports', { anaToForm: { ana: ana(), ...forForm() } });
  return (
    <div className="tv__dock">
      {!ready ? <span /> : pick.ticked ? <Picking m={m} shown={ready} pick={pick} /> : <Count m={m} shown={ready} />}
      <span className="tv__dock-btns">
        <FormButton many={many} why={why} open={open} />
        <Button
          variant="outline"
          disabled={!ready}
          data-tip={ready ? undefined : 'Δεν υπάρχει ακόμα πίνακας'}
          onClick={() => ready && void send(true)}
        >
          Εκτύπωση
        </Button>
        <Button
          variant="outline"
          disabled={!ready}
          data-tip={ready ? undefined : 'Δεν υπάρχει ακόμα πίνακας'}
          onClick={() => ready && void send(false)}
        >
          Αποθήκευση σε Excel
        </Button>
      </span>
      {toForm && ready && (
        <Suspense fallback={null}>
          <AnaToFormDialog
            ana={ana()}
            {...forForm()}
            onClose={() => setToForm(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
