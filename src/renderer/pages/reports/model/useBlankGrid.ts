// Έντυπα › form page, step 3, «Κενός πίνακας»: the state and the actions of the small grid where the user writes the
// cells (`BuildOpts.grid`: row × column, without the Α/Α). A cell keeps its text and tells the page when the user has
// finished (Enter, Tab, a click elsewhere), not at every key; a paste from Excel fills many cells at once.
// Purpose: `useBlankGrid`, `BlankGridProps`, `GridPart`. The hook also says which cell the user is in (`cur`).
// Does NOT: draw anything (ui/build/BlankGrid.tsx) or fill the form (core/reports).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts (`BlankGrid`) with the same logic.
// Covering test: test/rep-page.test.ts, test/report-blank.test.ts.
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { AppState, Person } from '../../../../shared/domain';
import {
  blankN,
  fieldValue,
  repDate,
  rowsOf,
  srcSort,
  whoC,
  whoOf,
  whoP,
  type BlankSrc,
  type BuildCol,
  type BuildTable,
  type RepPick,
  type Report,
  type Row,
} from '../../../../shared/reports';
import { pickPeople } from '../../../../shared/rules';
import { pickable } from './repShown';
import { useStore } from '../../../shared/model';
import { useToast, type Toast } from '../../../shared/ui';

/** What the grid reads and changes: the same fields in the first table (`BuildOpts`) and in a table 2, 3…. */
export type GridPart = Pick<BuildTable, 'cols' | 'grid' | 'who' | 'nrows' | 'src'>;

/** Props of `BlankGrid`. */
export interface BlankGridProps {
  o: GridPart;
  set: (x: Partial<GridPart>) => void;
  r: Report;
  /** «Ποιοι μπαίνουν» of this table (rows from a list are counted with it). */
  pk?: RepPick;
  /** The user changed the number of own rows. */
  onRows: (n: number) => void;
  /** The user changed «Γραμμές από λίστα»: the source and the own rows that stay. */
  onSrc: (src: BlankSrc | undefined, n: number) => void;
}

type Latest = Pick<BlankGridProps, 'o' | 'set' | 'r' | 'onRows'>;

// the cells with the text `t` in row i, column j; empty rows at the end are dropped
const gridPut = (grid: string[][] | undefined, i: number, j: number, t: string): string[][] => {
  const g: string[][] = (grid || []).map((row) => [...row]);
  while (g.length <= i) g.push([]);
  while (g[i].length <= j) g[i].push('');
  g[i][j] = t;
  while (g.length && g[g.length - 1].every((x) => !x)) g.pop();
  return g;
};

// a paste: what fits from the cell of the paste (rows up to nrows, columns up to the last one)
const gridPaste = (o: GridPart, i: number, j: number, text: string): string[][] => {
  const w = o.cols.filter((c) => c.f !== 'aa').length;
  const nr = blankN(o.nrows, o.src);
  const g: string[][] = (o.grid || []).map((row) => [...row]);
  const lines = text.replace(/\r?\n$/, '').split(/\r?\n/);
  for (const [di, line] of lines.entries()) {
    if (i + di >= nr) break;
    while (g.length <= i + di) g.push([]);
    for (const [dj, v] of line.split('\t').entries()) {
      if (j + dj >= w) break;
      while (g[i + di].length <= j + dj) g[i + di].push('');
      g[i + di][j + dj] = v;
    }
  }
  while (g.length && g[g.length - 1].every((x) => !x)) g.pop();
  return g;
};

// the person of row i becomes `ref`; empty places at the end are dropped
const whoWith = (who: (string | null)[] | undefined, i: number, ref: string | null) => {
  const w = [...(who || [])];
  while (w.length <= i) w.push(null);
  w[i] = ref;
  while (w.length && !w[w.length - 1]) w.pop();
  return w.length ? w : undefined;
};

// a number (an own «Αριθμός» field) with the Greek comma
const shownHint = (v: string | number | null): string =>
  typeof v === 'number' ? String(v).replace('.', ',') : (v ?? '');

// the values of the data columns for the rows with a person: they show grey inside the cell (what the user writes wins)
const hintsOf = (state: AppState, who: (string | null)[], n: number, heads: BuildCol[], day: string) => {
  const pm = new Map(state.people.map((p) => [p.id, p]));
  return who.slice(0, n).map((ref, i) => {
    const w = whoOf(state, ref, pm);
    if (!w) return undefined;
    const row = { id: i, bw: w } as unknown as Row;
    return heads.map((c) =>
      c.f === 'col' ? '' : shownHint(fieldValue(state, 'blank', row, c.f, i, day, c.text, { ...c.o, vals: undefined })),
    );
  });
};

interface InsertCtx {
  cb: RefObject<Latest>;
  last: RefObject<{ i: number; j: number } | null>;
  sc: RefObject<HTMLDivElement | null>;
  toast: Toast;
  put: (i: number, j: number, t: string) => void;
}

// «Βάλε τιμή…»: the tag goes where the cursor of the last cell was (or at the end of the first cell, when the user
// pressed none) and it is saved at once
function insertTag({ cb, last, sc, toast, put }: InsertCtx, tag: string) {
  const o = cb.current!.o;
  const w = o.cols.filter((c) => c.f !== 'aa').length;
  const nr = blankN(o.nrows, o.src);
  const at = last.current && last.current.i < nr && last.current.j < w ? last.current : null;
  const i = at?.i ?? 0,
    j = at?.j ?? 0;
  const el = sc.current?.querySelector('input[data-i="' + i + '"][data-j="' + j + '"]') as HTMLInputElement | null;
  const cur = el ? el.value : (o.grid?.[i]?.[j] ?? '');
  const a = at && el && el.selectionStart != null ? el.selectionStart : cur.length;
  const b = at && el && el.selectionEnd != null ? el.selectionEnd : a;
  const x = '{' + tag + '}';
  const text = cur.slice(0, a) + x + cur.slice(b);
  if (text.length > 200) {
    toast({ text: 'Το κελί χωράει ως 200 χαρακτήρες.' });
    return;
  }
  put(i, j, text);
  setTimeout(() => {
    el?.focus();
    el?.setSelectionRange(a + x.length, a + x.length);
  }, 30);
}

// how many rows the list gives now (the filters of step 4)
function useSrcCount(o: GridPart, r: Report, tpk?: RepPick) {
  const { state, today } = useStore();
  return useMemo(
    () =>
      o.src
        ? rowsOf(
            state,
            { kind: o.src, pick: { ...(tpk || r.pick), mode: 'all' }, sort: srcSort(o.src, r.sort) },
            repDate(r, today),
          ).length
        : 0,
    [state, o.src, tpk, r.day],
  );
}

// the cell the user is in: the ref serves «Βάλε τιμή…» (it must not draw again at every focus), the state the panel
// «Το κελί που διάλεξες»
function useCurCell() {
  const last = useRef<{ i: number; j: number } | null>(null);
  const [cur, setCur] = useState<{ i: number; j: number } | null>(null);
  const onFocus = useCallback((i: number, j: number) => {
    last.current = { i, j };
    setCur((c) => (c && c.i === i && c.j === j ? c : { i, j }));
  }, []);
  return { last, cur, onFocus };
}

/** Everything `BlankGrid` draws from and calls. */
export type BlankGridModel = ReturnType<typeof useBlankGrid>;

/** The state of the grid of a «Κενός πίνακας»: rows, people of rows, the cells, paste and «Βάλε τιμή…». */
export function useBlankGrid({ o, set, r, pk: tpk, onRows, onSrc }: BlankGridProps) {
  const toast = useToast();
  const { state, today } = useStore();
  const [pk, setPk] = useState<number | null>(null); // the row that picks a person
  const n = blankN(o.nrows, o.src);
  const heads: BuildCol[] = o.cols.filter((c) => c.f !== 'aa');
  const sc = useRef<HTMLDivElement>(null);
  const { last, cur: at, onFocus } = useCurCell(); // the last cell that had the cursor
  const [txt, setTxt] = useState(String(n));
  useEffect(() => setTxt(String(n)), [n]);
  const cb = useRef<Latest>({ o, set, r, onRows });
  cb.current = { o, set, r, onRows };
  // rows from a list (the soldiers or cadres that pass the filters of step 4): the own rows go below them, down to 0
  const setSrc = (v: string) => {
    const src = (v || undefined) as BlankSrc | undefined;
    const used = (o.grid || []).some((row) => row.some((x) => x)) || (o.who || []).some(Boolean);
    const nr = src && !used ? 0 : blankN(o.nrows, src);
    cb.current.set({ src, nrows: nr });
    onSrc(src, nr);
  };
  const srcN = useSrcCount(o, r, tpk);
  const who: (string | null)[] = o.who || [];
  const setWho = (i: number, ref: string | null) => cb.current.set({ who: whoWith(cb.current.o.who, i, ref) });
  const people = useMemo(
    () => pickable(state.settings, pickPeople(state)),
    [state.people, state.cadreList, state.settings],
  );
  const pick = (id: number) => {
    const p = people.find((x: Person) => x.id === id);
    if (p && pk != null) setWho(pk, p.cid ? whoC(p.cid) : whoP(p.id));
    setPk(null);
  };
  const day = repDate(r, today);
  const ph = useMemo(() => hintsOf(state, who, n, heads, day), [state, o.who, o.cols, n, day]);
  const put = useCallback(
    (i: number, j: number, t: string) => cb.current.set({ grid: gridPut(cb.current.o.grid, i, j, t) }),
    [],
  );
  const paste = useCallback(
    (i: number, j: number, text: string) => cb.current.set({ grid: gridPaste(cb.current.o, i, j, text) }),
    [],
  );
  const rows = (x: number) => {
    cb.current.set({ nrows: x });
    cb.current.onRows(x);
  };
  const insert = (tag: string) => insertTag({ cb, last, sc, toast, put }, tag);
  const min = o.src ? 0 : 1;
  // the chosen cell, while it is still inside the table (rows and columns can go away)
  const cur = at && at.i < n && at.j < heads.length ? at : null;
  return {
    cur,
    state,
    pk,
    setPk,
    n,
    min,
    heads,
    sc,
    txt,
    setTxt,
    setSrc,
    srcN,
    who,
    setWho,
    people,
    pick,
    day,
    ph,
    put,
    paste,
    rows,
    onFocus,
    insert,
  };
}
