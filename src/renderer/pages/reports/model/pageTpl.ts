// Έντυπα › form page: the actions that change the template of the form: read a file of the user (`inspectTpl`,
// `inspectSub`), take a saved template (`takeTpl`), bring a new file (`uploadTpl`), start a form the app makes
// (`startBuild`), change what the form is about (`setKind`), turn a made form into a file of the user (`openExcel`),
// and a click on a cell of the picture (`pickCell`).
// Purpose: those functions and `PageCtx`.
// Does NOT: read or write any Excel (main does: IPC `repInspect`, `repUpload`, `repBuild`, `repFiles`).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts (`ReportPage`) with the same logic; each
//   action takes the state of the page of this render (`PageCtx`), as the closures of the old component did.
// Covering test: test/rep-page.test.ts, test/reports-flow.test.ts.
import type { TplInspect } from '../../../../shared/api';
import type { AppState } from '../../../../shared/domain';
import {
  BLANK_ROWS,
  blankN,
  colsForKind,
  defaultPick,
  forBuild,
  newTable,
  pickForKind,
  splitOk,
  switchCols,
  withBuilt,
  type BuildOpts,
  type RepKind,
  type RepTable,
  type RepTpl,
  type Report,
} from '../../../../shared/reports';
import type { ValueTable } from '../../../../shared/values';
import type { StoreValue } from '../../../shared/model';
import type { Toast } from '../../../shared/ui';
import { carryCols, carrySay, sameTplName } from '../../../../core/reports/tplCarry';
import { colsFrom, deep, syncMore } from './draft';
import { LAST, STEP } from './flow';
import { firstKind, fitStatus, kindShown } from './repShown';
import type { PageProps, PageState } from './pageState';
import { editedInExcel, repsOf, uid } from './text';

/** The state of the page of this render, with the store, the toast and the props the actions need. */
export interface PageCtx extends PageState {
  state: AppState;
  today: string;
  run: StoreValue['run'];
  toast: Toast;
  tpls: RepTpl[];
  props: PageProps;
}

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
) {
  const x = await window.api.repInspect(t.file, kind, sheet, head);
  if ('ok' in x && !x.ok) {
    c.toast({ tone: 'bad', title: 'Δεν διαβάστηκε το πρότυπο.', text: x.error });
    return null;
  }
  const i = x as TplInspect;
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
export async function inspectSub(c: PageCtx, t: RepTpl, id: string, kind: RepKind, head: number, keepCols: boolean) {
  const x = await window.api.repInspect(t.file, kind, c.r.sheet || undefined, head);
  if ('ok' in x && !x.ok) {
    c.toast({ tone: 'bad', title: 'Δεν διαβάστηκε ο πίνακας.', text: x.error });
    return;
  }
  const i = x as TplInspect;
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

// a template the app made and nobody changed in Excel: the form is edited here again (a «Κενό» template sets the kind)
function takeBuilt(c: PageCtx, t: RepTpl) {
  const b: BuildOpts = deep(t.built!);
  c.setMode('build');
  c.setBuild(b);
  c.setInsp(null);
  c.setR((o) => ({
    ...o,
    more: syncMore(o.more, b.more),
    ...(b.nrows != null && o.kind !== 'blank'
      ? {
          kind: 'blank' as const,
          pick: { from: 'all' as const, mode: 'all' as const, n: blankN(b.nrows, b.src) },
          sort: 'pick' as const,
          split: 'none' as const,
          splitBy: undefined,
          ...(b.src ? { src: b.src } : {}),
        }
      : {}),
  }));
}

/** Takes the saved template `t` for the form. `keepCols` = an existing form opens: its columns and tables stay. */
export async function takeTpl(c: PageCtx, t: RepTpl, kind: RepKind, keepCols: boolean) {
  const { r } = c;
  c.setTpl(t);
  c.setNote('');
  const f = (await window.api.repFiles([t.file]))[t.file];
  if (!f?.exists) {
    c.setNote('Το αρχείο του προτύπου λείπει από τον φάκελο «Πρότυπα εντύπων». Ανέβασέ το ξανά ή διάλεξε άλλο.');
    c.setMode(null);
    return;
  }
  if (t.built && !editedInExcel(t, f.mtime)) {
    takeBuilt(c, t);
    return;
  }
  if (t.built) c.setNote('Το πρότυπο άλλαξε στο Excel, οπότε οι στήλες διαβάζονται από το αρχείο.');
  const k0: RepKind = !keepCols && kind === 'blank' ? firstKind(c.state.settings) : kind;
  c.setMode('upload');
  c.setBuild(null);
  if (!keepCols) {
    c.upd({ more: undefined, ...(k0 !== kind ? { kind: k0, ...pickForKind(kind, r.pick, r.sort, k0) } : {}) });
    c.setSubInsp({});
  }
  await inspectTpl(c, t, k0, keepCols ? r.sheet : undefined, keepCols ? r.head : undefined, keepCols);
  // one after the other: each reading sorts the tables of the form again
  if (keepCols) for (const m of r.more || []) await inspectSub(c, t, m.id, m.kind, m.head, true);
}

/** «Φέρε ένα Excel που έχω…»: the user picks a file, it becomes the template and the page goes to step 2. */
export async function uploadTpl(c: PageCtx) {
  const { r } = c;
  // «Κενό» is only for «Φτιάξ' το εδώ»: with an uploaded Excel the kind goes back to the soldiers
  const x = await window.api.repUpload(r.kind === 'blank' ? firstKind(c.state.settings) : r.kind);
  if (!x) return;
  if (!x.ok) {
    c.toast({ tone: 'bad', title: 'Δεν ανέβηκε.', text: x.error });
    return;
  }
  // the same name as a saved Excel (a new version of it): ask first, so the list does not get a second row (P-188)
  const old = sameTplName(c.tpls, x.tpl.name, c.tpl?.id);
  if (old) {
    c.setSame({ up: { tpl: x.tpl, insp: x.insp }, old });
    return;
  }
  takeUploaded(c, x.tpl, x.insp);
}

// a «Κενός πίνακας» that gets rows from the app again: the first open kind
function leaveBlank(c: PageCtx) {
  const kind = firstKind(c.state.settings);
  return fitStatus(c.state.settings, { kind, ...pickForKind('blank', c.r.pick, c.r.sort, kind, c.state.ownFields) });
}

// a file just brought becomes the template of a new form
function takeUploaded(c: PageCtx, tpl: RepTpl, insp: TplInspect) {
  const { r } = c;
  c.setTpl(tpl);
  c.setMode('upload');
  c.setBuild(null);
  c.setInsp(insp);
  c.setNote('');
  c.upd({
    sheet: insp.sheet,
    head: insp.head,
    cols: colsFrom(insp),
    cells: [],
    name: nameFor(c, tpl.name),
    more: undefined,
    ...(r.kind === 'blank' ? leaveBlank(c) : {}),
  });
  c.setSubInsp({});
  c.setTi(0);
  c.setStep(STEP.kind, true);
}

/**
 * The answer to the question about a file with the name of a saved one. `replace`: the form takes the new file and keeps what
 * it can (its columns, by their headings; «Το αρχείο άλλαξε»), the old file leaves the list when the form is saved and no
 * other form uses it. Not `replace`: a second Excel with the same name, as before.
 */
export async function answerSame(c: PageCtx, replace: boolean) {
  const same = c.same;
  c.setSame(null);
  if (!same) return;
  const { up, old } = same;
  if (!replace || !c.r.cols.length) {
    takeUploaded(c, up.tpl, up.insp);
    return;
  }
  c.replaces.current = old.id;
  const before = c.r;
  c.setTpl(up.tpl);
  c.setMode('upload');
  c.setBuild(null);
  c.setSubInsp({});
  c.setTi(0);
  // the sheet the form used, when the new file still has it
  const i =
    before.sheet && before.sheet !== up.insp.sheet && up.insp.sheets.includes(before.sheet)
      ? await inspectTpl(c, up.tpl, before.kind, before.sheet, undefined, true)
      : (c.setInsp(up.insp), up.insp);
  if (!i) return;
  const got = carryCols(before.cols, i.headers);
  c.upd({ sheet: i.sheet, head: i.head, cols: got.cols, cells: [] });
  c.setNote(carrySay(got, before.cells.length, before.more?.length || 0));
}

/**
 * The name a start gives the form. A name the user wrote stays; a name an earlier start gave (the user went back to
 * «Αρχή» and picked another example or file) is replaced.
 */
export function nameFor(c: Pick<PageCtx, 'r' | 'startName'>, name: string): string {
  const own = !!c.r.name && c.r.name !== c.startName.current;
  if (!own) c.startName.current = name;
  return own ? c.r.name : name;
}

/** What a ready example sets in the form besides its columns. */
export interface BuildPre {
  vals?: ValueTable[];
  sort?: Report['sort'];
  bands?: Report['bands'];
  kind?: Report['kind'];
  more?: Partial<RepTable>[];
}

/**
 * Starts a form the app makes from the options `o`. `jump` = a ready example: the page opens on «Έλεγχος». `blank` =
 * «Κενός πίνακας» of «Αρχή» (the same result as «Κενός πίνακας» of «Ποιους αφορά»): the page opens on its table.
 */
export function startBuild(c: PageCtx, o: BuildOpts, name: string, jump = false, blank = false, pre?: BuildPre) {
  const { r } = c;
  const b: BuildOpts = deep(o);
  // an empty start lists soldiers; with only στελέχη open the form is about them, and so are its columns
  if (!pre && !blank && r.kind === 'cadre' && !kindShown(c.state.settings, 'people'))
    b.cols = switchCols(b.cols, 'people', 'cadre');
  if (blank) {
    b.cols = colsForKind(b.cols, 'blank');
    b.nrows = BLANK_ROWS;
  }
  c.setMode('build');
  c.setTpl(null);
  c.setInsp(null);
  c.setBuild(b);
  c.setNote('');
  c.upd({
    name: nameFor(c, name),
    title: undefined,
    cells: [],
    more: syncMore(undefined, b.more)?.map((t, i) => ({ ...t, ...(pre?.more?.[i] || {}) })),
    ...(pre?.kind ? { kind: pre.kind } : {}),
    ...(pre?.vals ? { vals: deep(pre.vals) } : {}),
    ...(pre?.sort ? { sort: pre.sort } : {}),
    ...(pre?.bands ? { bands: deep(pre.bands) } : {}),
    ...(blank
      ? {
          kind: 'blank' as const,
          ...pickForKind('people', defaultPick(), 'name', 'blank'),
          split: 'none' as const,
          splitBy: undefined,
        }
      : r.kind === 'blank'
        ? leaveBlank(c)
        : {}),
  });
  c.setTi(0);
  c.setQuick(jump);
  c.setStep(blank ? STEP.cols : jump ? LAST : STEP.kind, true);
}

/**
 * «Τι αφορά» changed: the columns are guessed again (uploaded file) or those the new kind does not have go away (a
 * form the app makes).
 */
export async function setKind(c: PageCtx, kind: RepKind) {
  const { r, mode, tpl, build } = c;
  if (kind === r.kind) return;
  c.upd({
    ...fitStatus(c.state.settings, { kind, ...pickForKind(r.kind, r.pick, r.sort, kind, c.state.ownFields) }),
    split: splitOk(kind) ? r.split : 'none',
    splitBy: kind === 'blank' ? undefined : r.splitBy,
    ...(kind !== 'blank' && r.ana ? { ana: undefined } : {}), // a table of an analysis that changes kind is a plain table
    ...(kind !== 'blank' && r.hk ? { hk: undefined } : {}), // so is a «ΗΚΑΙ» table
  });
  if (mode === 'upload' && tpl) await inspectTpl(c, tpl, kind, r.sheet, r.head);
  if (mode === 'build' && build) {
    // back from «Κενός πίνακας»: a table cannot be made with no columns
    const { grid: _g, nrows: _n, who: _w, ...o } = build;
    c.setBuild({
      ...o,
      cols: switchCols(build.cols, r.kind, kind),
      ...(kind === 'blank' ? { nrows: BLANK_ROWS } : {}),
    });
  }
}

/**
 * «Άνοιξέ το στο Excel» (step 3, a form the app makes): the form becomes a file of the user and opens in Excel; from
 * then on the user changes the file.
 */
export async function openExcel(c: PageCtx) {
  const { r, tpl, build, state } = c;
  if (!build) return;
  const shared = tpl && repsOf(state).some((x) => x.id !== r.id && x.tpl === tpl.id);
  const bo = forBuild(build, r);
  const b = await window.api.repBuild(bo, r.kind, tpl && !shared ? tpl.file : undefined);
  if (!b.ok) {
    c.toast({ tone: 'bad', title: 'Δεν έγινε.', text: b.error });
    return;
  }
  // no `built`: from now on the file is the template
  const t: RepTpl = { id: tpl && !shared ? tpl.id : uid(), name: r.name || build.title, file: b.file };
  c.setTpl(t);
  c.setMode('upload');
  c.setBuild(null);
  const nr = withBuilt(r, b, bo);
  c.setR(nr);
  await inspectTpl(c, t, r.kind, b.sheet, b.head, true);
  for (const m of nr.more || []) await inspectSub(c, t, m.id, m.kind, m.head, true);
  window.api.repOpenTpl(b.file);
  c.setNote(
    'Άνοιξε στο Excel. Άλλαξε ό,τι θέλεις, αποθήκευσε, και πάτα «Ξαναδιάβασε το πρότυπο». Οι {ΕΤΙΚΕΤΕΣ} μέσα στο Excel γεμίζουν μόνες τους.',
  );
}

/** A click on the cell `ref` of the picture while the page waits for one: a heading row, or the cell of an item. */
export async function pickCell(c: PageCtx, ref: string) {
  const { r, tpl, picking } = c;
  if (!picking || !tpl) return;
  const row = +ref.replace(/^[A-Z]+/, '');
  if (picking === '#head') {
    c.setPicking(null);
    await inspectTpl(c, tpl, r.kind, r.sheet, row);
    return;
  }
  // a table 2, 3…: a new one (#head:+) or another heading row for one that exists; always below the first table
  if (picking.startsWith('#head:')) {
    c.setPicking(null);
    if (row <= r.head) {
      c.toast({
        text:
          'Οι πίνακες 2, 3… είναι κάτω από τον πρώτο (επικεφαλίδες στη γραμμή ' +
          r.head +
          '). Κάνε κλικ σε γραμμή πιο κάτω.',
      });
      return;
    }
    const id = picking.slice(6);
    const cur = (r.more || []).find((m) => m.id === id);
    const nid = cur ? cur.id : uid();
    await inspectSub(c, tpl, nid, cur ? cur.kind : r.kind, row, false);
    if (!cur) c.setTi((r.more || []).filter((m) => m.head < row).length + 1);
    return;
  }
  c.upd({ cells: [...r.cells.filter((x) => x.ref !== ref && x.k !== picking), { ref, k: picking }] });
  c.setPicking(null);
}
