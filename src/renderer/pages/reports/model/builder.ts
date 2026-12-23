// Έντυπα › form page, a form the app makes: the actions of the page builder: titles and their alignment, a new
// table, the removal of a table (with «Αναίρεση») and the kind of a table.
// Purpose: `BuilderProps`, `BuildCtx`, `builderCtx` and the actions.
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
import type { TAlign, ValueTable } from '../../../../shared/values';
import type { Toast } from '../../../shared/ui';
import type { Signers } from './pageState';
import { uid } from './text';
import type { ColsView } from './useColsView';

/** Props of `Builder`. */
export interface BuilderProps {
  /** Which half shows: `cols` = the tables and their columns («Στήλες»), `page` = title, signatures and paper («Η σελίδα»). */
  part: 'cols' | 'page';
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
  /** «+ Πίνακας» of «Η σελίδα»: one more table, and the page goes to its first question. */
  onAdd: () => void;
  /** «Τώρα έχει έναν πίνακα»: the tables of the page in words. */
  now: string;
  /** «Πού κάθεται κάθε πίνακας» (only with two or more tables): where they sit in words, and the panel that moves them. */
  where?: { say: string; ed: ReactNode };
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
export function addTable({
  o,
  setO,
  more,
  r,
  upd,
  setTi,
  setVi,
  blankAs = 'people',
}: Pick<BuildCtx, 'o' | 'setO' | 'more' | 'r' | 'upd' | 'setTi' | 'setVi'> & { blankAs?: RepKind }) {
  const id = uid();
  const k: RepKind = r.kind === 'blank' ? blankAs : r.kind; // the new table is about what the first one is about; not «Κενός πίνακας» (the user picks that on «Ποιους αφορά»)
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
export function kindOf({ set, more, r, upd }: Pick<BuildCtx, 'set' | 'more' | 'r' | 'upd'>, id: string, k: RepKind) {
  const t = more.find((x) => x.id === id)!;
  set({ more: more.map((x) => (x.id === id ? retypeTable(t, k) : x)) });
  upd({
    more: (r.more || []).map((x: RepTable) => {
      if (x.id !== id) return x;
      const p = pickForKind(x.kind, x.pick, x.sort, k);
      // a table of an analysis that gets another kind is a plain table again (its cells came from the analysis)
      const { ana: _a, hk: _h, ...plain } = x;
      return { ...(k === 'blank' ? x : plain), kind: k, sort: p.sort, pick: subPick(p.pick) };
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
