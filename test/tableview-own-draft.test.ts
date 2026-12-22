// The pure parts of the window «Δική μου στήλη»: the draft of each kind, the line of keys, the changes of the table
// and the trial.
import { describe, expect, it } from 'vitest';
import { MAX_COLS, MAX_OWN_COLS, textsOf, toTerm, type OwnCol, type TableDef, type Tok } from '../src/core/tableview';
import { READY_VIEWS } from '../src/core/tableview/ready';
import {
  colFromDraft,
  draftOf,
  formulaOf,
  nameProblem,
  newDraft,
  roomProblem,
  withKind,
} from '../src/renderer/pages/tableview/model/ownDraft';
import { copyOwn, deleteOwn, isRunning, otherOwns, saveOwn } from '../src/renderer/pages/tableview/model/ownEdit';
import { liveDef, trialOf, trimShown } from '../src/renderer/pages/tableview/model/ownLive';
import { backspace, chipText, insert, lineOf, numberOf, onKey } from '../src/renderer/pages/tableview/model/tokLine';
import { world } from './support/tableview-world';

const base = READY_VIEWS.find((v) => v.id === 'month-duty-people')!.def;
const a = base.cols[2];
const b = base.cols[3];
const state = world(12, 20);
const id = 'own:aaaaaa';
const sumCol = (x: Partial<OwnCol> = {}): OwnCol => ({
  id,
  name: 'Δική',
  kind: 'sum',
  f: { t: 'op', op: 'plus', a: { t: 'col', id: a }, b: { t: 'col', id: b } },
  show: 'num',
  dec: 0,
  end: 'same',
  ...x,
});

describe('the draft', () => {
  it('is not whole until the columns are chosen, then gives the formula of its kind', () => {
    let d = newDraft(id, a);
    expect(formulaOf(d)).toBeNull();
    d = { ...d, picks: [a, b] };
    expect(colFromDraft(d, 'Νέα στήλη')).toMatchObject({ name: 'Νέα στήλη', kind: 'sum', dec: 0 });
    expect(formulaOf(withKind(d, 'diff'))).toMatchObject({ f: { t: 'op', op: 'minus' } });
    expect(formulaOf(withKind(d, 'mean'))).toMatchObject({ f: { t: 'mean' } });
    const pct = withKind(d, 'pct');
    expect(pct).toMatchObject({ show: 'pct', dec: 1 });
    expect(formulaOf(pct)).toMatchObject({ f: { t: 'op', op: 'div' } });
  });

  it('keeps a chosen look and takes the formula so far to «Δικός τύπος»', () => {
    const d = { ...newDraft(id), picks: [a, b], show: 'pct' as const, chosen: true };
    expect(withKind(d, 'div').show).toBe('pct');
    const free = withKind(d, 'free');
    expect(free.line.toks.map((t) => t.t)).toEqual(['col', 'sign', 'col']);
    expect(withKind(free, 'diff').picks).toEqual([a, b]);
  });

  it('opens a saved column as its kind, and as «Δικός τύπος» when the kind cannot show it', () => {
    expect(draftOf(sumCol())).toMatchObject({ kind: 'sum', picks: [a, b] });
    const odd = sumCol({ kind: 'diff' });
    expect(draftOf(odd).kind).toBe('free');
    expect(draftOf(odd).line.toks).toHaveLength(3);
  });

  it('adds twelve columns', () => {
    const d = { ...newDraft(id), picks: Array<string>(12).fill(a) };
    const col = colFromDraft(d, 'Χ')!;
    expect(col).not.toBeNull();
    expect(toTerm(draftOf(col).line.toks).ok).toBe(false); // the simple kind keeps the picks, not a line
    expect(draftOf(col).picks).toHaveLength(12);
    const free = withKind(d, 'free');
    expect(toTerm(free.line.toks).ok).toBe(true);
  });

  it('says why a name or a new column cannot be kept', () => {
    expect(nameProblem(' ', [])).toBe('Γράψε όνομα');
    expect(nameProblem('υπηρεσίες', ['Υπηρεσίες'])).toBe('Υπάρχει ήδη στήλη με αυτό το όνομα');
    expect(nameProblem('Άλλη', ['Υπηρεσίες'])).toBe('');
    const full = { ...base, own: Array.from({ length: MAX_OWN_COLS }, (_, i) => sumCol({ id: 'own:x' + i })) };
    expect(roomProblem(full, id)).toBe('Ως 12 δικές σου στήλες');
    expect(roomProblem(full, 'own:x1')).toBe('');
    expect(roomProblem({ ...base, cols: Array<string>(MAX_COLS).fill(a) }, id)).toBe('Ως 40 στήλες');
  });
});

describe('the line of keys', () => {
  const press = (keys: string[]) => keys.reduce((l, k) => onKey(l, k) ?? l, lineOf([]));

  it('types a number digit by digit, with a comma', () => {
    expect(press(['2', ',', '5']).toks).toEqual([{ t: 'num', v: 2.5 }]);
    expect(press(['1', '2', 'Backspace']).toks).toEqual([{ t: 'num', v: 1 }]);
    expect(numberOf('2,5')).toBe(2.5);
    expect(numberOf('α')).toBeNull();
    expect(numberOf('99999999999')).toBeNull();
  });

  it('puts, moves and takes out at the caret', () => {
    const l = press(['(', '1', ')', 'ArrowLeft', '+', '2']);
    expect(l.toks.map((t) => t.t)).toEqual(['open', 'num', 'sign', 'num', 'close']);
    expect(onKey(l, 'Home')!.at).toBe(0);
    expect(onKey(onKey(l, 'Home')!, 'Delete')!.toks).toHaveLength(4);
    expect(onKey(l, 'End')!.at).toBe(5);
    expect(backspace(lineOf([])).toks).toEqual([]);
    expect(onKey(l, 'q')).toBeNull();
  });

  it('writes a chip for every key', () => {
    const name = () => 'Χ';
    const toks: Tok[] = [
      { t: 'col', id: a },
      { t: 'rank', dir: 'up' },
      { t: 'if', op: 'ge', a: [{ t: 'col', id: a }], b: [], yes: [], no: [] },
      { t: 'mean', l: [[{ t: 'num', v: 1.5 }]] },
    ];
    expect(toks.map((t) => chipText(t, name))).toEqual([
      'Χ',
      'Θέση στη σειρά από το μικρότερο',
      'Αν Χ ≥ … τότε … αλλιώς …',
      'Μέσος όρος (1,5)',
    ]);
    expect(insert(lineOf([]), toks[0]).at).toBe(1);
  });
});

describe('the changes of the table', () => {
  const withOwn = saveOwn(base, sumCol());

  it('shows a new column last and keeps the place of a changed one', () => {
    expect(withOwn.cols.at(-1)).toBe(id);
    const again = saveOwn({ ...withOwn, cols: [id, a] }, sumCol({ name: 'Άλλη' }));
    expect(again.cols).toEqual([id, a]);
    expect(again.own).toHaveLength(1);
  });

  it('takes a deleted column out of the columns, the sort and the bars', () => {
    const d = deleteOwn({ ...withOwn, sort: { col: id, dir: 'down' }, bars: [id] }, id);
    expect(d.own).toBeUndefined();
    expect(d.cols).not.toContain(id);
    expect(d.sort?.col).not.toBe(id);
    expect(d.bars ?? []).not.toContain(id);
    const only: TableDef = { ...withOwn, cols: [id] };
    expect(deleteOwn(only, id)).toBe(only);
  });

  it('never sorts by a running total', () => {
    const run = sumCol({ kind: 'free', f: { t: 'run', of: { t: 'col', id: a } } });
    const d = saveOwn({ ...withOwn, sort: { col: id, dir: 'down' } }, run);
    expect(isRunning(d, id)).toBe(true);
    expect(d.sort?.col).not.toBe(id);
  });

  it('offers the own columns of other views once, and copies one with a new id when taken', () => {
    const view = (name: string, col: OwnCol) =>
      ({ id: name, name, section: 'own', def: { ...base, own: [col] } }) as never;
    const views = [view('1', sumCol()), view('2', sumCol({ id: 'own:bbbbbb' }))];
    const offered = otherOwns(state, base, views, false);
    expect(offered).toHaveLength(1);
    expect(otherOwns(state, withOwn, views, false)).toHaveLength(0);
    const copy = copyOwn(saveOwn(base, sumCol({ name: 'Πρώτη' })), sumCol({ name: 'Δεύτερη' }));
    expect(copy.own).toHaveLength(2);
    expect(new Set(copy.own!.map((c) => c.id)).size).toBe(2);
  });
});

describe('the live table and the trial', () => {
  it('asks the columns of the formula that the table does not show, and trims them back', () => {
    const def: TableDef = { ...base, cols: [a] };
    const live = liveDef(def, sumCol());
    expect(live.extra).toEqual([b]);
    const answer = {
      ok: true as const,
      from: '',
      to: '',
      ref: '',
      ages: [],
      rows: [{ key: 'r', label: 'ΠΑΠΑΣ', kind: 'row' as const, cells: [2, 3, 5] }],
      ends: [{ key: 'total' as const, label: 'Σύνολο', cells: [2, 3, 5] }],
    };
    const trimmed = trimShown(live.def, answer, live.extra);
    expect(trimmed.def.cols).toEqual([a, id]);
    expect(trimmed.answer.rows[0].cells).toHaveLength(2);
  });

  it('shows the first rows and the total, and says when the division is by zero', () => {
    const col = sumCol({ kind: 'div', f: { t: 'op', op: 'div', a: { t: 'col', id: a }, b: { t: 'col', id: b } } });
    const def = saveOwn({ ...base, cols: [a, b] }, col);
    const row = (key: string, cells: (number | null)[]) => ({ key, label: key, kind: 'row' as const, cells });
    const lines = trialOf(
      def,
      {
        ok: true,
        from: '',
        to: '',
        ref: '',
        ages: [],
        rows: [row('1', [4, 2, 2]), row('2', [1, 0, null]), row('3', [1, 1, 1]), row('4', [1, 1, 1])],
        ends: [{ key: 'total' as const, label: 'Σύνολο', cells: [7, 4, 1.75] }],
      },
      col,
      textsOf(state, def),
    );
    expect(lines.map((l) => l.name)).toEqual(['1', '2', '3', 'Σύνολο']);
    expect(lines[0].result).toBe('2');
    expect(lines[1].result).toBe('—');
    expect(lines[1].work).toContain('διαίρεση με 0');
  });
});
