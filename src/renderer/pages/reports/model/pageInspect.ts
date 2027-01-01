// Έντυπα › form page: reading the headings of a file of the user, for the first table (`inspectTpl`) and for a table
// 2, 3… (`inspectSub`).
// Purpose: those two functions.
// Does NOT: read the workbook (main does: IPC `repInspect`) or bring a file (model/pageTpl.ts).
// Owner layer: renderer/pages/reports. Why: moved from model/pageTpl.ts, which takes, brings and builds templates.
// Covering test: test/rep-page.test.ts, test/reports-flow.test.ts.
import { newTable, type RepKind, type RepTpl } from '../../../../shared/reports';
import type { TplInspect } from '../../../../shared/api';
import type { RecOf } from '../../../../core/reports/recTypes';
import { colsFrom } from './draft';
import { fitGuesses } from './xOffer';
import type { PageCtx } from './pageState';

/**
 * Reads the headings of the template `t` for the kind `kind` (sheet and heading row when given) and puts them in the
 * form. `keepCols` keeps the columns the form already has. Resolves null when the file could not be read.
 */
export async function inspectTpl(
  c: PageCtx,
  t: RepTpl,
  kind: RepKind,
  sheet?: string,
  head?: number,
  keepCols = false,
  of?: RecOf,
) {
  const x = await window.api.repInspect(t.file, kind, sheet, head, of);
  if ('ok' in x && !x.ok) {
    c.toast({ tone: 'bad', title: 'Δεν διαβάστηκε το πρότυπο.', text: x.error });
    return null;
  }
  const i = fitGuesses(c.state, kind, of, x as TplInspect);
  c.setInsp(i);
  // another sheet: the tables 2, 3… were in the earlier one
  c.setR((o) => {
    const { more, ...rest } = o;
    return {
      ...rest,
      sheet: i.sheet,
      head: i.head,
      cols: keepCols ? o.cols : colsFrom(i),
      ...(more && i.sheet === o.sheet ? { more } : {}),
    };
  });
  if (i.sheet !== c.r.sheet) {
    c.setSubInsp({});
    c.setTi(0);
  }
  return i;
}

/** Uploaded file: a table 2, 3… (`id`) with its headings in the row `head`; `keepCols` keeps the matching it had. */
export async function inspectSub(
  c: PageCtx,
  t: RepTpl,
  id: string,
  kind: RepKind,
  head: number,
  keepCols: boolean,
  of?: RecOf,
) {
  const x = await window.api.repInspect(t.file, kind, c.r.sheet || undefined, head, of);
  if ('ok' in x && !x.ok) {
    c.toast({ tone: 'bad', title: 'Δεν διαβάστηκε ο πίνακας.', text: x.error });
    return;
  }
  const i = fitGuesses(c.state, kind, of, x as TplInspect);
  c.setSubInsp((o) => ({ ...o, [id]: i }));
  c.setR((o) => {
    const more = o.more || [];
    const cur = more.find((m) => m.id === id) || newTable(kind, id);
    const next = { ...cur, kind, head: i.head, cols: keepCols ? cur.cols : colsFrom(i) };
    return {
      ...o,
      more: (more.some((m) => m.id === id) ? more.map((m) => (m.id === id ? next : m)) : [...more, next]).sort(
        (a, b) => a.head - b.head,
      ),
    };
  });
}
