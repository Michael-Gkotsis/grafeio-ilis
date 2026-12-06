// Έντυπα › form page, step 3, «Φτιάξ' το εδώ»: the actions of the page builder: titles and their alignment, a new
// table, the removal of a table (with «Αναίρεση»), the kind of a table, and the list «Πίνακες της σελίδας».
// Purpose: `BuilderProps`, `BuildCtx`, `builderCtx`, the actions and `tableLines`.
// Does NOT: draw anything (ui/build/Builder.tsx) or make the Excel (main: IPC `repBuild`).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts (`Builder`) with the same logic; each action
//   takes the props of this render (`BuildCtx`), as the closures of the old component did.
// Covering test: test/rep-page.test.ts, test/report-titles.test.ts, test/report-nohead.test.ts.
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import {
  colsForKind,
  fieldOf,
  newTable,
  pickForKind,
  retypeTable,
  subPick,
  type BlankSrc,
  type BuildOpts,
  type BuildTable,
  type RepKind,
  type RepTable,
  type Report,
} from '../../../../shared/reports';
import { hasVals, type TAlign, type ValueTable } from '../../../../shared/values';
import type { Toast } from '../../../shared/ui';
import type { FoldState, Signers } from './pageState';
import { kindLbl, nGr, nStl, uid } from './text';
import type { ColsView } from './useColsView';

/** Props of `Builder`. */
export interface BuilderProps {
  /** Which half shows: `cols` = the tables and their columns («Στήλες»), `page` = title, signatures and paper («Η σελίδα»). */
  part: 'cols' | 'page';
  fold: FoldState;
  o: BuildOpts;
  setO: Dispatch<SetStateAction<BuildOpts>>;
  /** What the first table is about. */
  kind: RepKind;
  signers: Signers;
  setSigners: (s: Signers) => void;
  /** «Άνοιξέ το στο Excel». */
  onExcel: () => void;
  r: Report;
  upd: (x: Partial<Report>) => void;
  setR: Dispatch<SetStateAction<Report>>;
  /** Opens «Θέσεις στο χαρτί…». */
  onLayout: () => void;
  /** The table that is open (0 = the first, 1… = `o.more`). */
  ti: number;
  setTi: (i: number) => void;
  vals?: ValueTable[];
  /** The value table that is open (-1 = none). */
  vi: number;
  setVi: (i: number) => void;
  onAddVal: () => void;
  onDelVal: (i: number) => void;
  /** The editor of the open value table (it takes the place of the table editor). */
  valEd?: ReactNode;
  /** Who and how many rows each people table gives (0 = the first). */
  tinfo?: { txt: string; cnt: number }[];
  /** «Όροι ›» of the table i: goes to «Ποιοι μπαίνουν». */
  onFilters: (i: number) => void;
  /** Why «Ποιοι μπαίνουν» is closed (the button «Όροι ›» says it). */
  filtersWhy?: string;
  /** «Στήλες»: the open column and the list «+ Πρόσθεσε στήλη». */
  cv: ColsView;
}

/** The props of this render with the toast and the two setters every action uses. */
export interface BuildCtx extends BuilderProps {
  toast: Toast;
  more: BuildTable[];
  set: (x: Partial<BuildOpts>) => void;
  setT: (id: string, x: Partial<BuildTable>) => void;
}

/** `BuildCtx` of a render. */
export function builderCtx(p: BuilderProps, toast: Toast): BuildCtx {
  const more: BuildTable[] = p.o.more || [];
  const set = (x: Partial<BuildOpts>) => p.setO({ ...p.o, ...x });
  const setT = (id: string, x: Partial<BuildTable>) =>
    set({ more: more.map((t) => (t.id === id ? { ...t, ...x } : t)) });
  return { ...p, toast, more, set, setT };
}

/** «Χωρίς γραμμή επικεφαλίδων» of the table `id` (2, 3…): only «on» stays in the file. */
export const noHeadT = ({ set, more }: BuildCtx, id: string, on: boolean) =>
  set({
    more: more.map((t) => {
      if (t.id !== id) return t;
      const { nohead: _h, ...rest } = t;
      return on ? { ...rest, nohead: true } : rest;
    }),
  });

/** The alignment of a title: only the one that is not the default stays in the file. */
export const noTa = <T extends object>(x: T & { ta?: TAlign }, ta?: TAlign): T => {
  const { ta: _a, ...rest } = x;
  return (ta ? { ...rest, ta } : rest) as T;
};

/** The alignment of the title of the first table. */
export const setTa1 = ({ o, setO }: BuildCtx, ta?: TAlign) => {
  const { ta1: _a, ...rest } = o;
  setO(ta ? { ...rest, ta1: ta } : rest);
};

/** The alignment of the general title of the page. */
export const setTta = ({ o, setO }: BuildCtx, ta?: TAlign) => {
  const { tta: _a, ...rest } = o;
  setO(ta ? { ...rest, tta: ta } : rest);
};

/** The title of the first table (empty = none in the file). */
export const setT1 = ({ o, setO }: BuildCtx, t1: string) => {
  const { t1: _t, ...rest } = o;
  setO(t1 ? { ...rest, t1 } : rest);
};

/** «Χωρίς γραμμή επικεφαλίδων» of the first table. */
export const noHead1 = ({ o, setO }: BuildCtx, on: boolean) => {
  const { nohead: _h, ...rest } = o;
  setO(on ? { ...rest, nohead: true } : rest);
};

/** «+ Πίνακας»: one more table below the others, about what the first one is about, and it opens. */
export function addTable({ o, setO, more, r, upd, setTi, setVi }: BuildCtx) {
  const id = uid();
  const k: RepKind = r.kind === 'blank' ? 'people' : r.kind; // ο νέος πίνακας αφορά ό,τι ο 1ος, εκτός από το «Κενός πίνακας» (τον διαλέγεις από τη λίστα του πίνακα)
  const { nopeople: _n, ...o0 } = o;
  setO({
    ...o0,
    more: [
      ...more,
      {
        id,
        title: '',
        kind: k,
        cols: colsForKind(
          [
            { f: 'aa', h: 'Α/Α', w: 'narrow' },
            ...(fieldOf(k, 'rank') ? [{ f: 'rank', h: 'ΒΑΘΜΟΣ', w: 'auto' as const }] : []),
            { f: 'name', h: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', w: 'auto' },
          ],
          k,
        ),
      },
    ],
  });
  upd({ more: [...(r.more || []), newTable(k, id)] });
  setTi(more.length + 1);
  setVi(-1);
}

/**
 * Removes the table `id` (× in the list, or the button below it), with «Αναίρεση» that puts it back in its place with
 * the «ποιοι μπαίνουν» it had.
 */
export function delTable({ o, setO, more, r, upd, setR, setTi, setVi, toast }: BuildCtx, id: string) {
  const i = more.findIndex((t) => t.id === id);
  const bt0 = more[i];
  const rt0: RepTable | undefined = (r.more || []).find((t: RepTable) => t.id === id);
  setO({ ...o, more: more.filter((t) => t.id !== id) });
  const rest = (r.more || []).filter((t: RepTable) => t.id !== id);
  upd({ more: rest.length ? rest : undefined });
  setTi(0);
  const back = <T extends { id: string }>(l: T[] | undefined, x: T) => {
    const a = [...(l || [])];
    if (!a.some((y) => y.id === x.id)) a.splice(Math.min(i, a.length), 0, x);
    return a;
  };
  if (bt0)
    toast({
      text: 'Σβήστηκε ο πίνακας ' + (i + 2),
      actions: [
        {
          label: 'Αναίρεση',
          fn: () => {
            setO((c: BuildOpts) => ({ ...c, more: back(c.more, bt0) }));
            if (rt0) setR((c: Report) => ({ ...c, more: back(c.more, rt0) }));
            setTi(i + 1);
            setVi(-1);
          },
        },
      ],
    });
}

/** The table `id` is now about `k`: its columns and its «ποιοι μπαίνουν» follow. */
export function kindOf({ set, more, r, upd }: BuildCtx, id: string, k: RepKind) {
  const t = more.find((x) => x.id === id)!;
  set({ more: more.map((x) => (x.id === id ? retypeTable(t, k) : x)) });
  upd({
    more: (r.more || []).map((x: RepTable) => {
      if (x.id !== id) return x;
      const p = pickForKind(x.kind, x.pick, x.sort, k);
      return { ...x, kind: k, sort: p.sort, pick: subPick(p.pick) };
    }),
  });
}

/** «Γραμμές από λίστα» of the «Κενός πίνακας» `id` (2, 3…): the source and the own rows; its filters start again. */
export const subSrc = ({ r, upd }: BuildCtx, id: string, src: BlankSrc | undefined, n: number) =>
  upd({
    more: (r.more || []).map((t: RepTable) => {
      if (t.id !== id) return t;
      const { src: _s, ...rest } = t;
      return {
        ...rest,
        ...(src ? { src } : {}),
        pick: { from: 'all', mode: 'all', n },
        sort: 'pick',
      };
    }),
  });

/** A line of the list «Πίνακες της σελίδας». */
export interface TableLine {
  key: string;
  on: boolean;
  pick: () => void;
  /** 1, 2, 3… or Τ (a value table). */
  n: string;
  name: string;
  sub: string;
  /** The label of ×. */
  dl?: string;
  del?: () => void;
  /** The people table of «Όροι ›» (index in `tinfo`); nothing = no conditions. */
  fi?: number;
}

/**
 * One line per table (1, 2, 3… and Τ for the value tables); a click picks which one opens below (`ti` / `vi`).
 */
export function tableLines(c: BuildCtx): TableLine[] {
  const { o, more, r, kind, vals, vi, ti, setTi, setVi, onDelVal } = c;
  return [
    {
      key: 'm',
      on: vi < 0 && ti === 0,
      pick: () => {
        setTi(0);
        setVi(-1);
      },
      n: '1',
      name: o.t1?.trim() || kindLbl(kind),
      sub:
        o.nopeople && !more.length && hasVals(r) ? 'Χωρίς πίνακα ατόμων' : kindLbl(kind) + ' · ' + nStl(o.cols.length),
      fi: (o.nopeople && !more.length && hasVals(r)) || (kind === 'blank' && !r.src) ? undefined : 0,
    },
    ...more.map((t, i) => ({
      key: t.id,
      on: vi < 0 && ti === i + 1,
      pick: () => {
        setTi(i + 1);
        setVi(-1);
      },
      n: String(i + 2),
      name: t.title?.trim() || kindLbl(t.kind),
      sub: kindLbl(t.kind) + ' · ' + nStl(t.cols.length),
      dl: 'Σβήσε τον πίνακα ' + (i + 2),
      del: () => delTable(c, t.id),
      fi: t.kind === 'blank' && !(r.more || []).find((x: RepTable) => x.id === t.id)?.src ? undefined : i + 1,
    })),
    ...(vals || []).map((v: ValueTable, i: number) => ({
      key: v.id,
      on: vi === i,
      pick: () => setVi(i),
      n: 'Τ',
      name: v.title?.trim() || v.rows[0]?.label || 'Πίνακας με αριθμούς',
      sub: 'Αριθμοί · ' + nGr(v.rows.length),
      dl: 'Σβήσε τον πίνακα με αριθμούς',
      del: () => onDelVal(i),
    })),
  ];
}
